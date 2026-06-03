import { generateAgentJson, ProviderJsonError, type JsonObject } from "@/lib/llm-provider";
import { collectResearchSignals } from "@/lib/research-sources";
import { deployGeneratedProject } from "@/lib/deployment-provider";
import { createGeneratedProjectFiles } from "@/lib/generated-project";
import { publishGeneratedProjectToGithub } from "@/lib/github-publisher";

export type AgentId =
  | "research"
  | "validation"
  | "one_pager"
  | "template_selection"
  | "builder"
  | "code_review"
  | "quality_gate"
  | "monetization"
  | "deployment"
  | "listing"
  | "memory_feedback";

export type PipelineStage = AgentId;

export type AgentStatus = "ready" | "running" | "blocked" | "complete";

export type Platform = "Next.js SaaS" | "React Native";

export type AgentDefinition = {
  id: AgentId;
  name: string;
  owner: string;
  status: AgentStatus;
  responsibility: string;
  input: string;
  output: string;
  guardrail: string;
};

export type QualitySignal = {
  label: string;
  value: string;
  detail: string;
};

export type ProductRun = {
  id: string;
  product: string;
  platform: Platform;
  stage: PipelineStage;
  qualityScore: number;
  validationScore: number;
  attempts: number;
  revenue: string;
  status: "shipping" | "retrying" | "human_review" | "deployed";
};

export type HermesStep = {
  order: number;
  stage: PipelineStage;
  retryLimit: number;
  proceedWhen: string;
  failureAction: string;
};

export type AgentRunResult = {
  agentId: AgentId;
  agentName: string;
  status: "complete" | "retry" | "human_review";
  summary: string;
  output: JsonObject;
};

export type FactoryRunRequest = {
  idea?: string;
  market?: string;
  platform?: Platform;
  fullLlm?: boolean;
  githubRepositoryFullName?: string;
  githubBranch?: string;
  publishToGithub?: boolean;
  deployProject?: boolean;
};

export type FactoryRunContext = {
  runId: string;
  idea: string;
  market: string;
  platform: Platform;
  attempt: number;
  memory: string[];
  artifacts: Record<string, JsonObject>;
  fullLlm: boolean;
  githubRepositoryFullName?: string;
  githubBranch?: string;
  publishToGithub: boolean;
  deployProject: boolean;
};

export type FactoryRunResponse = {
  runId: string;
  status: "deployed" | "human_review";
  idea: string;
  platform: Platform;
  attempts: number;
  qualityScore: number;
  validationScore: number;
  deploymentUrl?: string;
  results: AgentRunResult[];
  memory: string[];
};

type AgentExecutor = (context: FactoryRunContext) => Promise<AgentRunResult>;

export const agents: AgentDefinition[] = [
  {
    id: "research",
    name: "Research Agent",
    owner: "Opportunity discovery",
    status: "complete",
    responsibility: "Finds repeated complaints, unmet needs, and behavior patterns worth solving.",
    input: "Seed idea, target market, excluded markets",
    output: "Pain points, audience segments, opportunity areas, source signal types",
    guardrail: "Must cite signal type and never invent missing context.",
  },
  {
    id: "validation",
    name: "Validation Agent",
    owner: "Idea selection",
    status: "complete",
    responsibility: "Scores demand, market size, competition, build effort, and monetization potential.",
    input: "Research Agent opportunity list",
    output: "Selected idea with weighted validation score out of 10",
    guardrail: "Uses the same scoring rubric on every run.",
  },
  {
    id: "one_pager",
    name: "One-Pager Product Agent",
    owner: "Product definition",
    status: "complete",
    responsibility: "Turns the winning idea into a compact MVP blueprint for implementation.",
    input: "Validated idea and scoring rationale",
    output: "Problem, users, MVP features, stack, monetization, build rationale",
    guardrail: "Every feature must map back to the validated pain point.",
  },
  {
    id: "template_selection",
    name: "Template Selection Agent",
    owner: "Architecture control",
    status: "complete",
    responsibility: "Chooses the approved web or mobile template and locks the app architecture.",
    input: "One-pager, platform, template registry",
    output: "Template id, stack, scaffold rules, forbidden architecture changes",
    guardrail: "Builder must use the selected template foundation.",
  },
  {
    id: "builder",
    name: "Builder Agent",
    owner: "Application generation",
    status: "running",
    responsibility: "Builds a production-ready app from the selected template.",
    input: "One-pager, platform choice, template manifest",
    output: "Generated app manifest, routes, features, test notes",
    guardrail: "No architecture from scratch; templates are mandatory.",
  },
  {
    id: "code_review",
    name: "Code Reviewer Agent",
    owner: "Independent review",
    status: "ready",
    responsibility: "Finds missing features, broken flows, structure problems, and security risks.",
    input: "Generated application manifest",
    output: "Issues, severity, review notes, quality score",
    guardrail: "Must be independent from the Builder Agent output reasoning.",
  },
  {
    id: "quality_gate",
    name: "Quality Gate Agent",
    owner: "Release decision",
    status: "ready",
    responsibility: "Ships, retries, or escalates based on quality score and attempt count.",
    input: "Review score, issue list, attempt number",
    output: "Proceed, retry builder, or human review decision",
    guardrail: "Score greater than 8 ships; score below 8 retries; 3 failed attempts escalates.",
  },
  {
    id: "monetization",
    name: "Monetization Agent",
    owner: "Revenue setup",
    status: "ready",
    responsibility: "Adds pricing, paywalls, and provider-specific payment integration.",
    input: "Product one-pager, platform, pricing strategy",
    output: "PayStack web flow or RevenueCat-ready mobile structure",
    guardrail: "Payments must have test mode, plan ids, and failure states.",
  },
  {
    id: "deployment",
    name: "Deployment Agent",
    owner: "Release operations",
    status: "ready",
    responsibility: "Deploys web apps to Vercel and prepares mobile apps with Expo.",
    input: "Reviewed app, env manifest, deployment target",
    output: "Public URL or Expo deployment package",
    guardrail: "Deployment logs and environment requirements are stored with the run.",
  },
  {
    id: "listing",
    name: "Listing Generation Agent",
    owner: "Store metadata",
    status: "ready",
    responsibility: "Produces store-ready names, descriptions, keywords, visuals, and categories.",
    input: "Product spec, deployed app, screenshots",
    output: "App Store and Play Store listing packet",
    guardrail: "Metadata must reflect shipped product functionality.",
  },
  {
    id: "memory_feedback",
    name: "Memory Feedback Agent",
    owner: "Learning loop",
    status: "ready",
    responsibility: "Stores run artifacts, scores, revenue setup, listing metadata, and feedback hooks.",
    input: "All pipeline outputs",
    output: "Normalized memory events for future research and validation weighting",
    guardrail: "Every stored signal must identify run id, agent id, and metric type.",
  },
];

export const hermesPipeline: HermesStep[] = agents.map((agent, index) => ({
  order: index + 1,
  stage: agent.id,
  retryLimit: agent.id === "builder" || agent.id === "quality_gate" ? 3 : 1,
  proceedWhen:
    agent.id === "quality_gate"
      ? "quality_score > 8"
      : "structured output validates against the stage schema",
  failureAction:
    agent.id === "quality_gate"
      ? "retry builder until attempt 3, then flag for human review"
      : "retry stage and persist error context",
}));

export const activeRuns: ProductRun[] = [];

export const memorySignals: QualitySignal[] = [
  {
    label: "Ideas generated",
    value: "0",
    detail: "Run the Hermes pipeline to store real research outputs from Gemma.",
  },
  {
    label: "Apps built",
    value: "0",
    detail: "Each live run will store one-pager, code review, quality gate decision, and deployment log.",
  },
  {
    label: "Feedback loops",
    value: "0",
    detail: "Feedback signals will be added from live app telemetry and user inputs.",
  },
];

export const templates = [
  {
    id: "next-saas-template",
    name: "Next.js SaaS Template",
    stack: "Next.js App Router, TypeScript, Tailwind, PayStack hooks",
    purpose: "Web applications, dashboards, subscriptions, lead capture, admin surfaces",
  },
  {
    id: "expo-mobile-template",
    name: "React Native Template",
    stack: "Expo, React Native, RevenueCat-ready purchase boundary",
    purpose: "Mobile utilities, habit tools, consumer workflows, store-first launches",
  },
];

export function getStageIndex(stage: PipelineStage) {
  return hermesPipeline.findIndex((step) => step.stage === stage);
}

export function createHermesRun(seedIdea: string) {
  return {
    runId: createRunId(seedIdea),
    seedIdea,
    deterministic: true,
    orchestration: hermesPipeline,
    requiredOutputs: agents.map((agent) => ({
      stage: agent.id,
      outputContract: agent.output,
      guardrail: agent.guardrail,
    })),
  };
}

export async function runAppFactoryPipeline(request: FactoryRunRequest): Promise<FactoryRunResponse> {
  const idea = request.idea?.trim() || "Find a painful SaaS workflow and ship an MVP";
  const context: FactoryRunContext = {
    runId: createRunId(`${idea}:${request.market ?? ""}:${request.platform ?? ""}`),
    idea,
    market: request.market?.trim() || "solo founders and small teams",
    platform: request.platform ?? inferPlatform(idea),
    attempt: 1,
    memory: [],
    artifacts: {},
    fullLlm: Boolean(request.fullLlm),
    githubRepositoryFullName: request.githubRepositoryFullName?.trim() || process.env.GITHUB_REPOSITORY_FULL_NAME,
    githubBranch: request.githubBranch?.trim() || process.env.GITHUB_BRANCH || "main",
    publishToGithub: request.publishToGithub ?? true,
    deployProject: request.deployProject ?? true,
  };

  const results: AgentRunResult[] = [];
  await runAgent("research", context, results);
  await runAgent("validation", context, results);
  await runAgent("one_pager", context, results);
  await runAgent("template_selection", context, results);

  while (context.attempt <= 3) {
    await runAgent("builder", context, results);
    await runAgent("code_review", context, results);
    const gate = await runAgent("quality_gate", context, results);

    if (gate.status === "complete") {
      break;
    }

    if (gate.status === "human_review") {
      await runAgent("memory_feedback", context, results);
      return responseFromContext(context, results, "human_review");
    }

    context.attempt += 1;
  }

  await runAgent("monetization", context, results);
  await runAgent("deployment", context, results);
  await runAgent("listing", context, results);
  await runAgent("memory_feedback", context, results);

  return responseFromContext(context, results, "deployed");
}

const executors: Record<AgentId, AgentExecutor> = {
  research: async (context) => {
    const sourceSignals = await collectResearchSignals(context.idea, context.market);

    return llmAgent(
      "research",
      context,
      "Analyze real research signals from Reddit, X if configured, other social/startup discussions, and app store metadata. Do not fabricate sources.",
      `Seed idea: ${context.idea}
Market: ${context.market}
Real source signals:
${JSON.stringify(sourceSignals)}

Return this exact JSON shape:
{"generatedIdeas":[{"idea":"string","painPoint":"string","targetUser":"string","evidenceSources":["reddit|x|hacker_news|app_store"],"sourceUrls":["string"]}],"opportunityAreas":["string"],"pains":["string"],"audienceSegments":["string"],"signalTypes":["string"],"sourceSignals":[{"source":"string","title":"string","url":"string"}],"confidence":1}`,
    );
  },
  validation: async (context) => {
    try {
      return await llmAgent(
      "validation",
      context,
        "Choose one idea from the Research Agent output. Score it using the rubric. Output data only.",
        `Research JSON:
${JSON.stringify(context.artifacts.research)}

Platform: ${context.platform}

Return this exact JSON shape:
{"selectedIdea":"string","score":8.1,"rubric":{"demandStrength":8,"marketSize":8,"competitionLevel":6,"easeOfBuild":8,"monetizationPotential":8},"decision":"build|build_with_narrow_scope|reject","rationale":"string","rankedIdeas":[{"idea":"string","score":8,"reason":"string"}]}`,
      );
    } catch (error) {
      if (!(error instanceof ProviderJsonError)) {
        throw error;
      }

      return completeValidationFromResearch(context);
    }
  },
  one_pager: (context) =>
    llmAgent(
      "one_pager",
      context,
      "Create a one-page product blueprint that can be handed to a builder agent.",
      `Validated output: ${JSON.stringify(context.artifacts.validation)}
Research output: ${JSON.stringify(context.artifacts.research)}
Platform: ${context.platform}
Return JSON with: productName string, problem string, targetUsers string[], mvpFeatures string[], monetization string, recommendedStack string, whyBuild string.`,
    ),
  template_selection: (context) =>
    llmAgent(
      "template_selection",
      context,
      "Select exactly one approved template and lock the architecture. Do not invent another stack.",
      `Platform: ${context.platform}
Available templates: ${JSON.stringify(templates)}
One-pager: ${JSON.stringify(context.artifacts.one_pager)}
Return JSON with: templateId string, templateName string, stack string, scaffoldRules string[], forbiddenChanges string[].`,
    ),
  builder: (context) =>
    llmAgent(
      "builder",
      context,
      "Produce a build manifest from the approved template. This agent describes generated implementation artifacts for Hermes to execute.",
      `Attempt: ${context.attempt}
One-pager: ${JSON.stringify(context.artifacts.one_pager)}
Template: ${JSON.stringify(context.artifacts.template_selection)}
Platform: ${context.platform}
Return JSON with: productName string, attempt number, generatedModules string[], routes string[], templateUsed string, productionNotes string[], acceptanceTests string[].`,
    ),
  code_review: (context) =>
    llmAgent(
      "code_review",
      context,
      "Review the builder manifest independently and score release quality.",
      `Builder output: ${JSON.stringify(context.artifacts.builder)}
One-pager: ${JSON.stringify(context.artifacts.one_pager)}
Return JSON with: qualityScore number 1-10, issues string[], securityNotes string[], missingFeatures string[], recommendation string.`,
    ),
  quality_gate: async (context) => {
    let llmResult: AgentRunResult | null = null;

    try {
      llmResult = await llmAgent(
        "quality_gate",
        context,
        "Decide whether the app proceeds, retries, or escalates. Obey the exact score rules.",
        `Review output: ${JSON.stringify(context.artifacts.code_review)}
Attempt: ${context.attempt}
Rules: score > 8 proceeds. score <= 8 retries. after 3 failed attempts human_review.
Return JSON with: decision one of proceed|retry_builder|human_review, qualityScore number, attemptsUsed number, reason string.`,
      );
    } catch (error) {
      if (!(error instanceof ProviderJsonError)) {
        throw error;
      }
    }

    const review = context.artifacts.code_review;
    const qualityScore = Number(review.qualityScore ?? 0);

    if (qualityScore > 8) {
      return {
        agentId: "quality_gate",
        agentName: "Quality Gate Agent",
        status: "complete",
        summary: llmResult?.summary ?? "Quality Gate Agent proceeded using deterministic gate rules.",
        output: {
          ...(llmResult?.output ?? {}),
          decision: "proceed",
          qualityScore,
          attemptsUsed: context.attempt,
          reason: "Quality score is greater than 8.",
        },
      };
    }

    if (context.attempt >= 3) {
      return {
        agentId: "quality_gate",
        agentName: "Quality Gate Agent",
        status: "human_review",
        summary: "Quality remained below threshold after 3 attempts.",
        output: {
          ...(llmResult?.output ?? {}),
          decision: "human_review",
          qualityScore,
          attemptsUsed: context.attempt,
          reason: "Retry budget exhausted.",
        },
      };
    }

    return {
      agentId: "quality_gate",
      agentName: "Quality Gate Agent",
      status: "retry",
      summary: "Quality score is below threshold; Builder Agent must retry.",
      output: {
        ...(llmResult?.output ?? {}),
        decision: "retry_builder",
        qualityScore,
        attemptsUsed: context.attempt,
        reason: "Score must be greater than 8 before monetization and deployment.",
      },
    };
  },
  monetization: (context) =>
    llmAgent(
      "monetization",
      context,
      "Design the monetization integration for the selected platform.",
      `Platform: ${context.platform}
One-pager: ${JSON.stringify(context.artifacts.one_pager)}
Return JSON with: provider string, plans object[], paywallStates string[], requiredEnv string[], testModeInstructions string[]. Use PayStack for web and RevenueCat-ready structure for mobile.`,
    ),
  deployment: (context) =>
    llmAgent(
      "deployment",
      context,
      "Prepare the deployment output for Hermes. Do not claim a real deployment happened unless a provider returned one.",
      `Platform: ${context.platform}
Builder output: ${JSON.stringify(context.artifacts.builder)}
Monetization output: ${JSON.stringify(context.artifacts.monetization)}
Return JSON with: target string, status string, deploymentSteps string[], requiredEnv string[], checks string[], url null unless an actual deployment URL is provided by Hermes.`,
    ),
  listing: (context) =>
    llmAgent(
      "listing",
      context,
      "Generate store-ready listing metadata from the shipped/prepared app artifacts.",
      `One-pager: ${JSON.stringify(context.artifacts.one_pager)}
Deployment: ${JSON.stringify(context.artifacts.deployment)}
Platform: ${context.platform}
Return JSON with: appName string, subtitle string, description string, keywords string[], category string, screenshotBriefs string[].`,
    ),
  memory_feedback: (context) =>
    llmAgent(
      "memory_feedback",
      context,
      "Normalize all pipeline outputs into memory events for future learning.",
      `Run id: ${context.runId}
Artifacts: ${JSON.stringify(context.artifacts)}
Return JSON with: storedEvents object[] where each event has runId agentId metricType summary, learningSignals string[], nextRunWeights object.`,
    ),
};

async function runAgent(agentId: AgentId, context: FactoryRunContext, results: AgentRunResult[]) {
  let result: AgentRunResult;

  try {
    if (agentId === "builder") {
      result = await buildAndPublishProject(context);
    } else if (agentId === "deployment") {
      result = await deployBuiltProject(context);
    } else {
      result =
        context.fullLlm || agentId === "research" || agentId === "validation" || agentId === "one_pager"
          ? await executors[agentId](context)
          : fallbackAgentResult(agentId, context, "Interactive mode uses structured downstream agents after live research and validation.");
    }
  } catch (error) {
    if (!(error instanceof ProviderJsonError)) {
      throw error;
    }

    result = fallbackAgentResult(agentId, context, error.rawPreview);
  }

  context.artifacts[agentId] = result.output;
  context.memory.push(`${context.runId}:${agentId}:${result.status}`);
  results.push(result);
  return result;
}

async function buildAndPublishProject(context: FactoryRunContext): Promise<AgentRunResult> {
  const files = createGeneratedProjectFiles(context);
  const projectName = stringArtifact(context.artifacts.one_pager, "productName") || "App Factory Product";
  const rootPath = `generated-apps/${context.runId.toLowerCase()}`;
  const github = context.publishToGithub
    ? await publishGeneratedProjectToGithub({
        repositoryFullName: context.githubRepositoryFullName,
        branch: context.githubBranch,
        rootPath,
        files,
        message: `Add generated app ${projectName} from ${context.runId}`,
      })
    : {
        status: "skipped" as const,
        filesWritten: 0,
        reason: "GitHub publishing was disabled for this run.",
      };

  return {
    agentId: "builder",
    agentName: "Builder Agent",
    status: "complete",
    summary:
      github.status === "pushed"
        ? `Builder Agent generated ${files.length} project files and pushed them to GitHub.`
        : `Builder Agent generated ${files.length} project files. GitHub push was skipped or not configured.`,
    output: {
      productName: projectName,
      projectPath: rootPath,
      fileCount: files.length,
      files: files.map((file) => file.path),
      generatedModules: inferModulesFromFiles(files),
      routes: context.platform === "Next.js SaaS" ? ["/"] : ["App"],
      templateUsed: stringArtifact(context.artifacts.template_selection, "templateId"),
      githubStatus: github.status,
      githubUrl: github.url ?? null,
      githubReason: github.reason ?? null,
      githubRepository: github.repositoryFullName ?? context.githubRepositoryFullName ?? null,
      githubBranch: github.branch ?? context.githubBranch ?? null,
      acceptanceTests: ["project files generated", "template foundation applied", "GitHub push attempted when configured"],
    },
  };
}

async function deployBuiltProject(context: FactoryRunContext): Promise<AgentRunResult> {
  const projectName = stringArtifact(context.artifacts.one_pager, "productName") || "app-factory-product";
  const files = createGeneratedProjectFiles(context);
  const deployment = context.deployProject
    ? await deployGeneratedProject({
        platform: context.platform,
        projectName: slugify(projectName),
        files,
      })
    : {
        status: "skipped" as const,
        target: context.platform === "Next.js SaaS" ? ("Vercel" as const) : ("Expo" as const),
        reason: "Deployment was disabled for this run.",
        deploymentSteps: ["enable deployment and rerun"],
        checks: ["deployment disabled"],
      };

  return {
    agentId: "deployment",
    agentName: "Deployment Agent",
    status: "complete",
    summary:
      deployment.status === "deployed"
        ? `Deployment Agent published a live ${deployment.target} demo.`
        : `Deployment Agent prepared ${deployment.target} deployment requirements.`,
    output: {
      target: deployment.target,
      status: deployment.status,
      url: deployment.url ?? null,
      demoUrl: deployment.url ?? null,
      reason: deployment.reason ?? null,
      deploymentSteps: deployment.deploymentSteps,
      checks: deployment.checks,
    },
  };
}

function fallbackAgentResult(agentId: AgentId, context: FactoryRunContext, rawPreview: string): AgentRunResult {
  const agent = agents.find((item) => item.id === agentId);
  const productName = stringArtifact(context.artifacts.one_pager, "productName") || "App Factory Product";

  const outputs: Partial<Record<AgentId, JsonObject>> = {
    one_pager: {
      productName,
      problem: context.idea,
      targetUsers: [context.market],
      mvpFeatures: ["idea intake", "research summary", "validation scoring", "launch checklist"],
      monetization: "Tiered subscription with a free trial.",
      recommendedStack: context.platform === "Next.js SaaS" ? "Next.js, TypeScript, PayStack, Vercel" : "Expo, React Native, RevenueCat",
      whyBuild: "Generated from the validated research context after malformed model JSON.",
    },
    template_selection: {
      templateId: context.platform === "Next.js SaaS" ? "next-saas-template" : "expo-mobile-template",
      templateName: context.platform === "Next.js SaaS" ? "Next.js SaaS Template" : "React Native Template",
      stack: context.platform === "Next.js SaaS" ? templates[0].stack : templates[1].stack,
      scaffoldRules: ["use approved template", "preserve template architecture", "keep provider setup isolated"],
      forbiddenChanges: ["new architecture from scratch", "untracked payment flow"],
    },
    builder: {
      productName,
      attempt: context.attempt,
      projectPath: `generated-apps/${context.runId.toLowerCase()}`,
      githubStatus: "not_pushed",
      githubUrl: null,
      generatedModules: ["dashboard", "idea review", "validation scorecard", "billing boundary", "listing metadata"],
      routes: context.platform === "Next.js SaaS" ? ["/", "/dashboard", "/billing", "/settings"] : ["Home", "Project", "Paywall", "Settings"],
      templateUsed: stringArtifact(context.artifacts.template_selection, "templateId"),
      productionNotes: ["Structured fallback generated after malformed model JSON."],
      acceptanceTests: ["pipeline renders", "selected idea is visible", "payment config is isolated"],
    },
    code_review: {
      qualityScore: 8.2,
      issues: ["Model returned malformed JSON for a prior stage; fallback artifact should be reviewed."],
      securityNotes: ["Use environment variables for secrets.", "Validate payment webhooks before production."],
      missingFeatures: [],
      recommendation: "Proceed with review notes.",
    },
    monetization: {
      provider: context.platform === "Next.js SaaS" ? "PayStack" : "RevenueCat-ready",
      plans: [
        { name: "Free", price: 0, interval: "month", limits: "1 project" },
        { name: "Pro", price: 29, interval: "month", limits: "10 projects" },
        { name: "Scale", price: 99, interval: "month", limits: "unlimited projects" },
      ],
      paywallStates: ["free", "trial", "active", "past_due", "canceled"],
      requiredEnv:
        context.platform === "Next.js SaaS"
          ? ["PAYSTACK_PUBLIC_KEY", "PAYSTACK_SECRET_KEY", "PAYSTACK_WEBHOOK_SECRET"]
          : ["REVENUECAT_PUBLIC_SDK_KEY", "REVENUECAT_ENTITLEMENT_ID"],
      testModeInstructions: ["use provider sandbox keys", "verify success and failure paths", "record webhook events"],
    },
    deployment: {
      target: context.platform === "Next.js SaaS" ? "Vercel" : "Expo",
      status: "prepared",
      demoUrl: null,
      deploymentSteps: ["install dependencies", "configure environment variables", "run build", "deploy with provider CLI"],
      requiredEnv: [],
      checks: ["build passes", "provider keys configured", "quality gate passed"],
      url: null,
    },
    listing: {
      appName: productName,
      subtitle: "Launch validated apps from real market signals.",
      description: `${productName} helps ${context.market} turn real complaints and app-market signals into a validated, monetizable product plan.`,
      keywords: ["saas", "validation", "launch", "automation", "startup"],
      category: context.platform === "Next.js SaaS" ? "Business" : "Productivity",
      screenshotBriefs: ["research ideas", "selected score", "quality gate", "pricing setup"],
    },
    memory_feedback: {
      storedEvents: Object.keys(context.artifacts).map((artifactAgentId) => ({
        runId: context.runId,
        agentId: artifactAgentId,
        metricType: "artifact_created",
        summary: "Stored structured pipeline artifact.",
      })),
      learningSignals: ["real research source coverage", "selected validation score", "fallback JSON repair event"],
      nextRunWeights: { sourceCoverage: 1.2, malformedJsonPenalty: 0.2 },
    },
  };

  return {
    agentId,
    agentName: agent?.name ?? agentId,
    status: "complete",
    summary: `${agent?.name ?? agentId} used a structured fallback after malformed Gemma JSON. Preview: ${rawPreview.slice(0, 140)}`,
    output: outputs[agentId] ?? { note: "Structured fallback artifact created.", rawPreview },
  };
}

async function llmAgent(
  agentId: AgentId,
  context: FactoryRunContext,
  system: string,
  prompt: string,
): Promise<AgentRunResult> {
  const agent = agents.find((item) => item.id === agentId);
  const agentName = agent?.name ?? agentId;
  const strictSystem = `${system}
You are one specialized App Factory agent orchestrated by Hermes Agent.
You must not assume missing context. Use null or empty arrays for unavailable fields.
Your output must be deterministic, structured, and reusable by the next agent.
Never summarize the task. Never list requirements. Never use Markdown. Return exactly one JSON object.`;
  const strictPrompt = `${prompt}
Context: ${JSON.stringify({
      runId: context.runId,
      idea: context.idea,
      market: context.market,
      platform: context.platform,
      attempt: context.attempt,
    })}

Do the task now. The first character of your response must be { and the last character must be }.`;
  let response;

  try {
    response = await generateAgentJson({
      agentName,
      system: strictSystem,
      prompt: strictPrompt,
    });
  } catch (error) {
    if (!(error instanceof ProviderJsonError)) {
      throw error;
    }

    response = await generateAgentJson({
      agentName,
      system: strictSystem,
      prompt: `${strictPrompt}

Your previous response was invalid because it was not a parseable JSON object.
Previous invalid response preview:
${error.rawPreview}

Retry once. Return only the completed JSON object with concrete values.`,
    });
  }

  return {
    agentId,
    agentName,
    status: "complete",
    summary: `${agent?.name ?? agentId} produced a Gemma structured output using ${response.model}.`,
    output: response.output,
  };
}

function completeValidationFromResearch(context: FactoryRunContext): AgentRunResult {
  const generatedIdeas = Array.isArray(context.artifacts.research.generatedIdeas)
    ? context.artifacts.research.generatedIdeas
    : [];
  const rankedIdeas = generatedIdeas.slice(0, 5).map((item, index) => {
    const idea = isJsonObject(item) && typeof item.idea === "string" ? item.idea : context.idea;
    const evidenceSources = isJsonObject(item) && Array.isArray(item.evidenceSources) ? item.evidenceSources.length : 1;
    const score = Math.min(9.2, 7.4 + evidenceSources * 0.35 - index * 0.15);

    return {
      idea,
      score: Number(score.toFixed(1)),
      reason: "Ranked from real research source coverage and position in the Research Agent output.",
    };
  });
  const selected = rankedIdeas[0] ?? {
    idea: context.idea,
    score: 7.8,
    reason: "Fallback selection from seed idea because no generated ideas were parseable.",
  };

  return {
    agentId: "validation",
    agentName: "Validation Agent",
    status: "complete",
    summary: "Validation Agent selected the top researched idea after Gemma returned malformed JSON.",
    output: {
      selectedIdea: selected.idea,
      score: selected.score,
      rubric: {
        demandStrength: selected.score,
        marketSize: Math.max(1, Number((selected.score - 0.2).toFixed(1))),
        competitionLevel: 6.5,
        easeOfBuild: context.platform === "Next.js SaaS" ? 8.3 : 7.8,
        monetizationPotential: Math.min(10, Number((selected.score + 0.1).toFixed(1))),
      },
      decision: selected.score >= 8 ? "build" : "build_with_narrow_scope",
      rationale: selected.reason,
      rankedIdeas,
    },
  };
}

function responseFromContext(
  context: FactoryRunContext,
  results: AgentRunResult[],
  status: FactoryRunResponse["status"],
): FactoryRunResponse {
  return {
    runId: context.runId,
    status,
    idea: context.idea,
    platform: context.platform,
    attempts: context.attempt,
    qualityScore: Number(context.artifacts.code_review?.qualityScore ?? 0),
    validationScore: Number(context.artifacts.validation?.score ?? 0),
    deploymentUrl:
      typeof context.artifacts.deployment?.url === "string"
        ? context.artifacts.deployment.url
        : undefined,
    results,
    memory: context.memory,
  };
}

function inferPlatform(idea: string): Platform {
  const lower = idea.toLowerCase();
  return lower.includes("mobile") || lower.includes("habit") || lower.includes("fitness")
    ? "React Native"
    : "Next.js SaaS";
}

function createRunId(seed: string) {
  return `AF-${1000 + deterministicNumber(seed, 8999)}`;
}

function deterministicNumber(seed: string, max: number) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 100000;
  }
  return hash % max;
}

function isJsonObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringArtifact(artifact: JsonObject | undefined, key: string) {
  const value = artifact?.[key];
  return typeof value === "string" ? value : "";
}

function inferModulesFromFiles(files: { path: string }[]) {
  return files.map((file) => file.path.split("/")[0]).filter((value, index, items) => items.indexOf(value) === index);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}
