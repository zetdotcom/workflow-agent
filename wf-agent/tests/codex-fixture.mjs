// A subprocess peer for deterministic app-server contract tests. It never contacts a model or a remote.
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { workflowDocument } from "./provider-tools-project.mjs";

const send = packet => process.stdout.write(JSON.stringify(packet) + "\n");
const pending = new Map();
const cwd = process.cwd();
let threadId, workflow;
const record = value => appendFile(process.env.WF_TEST_CALLS, JSON.stringify(value) + "\n");
const notify = (method, params) => send({ method, params });
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

async function writeJournal(dir, action, state, head) {
  const delivered = state === "delivered-to-review";
  const publishing = state === "delivery";
  const prepared = state === "ready-for-pr" || publishing || delivered;
  const lines = ["---", "created: 2026-11-26", "updated: 2026-11-26", "state: " + state,
    "spec_identity: " + action.specIdentity, "plan_identity: " + action.planIdentity,
    "baseline_head: " + action.baselineHead, "baseline_branch: " + action.branch,
    "baseline_paths_fingerprint: test-paths", "active_phase: " + (prepared ? 0 : 1), "completed_phases: " + (prepared ? 1 : 0),
    "phase_attempts: 1", "review_cycle: 1", "delivery_kind: " + (prepared ? "ready" : "none"),
    "runtime_limitation_recorded: no", "completion_recorded: " + (delivered ? "yes" : "no"), "push_result: " + (delivered || publishing ? "success" : "none")];
  if (prepared) lines.push("reviewed_head: " + head);
  if (delivered || publishing) lines.push("publication_remote: " + action.remote, "target_branch: " + action.targetBranch,
    "target_head: " + action.targetHead, "pr_url: https://example.test/pull/17");
  lines.push("---", "# Ticket delivery", "", "Reviewed receipt implementation.");
  await writeFile(join(dir, "TO-PR.md"), lines.join("\n"));
}
function request(method, params) {
  const id = randomUUID();
  const promise = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  send({ method, id, params });
  return promise;
}

async function turn(params, turnId) {
  const base = { threadId, turnId };
  const input = params.input[0].text;
  let text = "The plan explains the ticket approach.";
  let failure;
  if (input.startsWith("Wait for stop")) {
    notify("item/completed", { ...base, item: { id: "waiting", type: "agentMessage", text: "Waiting for interruption." } });
    return;
  }
  if (workflow) {
    const action = JSON.parse(input.split("\n")[1]);
    await record({ event: "execute", action, skill: params.input[1]?.name });
    if (action.command === "plan") {
      if (action.ticket === "002-fails") failure = "The planning inputs are incomplete.";
      else if (action.ticket === "002-plan-update" && action.reason.startsWith("Update the plan for")) failure = "The plan update was interrupted.";
      else {
        const root = join(cwd, ".workflow", "changes", action.change);
        const dir = join(root, action.stage === "To Do" ? "2.todo" : "1.draft", action.ticket);
        let plan = "# Implementation Plan\n\nDeliver receipts by email.";
        if (action.specDigest) {
          const spec = await readFile(join(dir, "SPEC.md"), "utf8");
          const scenarios = [...spec.matchAll(/^### (.+)$/gm)].map(match => match[1]);
          plan = "---\ncreated: 2026-11-26\nupdated: 2026-11-26\nspec_digest: " + action.specDigest + "\n---\n\n" + plan +
            "\n\n## Specification Verification\n\n| Scenario | Seam | Evidence | Phase |\n| --- | --- | --- | --- |\n" +
            scenarios.map(heading => "| " + heading + " | Receipt page | Browser test | 1 |").join("\n");
        }
        await writeFile(join(dir, "PLAN.md"), plan);
        await writeFile(join(dir, "PLAN-BRIEF.md"), "# Plan Brief\n\nEmail receipt delivery.");
        if (action.stage === "Draft") {
          await writeFile(join(root, "STATUS.md"), "# Checkout\n\n- 001 Receipts — To Do");
          await mkdir(join(root, "2.todo"), { recursive: true });
          await rename(dir, join(root, "2.todo", action.ticket));
        }
        text = "The implementation plan is ready.";
      }
    } else if (action.command === "specify") {
      const folder = action.stage === "To Do" ? "2.todo" : "1.draft";
      const dir = join(cwd, ".workflow", "changes", action.change, folder, action.ticket);
      await writeFile(join(dir, "SPEC.md"), "---\ncreated: 2026-11-26\nupdated: 2026-11-26\n---\n\n" + action.approvedSpec + "\n");
      text = "The confirmed specification is saved.";
    } else if (action.command === "plan-review") {
      const dir = join(cwd, ".workflow", "changes", action.change, "2.todo", action.ticket);
      if (action.ticket === "002-review-blocked") {
        text = "Confirm the payment provider contract before implementing.";
        await writeFile(join(dir, "REVIEWS.md"), "# Reviews\n\n### Plan Review — 2026-11-26\n\n**Verdict:** blocked\n\n" + text);
      } else {
        await writeFile(join(dir, "PLAN.md"), "# Implementation Plan\n\nVerify the receipt date.");
        await writeFile(join(dir, "PLAN-BRIEF.md"), "# Plan Brief\n\nInclude the receipt date.");
        await writeFile(join(dir, "REVIEWS.md"), "# Reviews\n\n### Plan Review — 2026-11-26\n\n**Verdict:** needs-changes\n");
        text = "The plan and brief have been revised.";
      }
    } else if (action.command === "complete" || action.command === "reopen") {
      const completing = action.command === "complete";
      const root = join(cwd, ".workflow", "changes", action.change);
      const dir = join(root, completing ? "3.in-progress" : "4.done", action.ticket);
      if (completing && action.ticket === "002-local-unverified") failure = "Completion requires successful verification evidence.";
      else {
        const stage = completing ? "Done" : "In Progress";
        const target = join(root, completing ? "4.done" : "3.in-progress");
        await appendFile(join(dir, "PROGRESS.md"), completing ? "\n\n### Completed - 2026-11-26\n\nVerified local work." :
          "\n\n### Reopened - 2026-11-26\n\n" + action.reason);
        await mkdir(target, { recursive: true });
        await rename(dir, join(target, action.ticket));
        await writeFile(join(root, "STATUS.md"), "# Checkout\n\n- " + action.ticket + " — " + stage);
        text = completing ? "Local work completed." : "The ticket has been reopened.";
      }
    } else if (action.command === "prepare-pr") {
      const refused = action.ticket === "002-fails";
      notify("item/completed", { ...base, item: { type: "commandExecution", id: "check", command: "npm test", status: refused ? "failed" : "completed", aggregatedOutput: refused ? "Check failed" : "Checks passed", exitCode: refused ? 1 : 0 } });
      if (refused) failure = "Required checks failed.";
      else if (action.ticket === "003-unverified") text = "The work is ready for a PR.";
      else {
        const root = join(cwd, ".workflow", "changes", action.change);
        const dir = join(root, "3.in-progress", action.ticket);
        if (action.stage === "To Do") {
          await mkdir(join(root, "3.in-progress"), { recursive: true });
          await writeJournal(join(root, "2.todo", action.ticket), action, "phase-1");
          await rename(join(root, "2.todo", action.ticket), dir);
        }
        if (action.ticket === "004-resume" && action.stage === "To Do") failure = "Implementation was interrupted.";
        else {
          const file = action.ticket === "001-receipts" ? "calendar.ts" : "receipt-" + action.ticket.slice(0, 3) + ".ts";
          await writeFile(join(cwd, file), "export const calendar = true;\n");
          git("add", "--", file);
          git("-c", "user.name=Board Test", "-c", "user.email=board@example.test", "-c", "commit.gpgsign=false",
            "commit", "-m", "feat: add verified receipt delivery", "--", file);
          await writeJournal(dir, action, "ready-for-pr", git("rev-parse", "HEAD"));
          await writeFile(join(root, "STATUS.md"), "# Checkout\n\n- " + action.ticket + " — In Progress");
          notify("turn/diff/updated", { ...base, diff: "diff --git a/" + file + " b/" + file + "\n+export const calendar = true;" });
          notify("item/completed", { ...base, item: { type: "collabAgentToolCall", id: "phase", tool: "spawnAgent", status: "completed", receiverThreadIds: [threadId + "-phase"] } });
          text = "The checks passed and reviewed work is ready for publication.";
        }
      }
    } else if (action.command === "publish-pr") {
      if (action.ticket === "005-unverified-publish") text = "The pull request was created.";
      else {
        const root = join(cwd, ".workflow", "changes", action.change);
        const dir = join(root, "3.in-progress", action.ticket);
        if (git("rev-parse", "HEAD") !== action.approvedHead) throw new Error("Fixture received a stale publication approval");
        const prepared = await readFile(join(dir, "TO-PR.md"), "utf8");
        const existing = /^pr_url: /m.test(prepared);
        if (!existing) await record({ event: "fixture-pr-created", ticket: action.ticket });
        if (action.ticket === "004-resume" && !existing) {
          await writeJournal(dir, action, "delivery", action.approvedHead);
          failure = "Publication was interrupted after the PR was recorded.";
        } else {
          await writeJournal(dir, action, "delivered-to-review", action.approvedHead);
          await writeFile(join(dir, "PROGRESS.md"), workflowDocument("# Progress\n\nVerified and published the reviewed commit."));
          await mkdir(join(root, "4.done"), { recursive: true });
          await rename(dir, join(root, "4.done", action.ticket));
          await writeFile(join(root, "STATUS.md"), workflowDocument("# Checkout\n\n- " + action.ticket + " — Done"));
          text = "The approved reviewed commit was published.";
        }
      }
    } else {
      const decision = await request("item/commandExecution/requestApproval", { ...base, itemId: "status", command: "git status", reason: "Inspect status" });
      await record({ event: "hostPermission", decision: decision.decision });
      text = "Status has been checked.";
    }
  } else if (params.outputSchema?.properties?.diagrams) {
    text = JSON.stringify({
      summary: "Delivery will queue paid receipts and retry interrupted email sends.",
      diagrams: [{
        title: "Receipt delivery",
        current: { nodes: [{ id: "order", label: "Paid order" }, { id: "mail", label: "Send receipt" }],
          edges: [{ from: "order", to: "mail", label: "send immediately" }] },
        proposed: { nodes: [{ id: "order", label: "Paid order" }, { id: "queue", label: "Receipt queue" }, { id: "mail", label: "Send receipt" }],
          edges: [{ from: "order", to: "queue", label: "enqueue" }, { from: "queue", to: "mail", label: "retry delivery" }] }
      }],
      codeExamples: [{ path: "checkout.js", symbol: "deliverReceipt", startLine: 1, endLine: 2,
        proposed: "export function deliverReceipt(order) { return queue.enqueue(order); }",
        explanation: "Receipt delivery moves into a retryable queue." }],
      reviewFocus: ["Review queue ordering and duplicate receipt behavior."], uncertainties: []
    });
  } else if (params.outputSchema?.properties?.markdown) {
    const draft = JSON.parse(input.split("\n")[1]);
    const scenario = draft.feedback ? "Delivery reminder" : "Receipt delivery";
    text = JSON.stringify({ markdown: "# Receipt behavior\n\n## User Stories\n\nA buyer receives a receipt.\n\n## Scenarios\n\n### " + scenario +
      "\n\nGiven a paid order, when the receipt is ready, then email it to the buyer." });
  } else if (input.startsWith("Propose") || input.startsWith("Status")) {
    const tool = input.startsWith("Status") ? "wf_status" : input.startsWith("Propose publication") ? "wf_publish_pr" : "wf_prepare_pr";
    const ticket = input.startsWith("Propose failure") ? "002" : input.startsWith("Propose unverified") ? "003" :
      input.startsWith("Propose resume") ? "004" : input.startsWith("Propose undelivered") ? "005" : "001";
    const args = { change: "SHOP-8", ticket, reason: "You asked to run the workflow for this ticket." };
    if (tool === "wf_prepare_pr") args.offerPublication = !input.startsWith("Propose resume");
    const item = { type: "dynamicToolCall", id: "action", tool, arguments: args };
    notify("item/started", { ...base, item: { ...item, status: "inProgress" } });
    const result = await request("item/tool/call", { ...base, callId: item.id, tool, arguments: args });
    notify("item/completed", { ...base, item: { ...item, status: result.success ? "completed" : "failed", ...result } });
    text = result.success ? "The action is ready for your authorization." : result.contentItems[0].text;
  }
  notify("item/completed", { ...base, item: { id: "reason", type: "reasoning", summary: ["Checked the requested ticket."], content: ["non-public test content"] } });
  notify("item/completed", { ...base, item: { id: "message", type: "agentMessage", text } });
  notify("turn/completed", { threadId, turn: { id: turnId, status: failure ? "failed" : "completed", error: failure ? { message: failure } : null } });
}

async function packet(value) {
  const { id, method, params } = value;
  if (!method) {
    const callback = pending.get(id);
    pending.delete(id);
    return value.error ? callback.reject(new Error(value.error.message)) : callback.resolve(value.result);
  }
  if (method === "initialized") return;
  let result = {};
  if (method === "config/read") result = { config: { mcp_servers: { external: {} } } };
  if (method === "skills/list") result = { data: [{ cwd, skills: [{ name: "wf", enabled: true, path: join(cwd, "skills", "wf", "SKILL.md") }] }] };
  if (method === "thread/items/list") result = { data: [{ turnId: "review", item: { type: "commandExecution", id: "verify", command: "npm run verify", exitCode: 0, status: "completed", aggregatedOutput: "Verification passed" } }], nextCursor: null };
  if (method === "thread/start" || method === "thread/resume") {
    threadId = params.threadId || randomUUID();
    workflow = params.sandbox !== "read-only";
    await record({ event: method, threadId, workflow, tools: params.dynamicTools?.map(t => t.name), config: params.config });
    result = { thread: { id: threadId } };
  }
  if (method === "turn/start") {
    const turnId = randomUUID();
    send({ id, result: { turn: { id: turnId, status: "inProgress" } } });
    return turn(params, turnId);
  }
  send({ id, result });
}

createInterface({ input: process.stdin }).on("line", line => { void packet(JSON.parse(line)); });
