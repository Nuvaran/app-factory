import {
  activeRuns,
  agents,
  getStageIndex,
  hermesPipeline,
  templates,
  type PipelineStage,
} from "@/lib/factory";
import { RunConsole } from "@/app/components/run-console";
import { AgentPipelineTracker } from "@/app/components/agent-pipeline-tracker";
import { MemoryMetrics } from "@/app/components/memory-metrics";

export default function Home() {
  const completedStages = activeRuns[0] ? getStageIndex(activeRuns[0].stage) : 0;

  return (
    <main className="min-h-screen bg-[#080a0f] text-slate-100">
      <section className="border-b border-white/10 bg-[#0d1118]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-10">
          <header className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-cyan-300">
                Hermes Agent Orchestration Layer
              </p>
              <h1 className="mt-3 max-w-4xl text-4xl font-semibold tracking-normal text-white sm:text-5xl">
                App Factory
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-7 text-slate-300">
                A deterministic multi-agent production system for researching,
                validating, building, monetizing, deploying, listing, and
                learning from SaaS and mobile applications at shipping cadence.
              </p>
            </div>

            <div className="grid w-full max-w-md grid-cols-2 gap-3">
              <Metric label="AI agents" value={String(agents.length)} />
              <Metric label="Ship threshold" value="> 8" />
              <Metric label="Retry cap" value="3" />
              <Metric label="API" value="/api/hermes" />
            </div>
          </header>

          <div className="grid gap-3 md:grid-cols-11">
            {hermesPipeline.map((step, index) => (
              <div
                key={step.stage}
                className={`h-2 rounded-full ${
                  index <= completedStages ? "bg-cyan-300" : "bg-white/15"
                }`}
                title={`${step.order}. ${formatStage(step.stage)}`}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-5 py-6 sm:px-8 lg:px-10">
        <RunConsole />
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[1.5fr_0.8fr] lg:px-10">
        <div className="space-y-6">
          <Panel title="Agent Pipeline" subtitle="Strict stage order with reusable input and output contracts.">
            <AgentPipelineTracker agents={agents} />
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Current Runs" subtitle="Real runs appear here after Hermes executes the pipeline.">
            {activeRuns.length > 0 ? (
              <div className="space-y-3">
                {activeRuns.map((run) => (
                <div key={run.id} className="rounded-lg border border-white/10 bg-black/25 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-slate-500">{run.id}</p>
                      <h3 className="mt-1 font-semibold text-white">{run.product}</h3>
                    </div>
                    <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-xs text-emerald-200">
                      {run.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                    <Info label="Platform" value={run.platform} />
                    <Info label="Stage" value={formatStage(run.stage)} />
                    <Info label="Quality" value={run.qualityScore.toFixed(1)} />
                    <Info label="Validation" value={run.validationScore.toFixed(1)} />
                    <Info label="Attempts" value={String(run.attempts)} />
                    <Info label="Revenue" value={run.revenue} />
                  </div>
                </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/15 bg-black/20 p-4">
                <p className="text-sm leading-6 text-slate-400">
                  No persisted Hermes runs yet. Use the run console above to execute
                  the live Gemma-backed agents and inspect their structured outputs.
                </p>
              </div>
            )}
          </Panel>

          <Panel title="Memory System" subtitle="Learning data retained across product generations.">
            <MemoryMetrics />
          </Panel>

          <Panel title="Template Foundation" subtitle="Builder Agent is constrained to approved templates.">
            <div className="space-y-3">
              {templates.map((template) => (
                <div key={template.name} className="rounded-lg border border-white/10 bg-black/25 p-4">
                  <h3 className="text-sm font-semibold text-white">{template.name}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{template.stack}</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">{template.purpose}</p>
                </div>
              ))}
            </div>
          </Panel>
        </aside>
      </section>

      <section className="mx-auto w-full max-w-7xl px-5 pb-10 sm:px-8 lg:px-10">
        <Panel title="Hermes Execution Contract" subtitle="The route handler exposes this orchestration model as structured JSON.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-slate-500">
                <tr className="border-b border-white/10">
                  <th className="py-3 pr-4 font-medium">Order</th>
                  <th className="py-3 pr-4 font-medium">Stage</th>
                  <th className="py-3 pr-4 font-medium">Retry limit</th>
                  <th className="py-3 pr-4 font-medium">Proceed when</th>
                  <th className="py-3 pr-4 font-medium">Failure action</th>
                </tr>
              </thead>
              <tbody>
                {hermesPipeline.map((step) => (
                  <tr key={step.stage} className="border-b border-white/5 text-slate-300">
                    <td className="py-3 pr-4 font-mono text-cyan-200">{step.order}</td>
                    <td className="py-3 pr-4 text-white">{formatStage(step.stage)}</td>
                    <td className="py-3 pr-4">{step.retryLimit}</td>
                    <td className="py-3 pr-4">{step.proceedWhen}</td>
                    <td className="py-3 pr-4">{step.failureAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/25 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 font-mono text-2xl text-white">{value}</p>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-[#0d1118] p-5 shadow-2xl shadow-black/20">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-600">
        {label}
      </p>
      <p className="mt-1 leading-5 text-slate-300">{value}</p>
    </div>
  );
}

function formatStage(stage: PipelineStage) {
  return stage
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}
