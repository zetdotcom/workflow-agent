import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const date = "2026-11-26";
export const workflowDocument = body => "---\ncreated: " + date + "\nupdated: " + date + "\n---\n\n" + body + "\n";
const title = id => id.slice(4).replace(/-/g, " ").replace(/^./, initial => initial.toUpperCase());

export function checkoutStatus(todo, note, done = [], inProgress = []) {
  const rows = ids => ids.map(id => "- `" + id.slice(0, 3) + "` " + title(id)).join("\n");
  return [
    "---\nupdated: " + date + "\n---", "# Checkout", "## Progress: " + done.length + "/" + (todo.length + inProgress.length + done.length) + " done",
    inProgress.length && "### In Progress\n\n" + rows(inProgress),
    todo.length && "### Todo\n\n" + rows(todo), done.length && "### Done\n\n" + rows(done), note
  ].filter(Boolean).join("\n\n") + "\n";
}

export async function plannedCheckout(repository, tickets) {
  const change = join(repository, ".workflow", "changes", "SHOP-8-checkout");
  for (const stage of ["1.draft", "2.todo", "3.in-progress", "4.done"]) await mkdir(join(change, stage), { recursive: true });
  await writeFile(join(change, "CONTEXT.md"), workflowDocument("# Checkout\n\n## Goal\n\nSend receipts."));
  await writeFile(join(change, "STATUS.md"), checkoutStatus(tickets));
  for (const id of tickets) {
    const directory = join(change, "2.todo", id);
    await mkdir(directory);
    await writeFile(join(directory, "TICKET.md"), workflowDocument("# " + id.slice(0, 3) + " — " + title(id)));
    await writePlannedDocuments(directory);
  }
  return change;
}

export async function writePlannedDocuments(ticket) {
  const spec = "# Receipt behavior\n\n## User Story: Payment receipt\n\n### Scenario: Send a receipt\n\n" +
    "- **GIVEN** a paid order\n- **WHEN** checkout completes\n- **THEN** send a receipt\n\n" +
    "## Protected Behaviors\n\n- Keep checkout source history.";
  const sha = createHash("sha256").update(spec).digest("hex");
  const plan = [
    "---", "created: 2026-11-26", "updated: 2026-11-26", "spec_digest: " + sha, "---",
    "# Implementation Plan", "", "## Specification Verification", "",
    "| Scenario | Seam | Evidence | Phase |", "| --- | --- | --- | --- |", "| Send a receipt | Checkout | Playwright receipt test | 1 |",
    "| Keep checkout source history. | Git | Inspect the verified commits | 1 |"
  ].join("\n");
  await Promise.all([
    writeFile(join(ticket, "SPEC.md"), workflowDocument(spec)),
    writeFile(join(ticket, "PLAN.md"), plan),
    writeFile(join(ticket, "PLAN-BRIEF.md"), workflowDocument("# Plan Brief\n\nSend receipts after checkout."))
  ]);
}

export async function recordDeliveryStep(repository, action, { url, draft = false, head = action.baselineHead, omitFingerprint = false }) {
  const change = join(repository, ".workflow", "changes", action.change);
  const publishing = action.command === "publish-pr";
  const ticket = join(change, publishing ? "3.in-progress" : "2.todo", action.ticket);
  const baselinePaths = execFileSync("git", ["status", "--porcelain=v1", "-z"], { cwd: repository });
  const fingerprint = createHash("sha256").update(baselinePaths).digest("hex");
  const evidence = draft
    ? "Runtime limitation: browser unavailable. Human action: open the changed page and verify the ticket flow."
    : "Implementation, verification and independent review completed.";
  const journal = [
    "---", "created: " + date, "updated: " + date, "state: " + (publishing ? "delivered-to-review" : "ready-for-pr"),
    "spec_identity: " + action.specIdentity, "plan_identity: " + action.planIdentity,
    "baseline_branch: " + action.branch, "baseline_head: " + head,
    ...(omitFingerprint ? [] : ["baseline_paths_fingerprint: " + fingerprint]),
    "active_phase: 0", "completed_phases: 1", "phase_attempts: 1", "review_cycle: 1",
    "delivery_kind: " + (draft ? "draft" : "ready"), "runtime_limitation_recorded: " + (draft ? "yes" : "no"),
    "browser_verification: " + (draft ? "unavailable" : "not-applicable"), "reviewed_head: " + action.approvedHead,
    "completion_recorded: " + (publishing ? "yes" : "no"), "push_result: " + (publishing ? "success" : "none"),
    ...(publishing ? ["publication_remote: " + action.remote, "target_branch: " + action.targetBranch, "target_head: " + action.targetHead, "pr_url: " + url] : []),
    "---", "", "# Delivery", "", evidence, ""
  ].join("\n");
  await writeFile(join(ticket, "TO-PR.md"), journal);
  await writeFile(join(ticket, "PROGRESS.md"), workflowDocument("# Progress\n\n" + evidence));
  await rename(ticket, join(change, publishing ? "4.done" : "3.in-progress", action.ticket));
  const [remaining, active, completed] = await Promise.all(["2.todo", "3.in-progress", "4.done"].map(stage => readdir(join(change, stage))));
  await writeFile(join(change, "STATUS.md"), checkoutStatus(remaining.sort(), undefined, completed.sort(), active.sort()));
}
