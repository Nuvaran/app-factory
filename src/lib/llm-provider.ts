export type JsonObject = Record<string, unknown>;

export type LlmJsonRequest = {
  agentName: string;
  model?: string;
  system: string;
  prompt: string;
  timeoutMs?: number;
  responseSchema?: JsonObject;
};

export type LlmJsonResponse = {
  model: string;
  output: JsonObject;
  rawText: string;
};

const defaultGemmaModel = "gemma-4-31b-it";

export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigError";
  }
}

export class ProviderJsonError extends Error {
  constructor(
    message: string,
    public readonly agentName: string,
    public readonly rawPreview: string,
  ) {
    super(message);
    this.name = "ProviderJsonError";
  }
}

export async function generateAgentJson({
  agentName,
  model = process.env.GEMMA_MODEL || defaultGemmaModel,
  system,
  prompt,
  timeoutMs = 75000,
  responseSchema,
}: LlmJsonRequest): Promise<LlmJsonResponse> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;

  if (!apiKey) {
    throw new ProviderConfigError(
      "Gemma provider is not configured. Add GEMINI_API_KEY or GOOGLE_AI_API_KEY to your environment.",
    );
  }

  const response = await requestGemmaWithRetry({
    agentName,
    apiKey,
    model,
    system,
    prompt,
    timeoutMs,
    responseSchema,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${agentName} Gemma request failed: ${response.status} ${body}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";

  if (!rawText.trim()) {
    throw new Error(`${agentName} returned an empty Gemma response.`);
  }

  return {
    model,
    rawText,
    output: parseJsonObject(rawText, agentName),
  };
}

async function requestGemmaWithRetry({
  agentName,
  apiKey,
  model,
  system,
  prompt,
  timeoutMs,
  responseSchema,
}: Required<Pick<LlmJsonRequest, "agentName" | "model" | "system" | "prompt" | "timeoutMs">> & {
  apiKey: string;
  responseSchema?: JsonObject;
}) {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: system }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${prompt}\n\nReturn only valid JSON. Do not wrap it in Markdown. Do not include commentary outside JSON.`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1200,
              responseMimeType: "application/json",
              ...(responseSchema ? { responseSchema } : {}),
            },
          }),
        },
      );

      if (response.ok || response.status < 500 || attempt === 3) {
        return response;
      }

      lastError = new Error(`${agentName} Gemma request failed with retryable status ${response.status}.`);
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        lastError = new Error(`${agentName} Gemma request timed out after ${timeoutMs / 1000} seconds.`);
      } else if (error instanceof Error) {
        lastError = error;
      } else {
        lastError = new Error(`${agentName} Gemma request failed.`);
      }

      if (attempt === 3) {
        throw lastError;
      }
    }

    await sleep(750 * attempt);
  }

  throw lastError ?? new Error(`${agentName} Gemma request failed.`);
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJsonObject(rawText: string, agentName: string): JsonObject {
  const candidates = [
    rawText,
    stripMarkdownFence(rawText),
    rawText.match(/\{[\s\S]*\}/)?.[0] ?? "",
  ].filter(Boolean);

  for (const candidate of candidates) {
    const parsed = tryParseObject(candidate);
    if (parsed) {
      return parsed;
    }

    const repaired = repairLooseJson(candidate);
    const repairedParsed = tryParseObject(repaired);
    if (repairedParsed) {
      return repairedParsed;
    }
  }

  const preview = rawText.replace(/\s+/g, " ").slice(0, 500);
  throw new ProviderJsonError(
    `${agentName} returned malformed JSON. Raw response preview: ${preview}`,
    agentName,
    preview,
  );
}

function tryParseObject(value: string): JsonObject | null {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (isJsonObject(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

function stripMarkdownFence(value: string) {
  return value
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function repairLooseJson(value: string) {
  return stripMarkdownFence(value)
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_-]*)(\s*:)/g, "$1\"$2\"$3")
    .replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'/g, ": \"$1\"")
    .replace(/,\s*([}\]])/g, "$1");
}

function isJsonObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
