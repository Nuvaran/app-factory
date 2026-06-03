"use client";

import { useState, useTransition } from "react";
import type { AgentId, AgentRunResult, FactoryRunResponse, Platform } from "@/lib/factory";
import { emitRunCompleted, emitRunFailed, emitRunStarted } from "@/app/components/dashboard-events";

const sampleIdea = "Automate SaaS launch validation and deployment for solo founders";
const agentOrder: AgentId[] = [
  "research",
  "validation",
  "one_pager",
  "template_selection",
  "builder",
  "code_review",
  "quality_gate",
  "monetization",
  "deployment",
  "listing",
  "memory_feedback",
];

export function RunConsole() {
  const [idea, setIdea] = useState(sampleIdea);
  const [market, setMarket] = useState("solo founders and small SaaS teams");
  const [platform, setPlatform] = useState<Platform>("Next.js SaaS");
  const [fullLlm, setFullLlm] = useState(false);
  const [publishToGithub, setPublishToGithub] = useState(true);
  const [deployProject, setDeployProject] = useState(true);
  const [githubRepositoryFullName, setGithubRepositoryFullName] = useState("");
  const [githubBranch, setGithubBranch] = useState("main");
  const [result, setResult] = useState<FactoryRunResponse | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const research = result?.results.find((item) => item.agentId === "research")?.output;
  const validation = result?.results.find((item) => item.agentId === "validation")?.output;
  const generatedIdeas = toObjectArray(research?.generatedIdeas);
  const rankedIdeas = toObjectArray(validation?.rankedIdeas);

  function runPipeline() {
    setError("");
    setResult(null);
    emitRunStarted({ agentIds: agentOrder });
    startTransition(async () => {
      const response = await fetch("/api/hermes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea,
          market,
          platform,
          fullLlm,
          publishToGithub,
          deployProject,
          githubRepositoryFullName,
          githubBranch,
          mode: "execute",
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string; hint?: string } | null;
        setError(
          [payload?.error || "Hermes run failed.", payload?.hint]
            .filter(Boolean)
            .join(" "),
        );
        emitRunFailed({ message: payload?.error || "Hermes run failed." });
        return;
      }

      const payload = (await response.json()) as FactoryRunResponse;
      setResult(payload);
      emitRunCompleted({ result: payload });
    });
  }

  return (
    <section className="rounded-lg border border-cyan-300/20 bg-[#0d1118] p-5 shadow-2xl shadow-black/20">
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Run Hermes Pipeline</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">
            Execute the 11 active agents against a seed idea. Marketing is intentionally
            disabled for this version.
          </p>
        </div>
        <button
          type="button"
          onClick={runPipeline}
          disabled={isPending}
          className="h-10 rounded-md bg-cyan-300 px-4 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Running..." : "Run agents"}
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_0.8fr_0.7fr]">
        <label className="grid gap-2 text-sm text-slate-300">
          Idea
          <input
            value={idea}
            onChange={(event) => setIdea(event.target.value)}
            className="h-11 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
          />
        </label>
        <label className="grid gap-2 text-sm text-slate-300">
          Market
          <input
            value={market}
            onChange={(event) => setMarket(event.target.value)}
            className="h-11 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
          />
        </label>
        <label className="grid gap-2 text-sm text-slate-300">
          Platform
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value as Platform)}
            className="h-11 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
          >
            <option>Next.js SaaS</option>
            <option>React Native</option>
          </select>
        </label>
      </div>

      <label className="mt-4 flex items-center gap-3 text-sm text-slate-300">
        <input
          type="checkbox"
          checked={fullLlm}
          onChange={(event) => setFullLlm(event.target.checked)}
          className="h-4 w-4 accent-cyan-300"
        />
        Run full LLM pipeline for every agent
      </label>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_0.5fr]">
        <label className="grid gap-2 text-sm text-slate-300">
          GitHub repository
          <input
            value={githubRepositoryFullName}
            onChange={(event) => setGithubRepositoryFullName(event.target.value)}
            placeholder="owner/generated-apps or use env"
            className="h-11 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/70"
          />
        </label>
        <label className="grid gap-2 text-sm text-slate-300">
          Branch
          <input
            value={githubBranch}
            onChange={(event) => setGithubBranch(event.target.value)}
            className="h-11 rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus:border-cyan-300/70"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-5">
        <label className="flex items-center gap-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={publishToGithub}
            onChange={(event) => setPublishToGithub(event.target.checked)}
            className="h-4 w-4 accent-cyan-300"
          />
          Push generated project to GitHub
        </label>
        <label className="flex items-center gap-3 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={deployProject}
            onChange={(event) => setDeployProject(event.target.checked)}
            className="h-4 w-4 accent-cyan-300"
          />
          Deploy generated app
        </label>
      </div>

      {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}

      {result ? (
        <div className="mt-5 grid gap-4">
          <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-lg border border-white/10 bg-black/25 p-4">
            <p className="font-mono text-xs text-slate-500">{result.runId}</p>
            <h3 className="mt-2 text-xl font-semibold text-white">{result.status}</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <ResultMetric label="Attempts" value={String(result.attempts)} />
              <ResultMetric label="Quality" value={result.qualityScore.toFixed(1)} />
              <ResultMetric label="Validation" value={result.validationScore.toFixed(1)} />
              <ResultMetric label="Platform" value={result.platform} />
            </div>
            {result.deploymentUrl ? (
              <p className="mt-4 break-all font-mono text-xs text-cyan-200">{result.deploymentUrl}</p>
            ) : null}
          </div>

          <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/[0.04] p-4">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-cyan-200">
              Chosen Idea
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              {stringValue(validation?.selectedIdea) || "No selected idea returned"}
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              {stringValue(validation?.rationale) || "Validation rationale will appear here after the agent run."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <ResultMetric label="Score" value={numberValue(validation?.score)} />
              <ResultMetric label="Demand" value={numberValue(toObject(validation?.rubric)?.demandStrength)} />
              <ResultMetric label="Monetization" value={numberValue(toObject(validation?.rubric)?.monetizationPotential)} />
            </div>
          </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/25 p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Generated Ideas From Research</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Based on Reddit, X when configured, social/startup discussions, and app store metadata.
                </p>
              </div>
              <p className="font-mono text-xs text-slate-500">{generatedIdeas.length} ideas</p>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {generatedIdeas.length > 0 ? (
                generatedIdeas.map((item, index) => {
                  const ranked = rankedIdeas.find((rank) => stringValue(rank.idea) === stringValue(item.idea));

                  return (
                    <article key={`${stringValue(item.idea)}-${index}`} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="text-sm font-semibold text-white">{stringValue(item.idea)}</h4>
                        {ranked ? (
                          <span className="rounded-md bg-cyan-300/10 px-2 py-1 font-mono text-xs text-cyan-200">
                            {numberValue(ranked.score)}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-400">{stringValue(item.painPoint)}</p>
                      <p className="mt-2 text-xs text-slate-500">{stringValue(item.targetUser)}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {toStringArray(item.evidenceSources).map((source) => (
                          <span key={source} className="rounded-md border border-white/10 px-2 py-1 text-xs text-slate-300">
                            {source}
                          </span>
                        ))}
                      </div>
                    </article>
                  );
                })
              ) : (
                <p className="text-sm text-slate-400">No generated ideas were returned by the Research Agent.</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {result.results.map((agentResult, index) => (
              <article key={`${agentResult.agentId}-${index}`} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-white">{agentResult.agentName}</h3>
                  <span className="rounded-md border border-white/10 px-2 py-1 font-mono text-xs text-slate-300">
                    {agentResult.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-400">{agentResult.summary}</p>
                <AgentArtifact result={agentResult} />
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AgentArtifact({ result }: { result: AgentRunResult }) {
  if (result.agentId === "builder") {
    return <BuilderArtifact output={result.output} />;
  }

  if (result.agentId === "deployment") {
    return <DeploymentArtifact output={result.output} />;
  }

  if (result.agentId === "monetization") {
    return <MonetizationArtifact output={result.output} />;
  }

  if (result.agentId === "quality_gate") {
    return <QualityGateArtifact output={result.output} />;
  }

  return <GenericArtifact output={result.output} />;
}

function BuilderArtifact({ output }: { output: Record<string, unknown> }) {
  const modules = toStringArray(output.generatedModules);
  const routes = toStringArray(output.routes);
  const tests = toStringArray(output.acceptanceTests);
  const githubUrl = stringValue(output.githubUrl);

  return (
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      <VisualBlock title="Project">
        <p className="text-sm font-semibold text-white">{stringValue(output.productName) || "Generated app"}</p>
        <p className="mt-1 text-xs text-slate-500">Template: {stringValue(output.templateUsed) || "selected template"}</p>
        <p className="mt-1 text-xs text-slate-500">Files: {numberValue(output.fileCount)}</p>
        {githubUrl ? (
          <a className="mt-3 inline-flex text-sm font-medium text-cyan-200 hover:text-cyan-100" href={githubUrl} target="_blank" rel="noreferrer">
            Open GitHub repository
          </a>
        ) : (
          <p className="mt-3 text-xs leading-5 text-amber-200">
            GitHub push is not available until `GITHUB_TOKEN`, `GITHUB_OWNER`, and repository settings are connected.
          </p>
        )}
      </VisualBlock>
      <VisualList title="Generated Modules" items={modules} />
      <VisualList title="Routes" items={routes} />
      <VisualList title="Files" items={toStringArray(output.files)} />
      <VisualList title="Acceptance Tests" items={tests} />
    </div>
  );
}

function DeploymentArtifact({ output }: { output: Record<string, unknown> }) {
  const url = stringValue(output.url) || stringValue(output.demoUrl);
  const steps = toStringArray(output.deploymentSteps);
  const checks = toStringArray(output.checks);

  return (
    <div className="mt-3 grid gap-3 md:grid-cols-[0.8fr_1.2fr]">
      <VisualBlock title="Live Demo">
        <p className="text-sm text-slate-300">Target: {stringValue(output.target) || "deployment provider"}</p>
        <p className="mt-1 text-sm text-slate-300">Status: {stringValue(output.status) || "prepared"}</p>
        {url ? (
          <a className="mt-3 inline-flex rounded-md bg-cyan-300 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-200" href={url} target="_blank" rel="noreferrer">
            Open live demo
          </a>
        ) : (
          <p className="mt-3 text-xs leading-5 text-amber-200">
            No live demo URL yet. Vercel or Expo credentials must be connected before the Deployment Agent can publish.
          </p>
        )}
      </VisualBlock>
      <div className="grid gap-3">
        <VisualList title="Deployment Steps" items={steps} />
        <VisualList title="Checks" items={checks} />
      </div>
    </div>
  );
}

function MonetizationArtifact({ output }: { output: Record<string, unknown> }) {
  const plans = toObjectArray(output.plans);

  return (
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      {plans.map((plan, index) => (
        <div key={`${stringValue(plan.name)}-${index}`} className="rounded-lg border border-white/10 bg-black/25 p-3">
          <p className="text-sm font-semibold text-white">{stringValue(plan.name)}</p>
          <p className="mt-2 font-mono text-xl text-cyan-200">
            {typeof plan.price === "number" ? `$${plan.price}` : "custom"}
          </p>
          <p className="mt-1 text-xs text-slate-500">{stringValue(plan.interval)}</p>
        </div>
      ))}
    </div>
  );
}

function QualityGateArtifact({ output }: { output: Record<string, unknown> }) {
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      <ResultMetric label="Decision" value={stringValue(output.decision) || "n/a"} />
      <ResultMetric label="Quality" value={numberValue(output.qualityScore)} />
      <ResultMetric label="Attempts" value={numberValue(output.attemptsUsed)} />
    </div>
  );
}

function GenericArtifact({ output }: { output: Record<string, unknown> }) {
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      {Object.entries(output).map(([key, value]) => (
        <VisualBlock key={key} title={labelize(key)}>
          {renderValue(value)}
        </VisualBlock>
      ))}
    </div>
  );
}

function VisualBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/25 p-3">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-600">{title}</p>
      <div className="mt-2 text-sm leading-6 text-slate-300">{children}</div>
    </div>
  );
}

function VisualList({ title, items }: { title: string; items: string[] }) {
  return (
    <VisualBlock title={title}>
      {items.length > 0 ? (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item} className="rounded-md bg-white/[0.04] px-2 py-1 text-xs text-slate-300">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-slate-500">None returned</span>
      )}
    </VisualBlock>
  );
}

function renderValue(value: unknown): React.ReactNode {
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object")) {
      return <VisualList title="Items" items={toStringArray(value)} />;
    }

    return (
      <div className="space-y-2">
        {toObjectArray(value).map((item, index) => (
          <div key={index} className="rounded-md bg-white/[0.04] p-2">
            {Object.entries(item).slice(0, 4).map(([key, entry]) => (
              <p key={key} className="text-xs text-slate-400">
                <span className="text-slate-500">{labelize(key)}:</span> {String(entry)}
              </p>
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (toObject(value)) {
    return (
      <div className="space-y-1">
        {Object.entries(value as Record<string, unknown>).map(([key, entry]) => (
          <p key={key} className="text-xs text-slate-400">
            <span className="text-slate-500">{labelize(key)}:</span> {String(entry)}
          </p>
        ))}
      </div>
    );
  }

  return <span>{String(value ?? "n/a")}</span>;
}

function ResultMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-600">
        {label}
      </p>
      <p className="mt-1 text-slate-200">{value}</p>
    </div>
  );
}

function toObject(value: unknown): Record<string, unknown> | null {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toObjectArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(toObject(item)))
    : [];
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "n/a";
}

function labelize(value: string) {
  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}
