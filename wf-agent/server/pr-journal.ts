import { parse } from "yaml";
import { object, type WorkflowAction } from "./chat-model.js";

export function prJournal(header: string | undefined) {
  return object(header && parse(header, { schema: "failsafe" }));
}

export function journalMatches(journal: Record<string, unknown>, action: WorkflowAction) {
  return journal.spec_identity === action.specIdentity && journal.plan_identity === action.planIdentity &&
    journal.baseline_branch === action.branch;
}

export function reviewedCheckpoint(journal: Record<string, unknown>) {
  return typeof journal.reviewed_head === "string" && /^([a-f0-9]{40}|[a-f0-9]{64})$/.test(journal.reviewed_head) &&
    journal.active_phase === "0" && /^[1-9]\d*$/.test(String(journal.completed_phases)) &&
    ((journal.delivery_kind === "ready" && journal.runtime_limitation_recorded === "no") ||
     (journal.delivery_kind === "draft" && journal.runtime_limitation_recorded === "yes"));
}
