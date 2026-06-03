"use client";

import { useEffect, useState } from "react";
import { dashboardEvents, type DashboardRunCompleted } from "@/app/components/dashboard-events";

type MemoryMetric = {
  label: string;
  value: string;
  detail: string;
};

const initialMetrics: MemoryMetric[] = [
  {
    label: "Ideas generated",
    value: "0",
    detail: "Updates after the Research Agent returns generated ideas.",
  },
  {
    label: "Apps built",
    value: "0",
    detail: "Updates when the Builder Agent produces a build artifact.",
  },
  {
    label: "Feedback loops",
    value: "0",
    detail: "Updates from Memory Feedback Agent stored events and learning signals.",
  },
];

export function MemoryMetrics() {
  const [metrics, setMetrics] = useState(initialMetrics);

  useEffect(() => {
    function onCompleted(event: Event) {
      const { result } = (event as CustomEvent<DashboardRunCompleted>).detail;
      const research = result.results.find((item) => item.agentId === "research")?.output;
      const builder = result.results.find((item) => item.agentId === "builder")?.output;
      const memory = result.results.find((item) => item.agentId === "memory_feedback")?.output;
      const ideas = Array.isArray(research?.generatedIdeas) ? research.generatedIdeas.length : 0;
      const built = builder ? 1 : 0;
      const storedEvents = Array.isArray(memory?.storedEvents) ? memory.storedEvents.length : 0;
      const learningSignals = Array.isArray(memory?.learningSignals) ? memory.learningSignals.length : 0;

      setMetrics([
        {
          label: "Ideas generated",
          value: String(ideas),
          detail: "Generated from live research signals and Gemma synthesis.",
        },
        {
          label: "Apps built",
          value: String(built),
          detail: "Builder Agent produced an application artifact for this run.",
        },
        {
          label: "Feedback loops",
          value: String(storedEvents + learningSignals),
          detail: "Stored memory events plus learning signals from the latest run.",
        },
      ]);
    }

    window.addEventListener(dashboardEvents.completed, onCompleted);
    return () => window.removeEventListener(dashboardEvents.completed, onCompleted);
  }, []);

  return (
    <div className="grid gap-3">
      {metrics.map((signal) => (
        <div key={signal.label} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm text-slate-300">{signal.label}</p>
            <p className="font-mono text-xl text-white">{signal.value}</p>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">{signal.detail}</p>
        </div>
      ))}
    </div>
  );
}
