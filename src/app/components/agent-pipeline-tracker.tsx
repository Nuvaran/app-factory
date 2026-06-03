"use client";

import { useEffect, useMemo, useState } from "react";
import type { AgentDefinition, AgentId, AgentStatus } from "@/lib/factory";
import { dashboardEvents, type DashboardRunCompleted, type DashboardRunStarted } from "@/app/components/dashboard-events";

export function AgentPipelineTracker({ agents }: { agents: AgentDefinition[] }) {
  const [statuses, setStatuses] = useState<Record<AgentId, AgentStatus>>(
    () => Object.fromEntries(agents.map((agent) => [agent.id, "ready"])) as Record<AgentId, AgentStatus>,
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const agentIds = useMemo(() => agents.map((agent) => agent.id), [agents]);

  useEffect(() => {
    function onStarted(event: Event) {
      const detail = (event as CustomEvent<DashboardRunStarted>).detail;
      setActiveIndex(0);
      setStatuses(
        Object.fromEntries(detail.agentIds.map((agentId, index) => [agentId, index === 0 ? "running" : "ready"])) as Record<
          AgentId,
          AgentStatus
        >,
      );
    }

    function onCompleted(event: Event) {
      const detail = (event as CustomEvent<DashboardRunCompleted>).detail;
      const completed = new Set(detail.result.results.map((result) => result.agentId));
      setActiveIndex(-1);
      setStatuses(
        Object.fromEntries(agentIds.map((agentId) => [agentId, completed.has(agentId) ? "complete" : "ready"])) as Record<
          AgentId,
          AgentStatus
        >,
      );
    }

    window.addEventListener(dashboardEvents.started, onStarted);
    window.addEventListener(dashboardEvents.completed, onCompleted);

    return () => {
      window.removeEventListener(dashboardEvents.started, onStarted);
      window.removeEventListener(dashboardEvents.completed, onCompleted);
    };
  }, [agentIds]);

  useEffect(() => {
    if (activeIndex < 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const next = Math.min(current + 1, agentIds.length - 1);
        setStatuses(
          Object.fromEntries(
            agentIds.map((agentId, index) => [
              agentId,
              index < next ? "complete" : index === next ? "running" : "ready",
            ]),
          ) as Record<AgentId, AgentStatus>,
        );
        return next;
      });
    }, 1800);

    return () => window.clearInterval(timer);
  }, [activeIndex, agentIds]);

  return (
    <div className="grid gap-3">
      {agents.map((agent, index) => (
        <article
          key={agent.id}
          className="grid gap-4 rounded-lg border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[44px_1fr_auto]"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-md border border-white/10 bg-black/30 font-mono text-sm text-cyan-200">
            {String(index + 1).padStart(2, "0")}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white">{agent.name}</h2>
              <StatusBadge status={statuses[agent.id] ?? "ready"} />
            </div>
            <p className="mt-1 text-sm text-slate-300">{agent.responsibility}</p>
            <div className="mt-3 grid gap-2 text-xs text-slate-400 md:grid-cols-3">
              <Info label="Input" value={agent.input} />
              <Info label="Output" value={agent.output} />
              <Info label="Guardrail" value={agent.guardrail} />
            </div>
          </div>
          <p className="font-mono text-xs text-slate-500">{agent.owner}</p>
        </article>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  const styles: Record<AgentStatus, string> = {
    ready: "border-slate-500/40 bg-slate-400/10 text-slate-300",
    running: "border-cyan-300/40 bg-cyan-300/10 text-cyan-200",
    blocked: "border-rose-300/40 bg-rose-300/10 text-rose-200",
    complete: "border-emerald-300/40 bg-emerald-300/10 text-emerald-200",
  };

  return <span className={`rounded-md border px-2 py-1 text-xs ${styles[status]}`}>{status}</span>;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-slate-600">{label}</p>
      <p className="mt-1 leading-5 text-slate-300">{value}</p>
    </div>
  );
}
