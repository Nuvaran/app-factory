import { NextRequest, NextResponse } from "next/server";
import {
  activeRuns,
  agents,
  createHermesRun,
  hermesPipeline,
  memorySignals,
  runAppFactoryPipeline,
  templates,
  type FactoryRunRequest,
} from "@/lib/factory";
import { ProviderConfigError, ProviderJsonError } from "@/lib/llm-provider";

export async function GET() {
  return NextResponse.json({
    system: "App Factory",
    orchestrator: "Hermes Agent",
    marketingAgent: "disabled_for_now",
    provider: {
      name: "Google Gemma via Gemini API",
      configured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY),
      model: process.env.GEMMA_MODEL || "gemma-4-31b-it",
    },
    agents,
    pipeline: hermesPipeline,
    runs: activeRuns,
    memory: memorySignals,
    templates,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as FactoryRunRequest & {
    mode?: "contract" | "execute";
  };

  if (body.mode === "contract") {
    const idea = body.idea?.trim() || "Find a painful SaaS workflow and ship an MVP";
    return NextResponse.json(createHermesRun(idea), { status: 201 });
  }

  try {
    return NextResponse.json(await runAppFactoryPipeline(body), { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Hermes pipeline failed.";
    const isConfigError = error instanceof ProviderConfigError;
    const isJsonError = error instanceof ProviderJsonError;

    return NextResponse.json(
      {
        error: message,
        hint: isConfigError
          ? "Set GEMINI_API_KEY or GOOGLE_AI_API_KEY, and optionally GEMMA_MODEL, then restart the Next.js dev server."
          : isJsonError
            ? "Gemma answered, but one agent returned malformed JSON. Try running again; if it repeats, lower temperature or inspect the agent prompt named in the error."
            : "Hermes pipeline failed while running the live agents. Check the server logs for the failing stage.",
      },
      { status: 500 },
    );
  }
}
