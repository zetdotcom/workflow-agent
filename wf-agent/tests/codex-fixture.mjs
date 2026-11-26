// A subprocess peer for deterministic app-server contract tests. It never contacts a model or a remote.
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";

const send = packet => process.stdout.write(JSON.stringify(packet) + "\n");
const pending = new Map();
const cwd = process.cwd();
let threadId, workflow;
const record = value => appendFile(process.env.WF_TEST_CALLS, JSON.stringify(value) + "\n");
const notify = (method, params) => send({ method, params });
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
    await record({ event: "execute", action, skill: params.input[1]?.name, authorizedPublication: input.includes("PR publication after all required checks pass") });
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
    } else if (action.command === "to-pr") {
      const refused = action.ticket === "002-fails";
      notify("item/completed", { ...base, item: { type: "commandExecution", id: "check", command: "npm test", status: refused ? "failed" : "completed", aggregatedOutput: refused ? "Check failed" : "Checks passed", exitCode: refused ? 1 : 0 } });
      if (refused) failure = "Required checks failed.";
      else if (action.ticket === "003-unverified") text = "The PR was created.";
      else {
        const root = join(cwd, ".workflow", "changes", action.change);
        const dir = join(root, "2.todo", action.ticket);
        await writeFile(join(dir, "TO-PR.md"), ["---", "state: delivered-to-review", "delivery_kind: ready",
          "completion_recorded: yes", "push_result: success", "runtime_limitation_recorded: no", "active_phase: 0", "completed_phases: 1",
          "spec_identity: " + action.specIdentity, "plan_identity: " + action.planIdentity, "baseline_branch: " + action.branch,
          "pr_url: https://example.test/pull/17", "---", "# Delivered"].join("\n"));
        await mkdir(join(root, "4.done"), { recursive: true });
        await rename(dir, join(root, "4.done", action.ticket));
        notify("turn/diff/updated", { ...base, diff: "diff --git a/calendar.ts b/calendar.ts\n+export const calendar = true;" });
        notify("item/completed", { ...base, item: { type: "collabAgentToolCall", id: "phase", tool: "spawnAgent", status: "completed", receiverThreadIds: [threadId + "-phase"] } });
        text = "The checks passed and the pull request was created.";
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
    const tool = input.startsWith("Status") ? "wf_status" : "wf_to_pr";
    const ticket = input.startsWith("Propose failure") ? "002" : input.startsWith("Propose unverified") ? "003" : "001";
    const args = { change: "SHOP-8", ticket, reason: "You asked to run the workflow for this ticket." };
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
