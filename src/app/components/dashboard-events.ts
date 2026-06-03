import type { AgentId, AgentRunResult, FactoryRunResponse } from "@/lib/factory";

export type DashboardRunStarted = {
  agentIds: AgentId[];
};

export type DashboardRunCompleted = {
  result: FactoryRunResponse;
};

export type DashboardRunFailed = {
  message: string;
};

export const dashboardEvents = {
  started: "app-factory:run-started",
  completed: "app-factory:run-completed",
  failed: "app-factory:run-failed",
} as const;

export function emitRunStarted(detail: DashboardRunStarted) {
  window.dispatchEvent(new CustomEvent(dashboardEvents.started, { detail }));
}

export function emitRunCompleted(detail: DashboardRunCompleted) {
  window.dispatchEvent(new CustomEvent(dashboardEvents.completed, { detail }));
}

export function emitRunFailed(detail: DashboardRunFailed) {
  window.dispatchEvent(new CustomEvent(dashboardEvents.failed, { detail }));
}

export function agentIdsFromResults(results: AgentRunResult[]) {
  return results.map((result) => result.agentId);
}
