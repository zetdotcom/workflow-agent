import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { commitWorkflowFixture, fixture, peerEnvironment } from "./fixture.mjs";
import { plannedCheckout, workflowDocument, writePlannedDocuments } from "./provider-tools-project.mjs";

const launcher = fileURLToPath(new URL("../bin/wf-agent.js", import.meta.url));
let browser;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function withBoard(repository, exercise, env = {}, recording) {
  const app = spawn(process.execPath, [launcher, "--no-open"], {
    cwd: repository,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env },
  });
  const closed = once(app, "close");
  const output = createInterface({ input: app.stdout });
  let stderr = "";
  app.stderr.setEncoding("utf8").on("data", chunk => { stderr += chunk; });

  try {
    const [line] = await Promise.race([
      once(output, "line", { signal: AbortSignal.timeout(10_000) }),
      closed.then(([code]) => { throw new Error("wf-agent exited before serving (" + code + "): " + stderr); }),
    ]);
    const launch = /^Workflow board: (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
    assert.ok(launch, "Expected a board URL from the CLI, received " + line);

    const evidence = recording && process.env.WF_EVIDENCE_DIR ? resolve(process.env.WF_EVIDENCE_DIR) : undefined;
    if (evidence) await mkdir(evidence, { recursive: true });
    const page = await browser.newPage(evidence ? {
      viewport: { width: 1440, height: 960 },
      recordVideo: { dir: evidence, size: { width: 1080, height: 720 } },
    } : {});
    page.setDefaultTimeout(10_000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(launch[1]);
      await exercise(page, async name => {
        if (evidence) await page.screenshot({ path: join(evidence, name + ".png") });
      });
      assert.deepEqual(errors, [], "Uncaught browser errors");
    } finally {
      await page.context().close();
      if (evidence) {
        const video = page.video();
        await video.saveAs(join(evidence, recording + ".webm"));
        await video.delete();
      }
    }
  } finally {
    output.close();
    app.kill();
    await closed;
  }
}

async function createChange(repository, id, title, goal = "Deliver " + title.toLowerCase() + ".") {
  const change = join(repository, ".workflow", "changes", id);
  await mkdir(change, { recursive: true });
  await writeFile(join(change, "CONTEXT.md"), "# " + title + "\n\n## Goal\n\n" + goal);
  return change;
}

async function createTicket(change, folder, id, title, summary = "") {
  const ticket = join(change, folder, id);
  await mkdir(ticket, { recursive: true });
  await writeFile(join(ticket, "TICKET.md"), "# " + id.split("-")[0] + " — " + title + "\n\n" + summary);
  return ticket;
}

async function createArchive(repository, id, date, title, summary) {
  const archive = join(repository, ".workflow", "archive", date + "-" + id);
  await mkdir(archive, { recursive: true });
  await writeFile(join(archive, "SUMMARY.md"), [
    "---", "change: " + id, "archived: " + date, "outcome: completed", "---",
    "# " + title, "", "## Outcome", "", summary,
  ].join("\n"));
}

const lane = (page, name) => page.getByRole("region", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const closeDetails = page => page.getByRole("button", { name: "Close details" }).click();

test("generates a plan from either ticket view and keeps failures in Draft", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  await createTicket(change, "1.draft", "001-receipts", "Receipts");
  await createTicket(change, "1.draft", "002-fails", "Missing inputs");
  const env = await peerEnvironment(t, repository);

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    const card = (stage, name) => lane(page, stage).getByRole("article").filter({ hasText: name });
    const generate = item => item.getByRole("button", { name: "Generate plan", exact: true });
    await generate(card("Draft", "Receipts")).waitFor();
    await card("Draft", "Receipts").getByRole("link", { name: "Parent change SHOP-8" }).click();
    await generate(card("Draft", "Receipts")).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await card("To Do", "Receipts").waitFor();
    assert.match(await readFile(join(change, "STATUS.md"), "utf8"), /001 Receipts — To Do/);
    await screenshot("001-plan-generated");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await link(page, "001 Receipts").click();
    const details = page.getByRole("dialog", { name: "Receipts" });
    await details.getByText("Plan brief", { exact: true }).click();
    await details.getByText("Email receipt delivery.", { exact: true }).waitFor();
    await details.getByText("Plan", { exact: true }).click();
    await details.getByText("Deliver receipts by email.", { exact: true }).waitFor();
    await screenshot("001-plan-documents");
    await closeDetails(page);
    await link(page, "← Back to changes").click();
    await link(page, "Tickets").click();
    await card("To Do", "Receipts").waitFor();
    await generate(card("Draft", "Missing inputs")).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("The planning inputs are incomplete.", { exact: true }).waitFor();
    await card("Draft", "Missing inputs").waitFor();
    await screenshot("001-plan-blocked");
  }, env, "001-generate-plan");
});

test("revises and confirms a full behavior spec and discards declined drafts", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "1.draft", "001-receipts", "Receipts");

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    await link(page, "001 Receipts").click();
    const details = page.getByRole("dialog", { name: "Receipts" });
    await details.getByRole("button", { name: "Generate spec" }).click();
    await page.getByRole("heading", { name: "Receipt delivery" }).waitFor();
    await assert.rejects(readFile(join(ticket, "SPEC.md")), { code: "ENOENT" });
    await page.getByRole("button", { name: "Decline" }).click();
    await page.getByRole("button", { name: "Confirm specification" }).waitFor({ state: "detached" });
    await assert.rejects(readFile(join(ticket, "SPEC.md")), { code: "ENOENT" });

    await details.getByRole("button", { name: "Generate spec" }).click();
    await page.getByRole("heading", { name: "Receipt delivery" }).waitFor();
    const input = page.getByRole("textbox", { name: "Message Codex" });
    await input.fill("Include a delivery reminder.");
    await input.press("Enter");
    await page.getByRole("heading", { name: "Delivery reminder" }).waitFor();
    await screenshot("002-spec-confirmation");
    await page.getByRole("button", { name: "Confirm specification", exact: true }).click();
    await page.getByText("Specification saved", { exact: true }).waitFor();
    assert.match(await readFile(join(ticket, "SPEC.md"), "utf8"), /### Delivery reminder/);
    await details.getByText("Specification", { exact: true }).click();
    await details.getByRole("heading", { name: "Delivery reminder" }).waitFor();
    await details.getByText("Draft", { exact: true }).waitFor();
    await screenshot("002-saved-spec");
  }, await peerEnvironment(t, repository), "002-confirm-spec");
});

test("reviews a To Do plan and displays its verdict and revised documents", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "2.todo", "001-receipts", "Receipts");
  await writeFile(join(ticket, "PLAN.md"), "# Implementation Plan\n\nEmail receipts.");
  await writeFile(join(ticket, "PLAN-BRIEF.md"), "# Plan Brief\n\nDeliver receipts.");
  const blocked = await createTicket(change, "2.todo", "002-review-blocked", "Payment provider");
  await writeFile(join(blocked, "PLAN.md"), "# Implementation Plan\n\nValidate payment provider.");
  await writeFile(join(blocked, "PLAN-BRIEF.md"), "# Plan Brief\n\nPayment provider contract.");

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    await link(page, "001 Receipts").click();
    const details = page.getByRole("dialog", { name: "Receipts" });
    await details.getByRole("button", { name: "Review plan" }).click();
    await page.getByText("Review the plan and brief. The review can update both documents.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Plan review · needs-changes", { exact: true }).waitFor();
    await page.getByText("Updated PLAN.md and PLAN-BRIEF.md. Open the revised documents in ticket details.", { exact: true }).waitFor();
    await details.getByText("Plan", { exact: true }).click();
    await details.getByText("Verify the receipt date.", { exact: true }).waitFor();
    await details.getByText("Plan brief", { exact: true }).click();
    await details.getByText("Include the receipt date.", { exact: true }).waitFor();
    await screenshot("004-plan-review");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await closeDetails(page);
    await link(page, "002 Payment provider").click();
    await page.getByRole("button", { name: "Review plan" }).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Plan review · blocked", { exact: true }).waitFor();
    await page.getByText("Confirm the payment provider contract before implementing.", { exact: true }).waitFor();
    assert.match(await readFile(join(blocked, "PLAN.md"), "utf8"), /Validate payment provider/);
    await screenshot("004-review-blocked");
  }, await peerEnvironment(t, repository), "004-plan-review");
});

test("updates a planned ticket after spec confirmation and retries interrupted planning", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const success = await createTicket(change, "2.todo", "001-receipts", "Receipts");
  const failure = await createTicket(change, "2.todo", "002-plan-update", "Reminder");
  for (const ticket of [success, failure]) {
    await writeFile(join(ticket, "PLAN.md"), "# Implementation Plan\n\nInitial plan.");
    await writeFile(join(ticket, "PLAN-BRIEF.md"), "# Plan Brief\n\nInitial brief.");
  }

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    async function confirmFromCard(name) {
      await link(page, name).click();
      await page.getByRole("dialog").getByRole("button", { name: "Generate spec" }).click();
      await page.getByRole("heading", { name: "Receipt delivery" }).waitFor();
      await page.getByRole("button", { name: "Confirm specification", exact: true }).click();
    }
    await confirmFromCard("001 Receipts");
    await page.getByText("Plan updated", { exact: true }).waitFor();
    assert.match(await readFile(join(success, "PLAN.md"), "utf8"), /\| Receipt delivery \| Receipt page \| Browser test \| 1 \|/);
    assert.match(await readFile(join(success, "PLAN-BRIEF.md"), "utf8"), /Email receipt delivery/);
    await screenshot("003-plan-updated");

    await page.getByRole("dialog").getByRole("button", { name: "Generate spec" }).click();
    await page.getByRole("heading", { name: "Receipt delivery" }).waitFor();
    const feedback = page.getByRole("textbox", { name: "Message Codex" });
    await feedback.fill("Add a delivery reminder to the behavior.");
    await feedback.press("Enter");
    await page.getByRole("heading", { name: "Delivery reminder" }).waitFor();
    await page.getByRole("button", { name: "Confirm specification", exact: true }).click();
    await page.getByText("Plan updated", { exact: true }).waitFor();
    assert.match(await readFile(join(success, "PLAN.md"), "utf8"), /\| Delivery reminder \| Receipt page \| Browser test \| 1 \|/);
    await screenshot("003-plan-updated-after-revision");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await closeDetails(page);
    await confirmFromCard("002 Reminder");
    await page.getByText("The plan update was interrupted.", { exact: true }).waitFor();
    assert.match(await readFile(join(failure, "SPEC.md"), "utf8"), /### Receipt delivery/);
    assert.match(await readFile(join(failure, "PLAN.md"), "utf8"), /Initial plan/);
    await page.getByText("The plan needs to be updated for the confirmed specification.", { exact: true }).waitFor();
    await screenshot("003-plan-retry-available");
    await page.getByRole("dialog").getByRole("button", { name: "Update plan", exact: true }).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Plan ready", { exact: true }).waitFor();
    assert.match(await readFile(join(failure, "PLAN.md"), "utf8"), /spec_digest: [a-f0-9]{64}/);
    await page.getByRole("dialog").getByRole("button", { name: "Update plan", exact: true }).waitFor({ state: "detached" });
    await lane(page, "To Do").getByRole("article").filter({ hasText: "Reminder" })
      .getByRole("button", { name: "Implement all phases", exact: true }).waitFor();
  }, await peerEnvironment(t, repository), "003-spec-plan-reconciliation");
});

test("preserves section comments across document revisions and board restarts", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "2.todo", "001-receipts", "Receipts");
  await mkdir(join(change, "3.in-progress"));
  await writeFile(join(ticket, "SPEC.md"), "# Receipt behavior\n\n## Scenarios\n\nEmail a receipt.");
  await writeFile(join(ticket, "PLAN.md"), "# Receipt plan\n\n## Steps\n\nSend email.");
  const env = await peerEnvironment(t, repository);

  async function openTicket(page) {
    await link(page, "Tickets").click();
    await link(page, "001 Receipts").click();
    return page.getByRole("dialog", { name: "Receipts" });
  }

  await withBoard(repository, async (page, screenshot) => {
    const details = await openTicket(page);
    const addComment = async (label, section, text) => {
      await details.getByText(label, { exact: true }).click();
      const comments = details.getByRole("region", { name: label + " comments" });
      await comments.getByLabel("Section").selectOption({ label: section });
      await comments.getByLabel("Comment", { exact: true }).fill(text);
      await comments.getByRole("button", { name: "Add comment" }).click();
      await comments.getByText(text).waitFor();
      return comments;
    };
    await addComment("Specification", "Scenarios", "Clarify whether a resend is possible.");
    await details.getByText("Specification", { exact: true }).click();
    const planComments = await addComment("Plan", "Steps", "Include retry coverage.");
    await planComments.getByText(/Current revision/).waitFor();
    await screenshot("005-plan-comment");
    assert.equal(await readFile(join(ticket, "PLAN.md"), "utf8"), "# Receipt plan\n\n## Steps\n\nSend email.");
    await writeFile(join(ticket, "PLAN.md"), "# Receipt plan\n\n## Verification\n\nTest email retry.");
    await planComments.getByText(/Earlier revision/).waitFor();
    await screenshot("005-comment-earlier-revision");
    await rename(ticket, join(change, "3.in-progress", "001-receipts"));
    await details.getByText("In Progress", { exact: true }).waitFor();
    await page.reload();
    await details.getByText("Plan", { exact: true }).click();
    await planComments.getByText("Include retry coverage.").waitFor();
  }, env, "005-persistent-comments");

  await withBoard(repository, async page => {
    const details = await openTicket(page);
    await details.getByText("Specification", { exact: true }).click();
    await details.getByText("Clarify whether a resend is possible.").waitFor();
    await details.getByText("Plan", { exact: true }).click();
    await details.getByText("Include retry coverage.").waitFor();
    await details.getByText(/Earlier revision/).waitFor();
  }, env);
});

test("downloads an offline explanation with diagrams, source excerpts, and revision status", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "2.todo", "001-receipts", "Receipts");
  const plan = join(ticket, "PLAN.md");
  await writeFile(plan, "# Implementation Plan\n\nQueue receipt delivery.");
  await writeFile(join(ticket, "PLAN-BRIEF.md"), "# Plan Brief\n\nAdd the receipt queue.");
  await writeFile(join(repository, "checkout.js"), "export function deliverReceipt(order) {\n  return sendEmail(order);\n}\n");

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    await link(page, "001 Receipts").click();
    await page.getByRole("button", { name: "Explain plan", exact: true }).click();
    await page.getByText("Plan explanation ready", { exact: true }).waitFor();
    await screenshot("006-explanation-ready");
    const board = page.url();
    const downloading = page.waitForEvent("download");
    await link(page, "Download HTML").click();
    const download = await downloading;
    const path = join(repository, "plan-explanation.html");
    await download.saveAs(path);

    await page.context().setOffline(true);
    await page.goto(pathToFileURL(path).href);
    await page.getByRole("heading", { name: "Receipts", exact: true }).waitFor();
    await page.getByRole("img", { name: "Receipt delivery current" }).waitFor();
    await page.getByRole("img", { name: "Receipt delivery proposed" }).waitFor();
    await page.getByText("return sendEmail(order);", { exact: false }).waitFor();
    await page.getByText("return queue.enqueue(order);", { exact: false }).waitFor();
    await page.getByText("Review queue ordering and duplicate receipt behavior.").waitFor();
    assert.equal(await page.locator("script").count(), 0);
    assert.match(await page.title(), /Plan explanation/);
    await screenshot("006-explanation-offline");
    await page.getByRole("heading", { name: "What to inspect during review" }).scrollIntoViewIfNeeded();
    await screenshot("006-explanation-code");
    await page.context().setOffline(false);
    await page.goto(board);
    await link(page, "Open explanation").waitFor();
    await writeFile(plan, "# Implementation Plan\n\nChange queue ordering.");
    await page.getByText("Explanation is outdated", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Regenerate explanation" }).waitFor();
    await screenshot("006-explanation-outdated");
  }, await peerEnvironment(t, repository), "006-explain-plan");
});

test("resumes reviewed preparation and requires a second card approval to publish", async t => {
  const repository = await fixture(t);
  const change = await plannedCheckout(repository, ["004-resume"]);
  await writeFile(join(change, "2.todo", "004-resume", "TICKET.md"), workflowDocument("# 004 — Receipt checks"));
  const unconfirmed = await createTicket(change, "2.todo", "001-unconfirmed", "Unconfirmed behaviors");
  await writeFile(join(unconfirmed, "TICKET.md"), workflowDocument("# 001 — Unconfirmed behaviors"));
  await writeFile(join(unconfirmed, "PLAN.md"), workflowDocument("# Implementation Plan\n\nSend receipts."));
  await writeFile(join(unconfirmed, "PLAN-BRIEF.md"), workflowDocument("# Plan Brief\n\nSend receipts."));
  commitWorkflowFixture(repository);
  const env = await peerEnvironment(t, repository);
  const commands = async () => (await readFile(env.WF_TEST_CALLS, "utf8")).split("\n").filter(Boolean)
    .map(line => JSON.parse(line)).filter(record => record.event === "execute").map(record => record.action.command);

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    const card = (stage, title) => lane(page, stage).getByRole("article").filter({ hasText: title });
    await card("To Do", "Unconfirmed behaviors").getByRole("button", { name: "Generate spec" }).waitFor();
    await card("To Do", "Receipt checks").getByRole("button", { name: "Implement all phases" }).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Implementation was interrupted.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await card("In Progress", "Receipt checks").getByRole("button", { name: "Resume implementation" }).waitFor();
    await screenshot("008-resume-implementation");
    await card("In Progress", "Receipt checks").getByRole("button", { name: "Resume implementation" }).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Ready for PR", { exact: true }).waitFor();
    assert.deepEqual(await commands(), ["prepare-pr", "prepare-pr"]);
    await card("In Progress", "Receipt checks").getByRole("button", { name: "Create PR" }).waitFor();
    await screenshot("008-ready-for-pr");
    await page.getByRole("button", { name: "Collapse chat" }).click();

    await card("In Progress", "Receipt checks").getByRole("button", { name: "Create PR" }).click();
    await page.getByText("Target branch main", { exact: true }).waitFor();
    await page.getByText(/^Reviewed commit [a-f0-9]{40}$/).waitFor();
    await page.getByText(/^Commit range [a-f0-9]{40}\.\.[a-f0-9]{40}$/).waitFor();
    await screenshot("009-publication-preview");
    await page.getByRole("button", { name: "Decline" }).click();
    await page.getByRole("button", { name: "Approve and create PR" }).waitFor({ state: "detached" });
    assert.deepEqual(await commands(), ["prepare-pr", "prepare-pr"]);
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await card("In Progress", "Receipt checks").getByRole("button", { name: "Create PR" }).click();
    await page.getByRole("button", { name: "Approve and create PR" }).click();
    await page.getByText("Publication was interrupted after the PR was recorded.", { exact: true }).waitFor();
    await screenshot("009-publication-retry");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await card("In Progress", "Receipt checks").getByRole("button", { name: "Create PR" }).click();
    await page.getByRole("button", { name: "Approve and create PR" }).click();
    await page.getByText("PR published", { exact: true }).waitFor();
    await card("Done", "Receipt checks").waitFor();
    assert.deepEqual(await commands(), ["prepare-pr", "prepare-pr", "publish-pr", "publish-pr"]);
    const calls = (await readFile(env.WF_TEST_CALLS, "utf8")).split("\n").filter(Boolean).map(line => JSON.parse(line));
    assert.equal(calls.filter(call => call.event === "fixture-pr-created").length, 1);
    assert.match(await readFile(join(change, "4.done", "004-resume", "TO-PR.md"), "utf8"), /target_branch: main/);
    await screenshot("009-published-ticket");
  }, env, "008-009-prepare-and-publish");
});

test("completes verified local work and reopens a ticket with a recorded reason", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "3.in-progress", "001-receipts", "Receipts");
  const blocked = await createTicket(change, "3.in-progress", "002-local-unverified", "Unverified work");
  for (const item of [ticket, blocked]) {
    await writePlannedDocuments(item);
    await writeFile(join(item, "PROGRESS.md"), "# Progress\n\nVerification status is recorded.");
  }
  const env = await peerEnvironment(t, repository);

  await withBoard(repository, async (page, screenshot) => {
    await link(page, "Tickets").click();
    const card = (stage, title) => lane(page, stage).getByRole("article").filter({ hasText: title });
    async function complete(title) {
      const item = card("In Progress", title);
      await item.getByLabel("More ticket actions").click();
      await item.getByRole("button", { name: "Mark Done without PR" }).click();
      await page.getByRole("button", { name: "Authorize and run" }).click();
    }
    await complete("Unverified work");
    await page.getByText("Completion requires successful verification evidence.", { exact: true }).waitFor();
    await card("In Progress", "Unverified work").waitFor();
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await complete("Receipts");
    await page.getByText("Ticket marked Done", { exact: true }).waitFor();
    const done = card("Done", "Receipts");
    await done.waitFor();
    assert.match(await readFile(join(change, "STATUS.md"), "utf8"), /001-receipts — Done/);
    await screenshot("010-local-completed");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await done.getByRole("button", { name: "Reopen", exact: true }).click();
    assert.equal(await done.getByRole("button", { name: "Reopen ticket" }).isEnabled(), false);
    await done.getByRole("button", { name: "Cancel" }).click();
    await done.getByRole("button", { name: "Reopen", exact: true }).click();
    await done.getByLabel("Reason for reopening").fill("Handle a receipt retry after a mailbox outage.");
    await screenshot("010-reopen-reason");
    await done.getByRole("button", { name: "Reopen ticket" }).click();
    await page.getByRole("button", { name: "Authorize and run" }).click();
    await page.getByText("Ticket reopened", { exact: true }).waitFor();
    await card("In Progress", "Receipts").waitFor();
    const progress = await readFile(join(change, "3.in-progress", "001-receipts", "PROGRESS.md"), "utf8");
    assert.match(progress, /Completed - 2026-11-26[\s\S]+Reopened - 2026-11-26[\s\S]+Handle a receipt retry after a mailbox outage\./);
    assert.match(await readFile(join(change, "STATUS.md"), "utf8"), /001-receipts — In Progress/);
    assert.doesNotMatch(await readFile(env.WF_TEST_CALLS, "utf8"), /"command":"publish-pr"/);
    await screenshot("010-ticket-reopened");
    await page.getByRole("button", { name: "Collapse chat" }).click();
    await card("In Progress", "Receipts").getByRole("link", { name: "Parent change SHOP-8" }).click();
    await card("In Progress", "Receipts").waitFor();
  }, env, "010-local-completion-and-reopen");
});

test("launches from the invoking repository and shows an empty board", async t => {
  const repository = await fixture(t);
  await mkdir(join(repository, ".workflow"));

  await withBoard(repository, async page => {
    const projectPath = await realpath(repository);
    const header = page.getByRole("banner");
    await header.getByText(basename(projectPath), { exact: true }).waitFor();
    await header.getByText(projectPath, { exact: true }).waitFor();
    await page.getByRole("status").getByText("Live updates").waitFor();
    await page.getByText("0 active changes", { exact: true }).waitFor();
    assert.equal(await link(page, "Changes").getAttribute("aria-current"), "page");
    assert.equal(await page.getByText("No changes", { exact: true }).count(), 4);

    await link(page, "Tickets").click();
    await page.getByText("0 tickets", { exact: true }).waitFor();
    assert.equal(await page.getByText("No tickets", { exact: true }).count(), 4);

    await link(page, "Archive").click();
    await page.getByText("No archived changes", { exact: true }).waitFor();
    const response = await page.request.post(new URL("/api/board", page.url()).href);
    assert.equal(response.status(), 405);
  });
});

test("shows changes and tickets by stage and opens a change-scoped board", async t => {
  const repository = await fixture(t);
  const entries = [
    ["Draft", "1.draft", "SHOP-7-pricing", "Pricing", "Price table"],
    ["To Do", "2.todo", "SHOP-8-checkout", "Checkout", "Receipts"],
    ["In Progress", "3.in-progress", "SHOP-9-catalog", "Catalog", "Products"],
    ["Done", "4.done", "SHOP-10-payments", "Payments", "Refunds"],
  ];
  for (const [, folder, id, title, ticketTitle] of entries) {
    const change = await createChange(repository, id, title);
    await createTicket(change, folder, "001-ticket", ticketTitle);
  }
  await createChange(repository, "SHOP-11-shipping", "Shipping");

  await withBoard(repository, async page => {
    for (const [stage, , , title] of entries) {
      await lane(page, stage).getByRole("link").filter({ hasText: title }).waitFor();
    }
    const checkout = lane(page, "To Do").getByRole("link").filter({ hasText: "Checkout" });
    await checkout.getByText("SHOP-8", { exact: true }).waitFor();
    await checkout.getByText("Deliver checkout.", { exact: true }).waitFor();
    await checkout.getByText("0 of 1 done", { exact: true }).waitFor();

    await link(page, "Tickets").click();
    await page.reload();
    assert.equal(await link(page, "Tickets").getAttribute("aria-current"), "page");
    for (const [stage, , , , title] of entries) {
      await link(lane(page, stage), "001 " + title).waitFor();
    }

    await link(page, "Parent change SHOP-8").click();
    await page.getByRole("heading", { name: "Checkout", exact: true }).waitFor();
    await page.reload();
    await link(lane(page, "To Do"), "001 Receipts").waitFor();
    assert.equal(await link(page, "001 Products").count(), 0);

    await page.getByRole("link", { name: "Back to changes" }).click();
    await lane(page, "Draft").getByRole("link").filter({ hasText: "Shipping" }).click();
    await page.getByText("No tickets yet.", { exact: true }).waitFor();
  });
});

test("opens a ticket, expands its documents, and supports reload and back navigation", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "2.todo", "001-receipts", "Receipts", [
    "## Summary",
    "**Goal:** Confirm the order.",
    "**Scope:** Orders",
    "**Acceptance Criteria:**",
    "- [ ] Receipt delivered",
  ].join("\n"));
  const documents = [
    ["SPEC.md", "Specification", "The buyer receives a receipt."],
    ["PLAN.md", "Plan", "Deliver by email."],
    ["PROGRESS.md", "Progress", "Email delivery verified."],
    ["REVIEWS.md", "Reviews", "Receipt format reviewed."],
  ];
  await Promise.all(documents.map(([file, , body]) => writeFile(join(ticket, file), body)));

  await withBoard(repository, async page => {
    await link(page, "Tickets").click();
    const boardUrl = page.url();
    await link(page, "001 Receipts").click();
    const dialog = page.getByRole("dialog", { name: "Receipts" });
    await dialog.getByText("Confirm the order.", { exact: true }).waitFor();
    await dialog.getByText("Orders", { exact: true }).waitFor();
    await dialog.getByText("Receipt delivered", { exact: true }).waitFor();
    await dialog.getByText("Full ticket", { exact: true }).waitFor();
    assert.equal(await dialog.getByText("Plan brief", { exact: true }).count(), 0);
    for (const [, label, body] of documents) {
      const content = dialog.getByText(body, { exact: true });
      await content.waitFor({ state: "hidden" });
      await dialog.getByText(label, { exact: true }).click();
      await content.waitFor();
    }

    await page.reload();
    await dialog.waitFor();
    await page.goBack();
    await dialog.waitFor({ state: "detached" });
    await page.waitForURL(boardUrl);
    await page.goForward();
    await dialog.waitFor();
    await closeDetails(page);
    await page.waitForURL(boardUrl);
    await dialog.waitFor({ state: "detached" });
  });
});

test("keeps the ticket panel and expanded plan open during a live move", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  const ticket = await createTicket(change, "2.todo", "001-receipts", "Receipts");
  await writeFile(join(ticket, "PLAN.md"), "Deliver by email.");
  await mkdir(join(change, "3.in-progress"));

  await withBoard(repository, async page => {
    await lane(page, "To Do").getByRole("link").filter({ hasText: "Checkout" }).click();
    await link(lane(page, "To Do"), "001 Receipts").click();
    const dialog = page.getByRole("dialog", { name: "Receipts" });
    await dialog.getByText("Plan", { exact: true }).click();
    const plan = dialog.getByText("Deliver by email.", { exact: true });
    await plan.waitFor();
    const ticketUrl = page.url();

    await rename(ticket, join(change, "3.in-progress", basename(ticket)));
    await dialog.getByText("In Progress", { exact: true }).waitFor();
    await plan.waitFor();
    assert.equal(page.url(), ticketUrl);
    await closeDetails(page);
    await link(lane(page, "In Progress"), "001 Receipts").waitFor();
    assert.equal(await link(lane(page, "To Do"), "001 Receipts").count(), 0);
  });
});

test("keeps Change details open and moves the change to Done when its last ticket finishes", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout", "Send **receipts**.");
  await createTicket(change, "4.done", "001-orders", "Orders");
  const unfinished = await createTicket(change, "3.in-progress", "002-receipts", "Receipts");

  await withBoard(repository, async page => {
    const checkout = lane(page, "In Progress").getByRole("link").filter({ hasText: "Checkout" });
    await checkout.getByText("1 of 2 done", { exact: true }).waitFor();
    await checkout.click();
    await link(page, "Change details").click();
    const dialog = page.getByRole("dialog", { name: "Checkout" });
    await dialog.getByText("In Progress", { exact: true }).waitFor();
    await dialog.getByText("Send receipts.", { exact: true }).waitFor();
    const detailsUrl = page.url();

    await rename(unfinished, join(change, "4.done", basename(unfinished)));
    await dialog.getByText("Done", { exact: true }).waitFor();
    await dialog.getByText("Send receipts.", { exact: true }).waitFor();
    assert.equal(page.url(), detailsUrl);
    await closeDetails(page);
    await link(lane(page, "Done"), "002 Receipts").waitFor();
    await page.getByRole("link", { name: "Back to changes" }).click();
    await lane(page, "Done").getByRole("link").filter({ hasText: "Checkout" })
      .getByText("2 of 2 done", { exact: true }).waitFor();
    assert.equal(await checkout.count(), 0);
  });
});

test("removes an archived change from the active boards and opens its saved summary", async t => {
  const repository = await fixture(t);
  const change = await createChange(repository, "SHOP-8-checkout", "Checkout");
  await createTicket(change, "4.done", "001-receipts", "Receipts");
  await createArchive(repository, "SHOP-6-orders", "2026-08-09", "Orders", "Orders shipped.");

  await withBoard(repository, async page => {
    const checkout = lane(page, "Done").getByRole("link").filter({ hasText: "Checkout" });
    await checkout.waitFor();
    await createArchive(repository, "SHOP-8-checkout", "2026-08-12", "Checkout", "Receipts delivered.");
    await rename(change, join(repository, "archived-working-files"));
    await checkout.waitFor({ state: "detached" });

    await link(page, "Tickets").click();
    await page.getByText("0 tickets", { exact: true }).waitFor();
    await link(page, "Archive").click();
    const archive = page.getByRole("region", { name: "Archived changes" });
    const records = archive.getByRole("link");
    await records.filter({ hasText: "Checkout" }).waitFor();
    assert.deepEqual(await records.getByRole("heading").allTextContents(), ["Checkout", "Orders"]);
    const newest = records.first();
    await newest.getByText("SHOP-8", { exact: true }).waitFor();
    await newest.getByText("2026-08-12", { exact: true }).waitFor();

    await newest.click();
    await page.reload();
    const dialog = page.getByRole("dialog", { name: "Checkout" });
    await dialog.getByText("Receipts delivered.", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await newest.waitFor();
  });
});

test("recovers after an unreadable workflow file is repaired", async t => {
  const repository = await fixture(t);
  const change = join(repository, ".workflow", "changes", "SHOP-8-checkout");
  await mkdir(change, { recursive: true });

  await withBoard(repository, async page => {
    const alert = page.getByRole("alert");
    await alert.getByText(/Expected a Markdown file at .*CONTEXT\.md/).waitFor();
    await page.getByRole("status").getByText("Read error").waitFor();

    await writeFile(join(change, "CONTEXT.md"), "# Checkout\n\n## Goal\n\nSend receipts.");
    await alert.waitFor({ state: "detached" });
    await page.getByRole("status").getByText("Live updates").waitFor();
    await lane(page, "Draft").getByRole("link").filter({ hasText: "Checkout" }).waitFor();
  });
});

test("uses the bottom composer from ticket details, mentions repository files, and reopens independent chats", async t => {
  const repo = await fixture(t);
  await plannedCheckout(repo, ["001-receipts"]);
  commitWorkflowFixture(repo);
  const env = await peerEnvironment(t, repo);
  await writeFile(join(repo, "orders.js"), "export const orders = [];");
  await withBoard(repo, async (page, screenshot) => {
    await link(page, "Tickets").click();
    await link(page, "001 Receipts").click();
    const dock = page.getByRole("region", { name: "Codex chat" });
    const input = dock.getByRole("textbox", { name: "Message Codex" });
    await input.fill("@");
    const first = dock.getByRole("option").first();
    await first.getByText("Current selection").waitFor();
    assert.match(await first.textContent(), /001-receipts\/TICKET\.md/);
    await input.press("Tab");
    await dock.getByRole("button", { name: /Remove .*TICKET\.md/ }).waitFor();
    await input.fill("Explain @orders");
    await dock.getByRole("option", { name: /orders\.js/ }).click();
    await dock.getByRole("button", { name: "Send message" }).click();
    await dock.getByText("The plan explains the ticket approach.").waitFor();
    await dock.getByText("Decision summary", { exact: true }).click();
    await dock.getByText("Checked the requested ticket.", { exact: true }).waitFor();
    const original = await dock.getByRole("combobox", { name: "Saved chats" }).inputValue();
    await closeDetails(page);
    await dock.getByText("The plan explains the ticket approach.").waitFor();
    await dock.getByRole("button", { name: "New chat", exact: true }).click();
    await dock.getByText("The plan explains the ticket approach.").waitFor({ state: "detached" });
    await dock.getByRole("combobox", { name: "Saved chats" }).selectOption(original);
    await dock.getByText("The plan explains the ticket approach.").waitFor();
    await input.fill("Status for SHOP-8 001");
    await dock.getByRole("button", { name: "Send message" }).click();
    await dock.getByRole("button", { name: "Authorize and run" }).waitFor();
    const singleCallGroups = dock.getByRole("group", { name: "tool calls (1)", exact: true });
    const statusGroup = singleCallGroups.filter({ hasText: "wf_status · completed" });
    const expandStatus = statusGroup.getByRole("button", { name: "Expand tool calls", expanded: false });
    const collapseStatus = statusGroup.getByRole("button", { name: "Collapse tool calls", expanded: true });
    const statusCall = statusGroup.getByText("wf_status · completed", { exact: true });
    await expandStatus.waitFor();
    assert.equal(await statusCall.isVisible(), false);
    await expandStatus.press("Enter");
    await statusCall.click();
    const argumentsAndResult = statusGroup.locator("pre");
    assert.match(await argumentsAndResult.innerText(), /"ticket":\s*"001"/);
    await collapseStatus.click();
    await argumentsAndResult.waitFor({ state: "hidden" });
    await expandStatus.click();
    await argumentsAndResult.waitFor();
    await dock.getByRole("button", { name: "Decline", exact: true }).click();
    await dock.getByText("Declined", { exact: true }).waitFor();
    await input.fill("Propose the PR");
    await dock.getByRole("button", { name: "Send message" }).click();
    const prGroup = singleCallGroups.filter({ hasText: "wf_prepare_pr · completed" });
    const expandPr = prGroup.getByRole("button", { name: "Expand tool calls", expanded: false });
    await expandPr.waitFor();
    await argumentsAndResult.waitFor();
    await expandPr.click();
    await collapseStatus.click();
    await prGroup.getByText("wf_prepare_pr · completed", { exact: true }).waitFor();
    await argumentsAndResult.waitFor({ state: "hidden" });

    await page.reload();
    await dock.getByRole("button", { name: "Show or hide saved chats" }).click();
    await expandStatus.waitFor();
    await expandPr.waitFor();
    await dock.getByRole("button", { name: "Authorize and run" }).click();
    await dock.getByText("Ready for PR", { exact: true }).waitFor();
    await dock.getByText("Target branch main", { exact: true }).waitFor();
    assert.equal(await dock.getByText("PR published", { exact: true }).count(), 0);
    await screenshot("009-chat-publication-preview");
    await dock.getByRole("button", { name: "Approve and create PR" }).click();
    await dock.getByText("PR published", { exact: true }).waitFor();
    assert.equal(await dock.getByRole("link", { name: "https://example.test/pull/17" }).getAttribute("href"), "https://example.test/pull/17");
    await dock.getByText("Turn diff", { exact: true }).click();
    await dock.getByText("+export const calendar = true;", { exact: true }).waitFor();
    const workflowGroup = dock.getByRole("group", { name: "tool calls (2)", exact: true }).filter({ hasText: "Running wf prepare-pr " });
    await workflowGroup.getByText("tool calls (2)", { exact: true }).waitFor();
    await workflowGroup.getByRole("button", { name: "Expand tool calls" }).click();
    await workflowGroup.getByText("Command · completed", { exact: true }).click();
    await workflowGroup.getByText(/Checks passed/).waitFor();
    assert.equal(await workflowGroup.locator("details[open]").count(), 1);
    assert.equal(await workflowGroup.locator("details:not([open])").count(), 1);
  }, env, "009-chat-approval");
  await withBoard(repo, async page => {
    await page.getByRole("button", { name: "Show or hide saved chats" }).click();
    await page.getByText("Declined", { exact: true }).waitFor();
    assert.equal(await page.getByRole("combobox", { name: "Saved chats" }).locator("option").count(), 2);
  }, env);
});

test("configures chat on first open and keeps a draft with its provider when another window changes Settings", async t => {
  const repo = await fixture(t);
  const env = { XDG_STATE_HOME: await fixture(t) };
  await createChange(repo, "SHOP-8-checkout", "Checkout");
  await writeFile(join(repo, "sample.bin"), Buffer.from([0, 1]));
  await withBoard(repo, async page => {
    await page.setViewportSize({ width: 390, height: 844 });
    const setup = page.getByRole("region", { name: "Project chat setup" });
    await setup.waitFor();
    assert.equal(await setup.getByRole("radio", { checked: true }).count(), 0);
    assert.equal(await setup.getByRole("button", { name: "Save provider" }).isDisabled(), true);
    await setup.getByRole("button", { name: "Set up later" }).click();
    await link(page, "Tickets").click();
    await page.getByRole("button", { name: "Open Settings" }).waitFor();
    await page.reload();
    await setup.getByRole("radio", { name: "GitHub Copilot" }).check();
    await setup.getByRole("button", { name: "Save provider" }).click();

    const copilot = page.getByRole("region", { name: "GitHub Copilot chat" });
    const draft = copilot.getByRole("textbox", { name: "Message GitHub Copilot" });
    await draft.fill("Explain @sample");
    await copilot.getByRole("option", { name: /sample\.bin/ }).click();
    await copilot.getByRole("button", { name: "Send message" }).click();
    await copilot.getByRole("alert").getByText(/sample\.bin/).waitFor();
    assert.equal((await draft.inputValue()).trim(), "Explain");
    const original = await copilot.getByRole("combobox", { name: "Saved chats" }).inputValue();

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Project settings" });
    await dialog.getByRole("radio", { name: "Codex" }).check();
    const second = await browser.newPage();
    try {
      await second.goto(page.url());
      await second.getByRole("button", { name: "Settings", exact: true }).click();
      const settings = second.getByRole("dialog", { name: "Project settings" });
      await settings.getByRole("radio", { name: "Claude Code" }).check();
      await settings.getByRole("button", { name: "Save provider" }).click();
      await settings.waitFor({ state: "detached" });
      await dialog.getByText(/Another window changed/).waitFor();
      assert.equal(await dialog.getByRole("button", { name: "Save provider" }).isDisabled(), true);
      await dialog.getByRole("button", { name: "Cancel" }).click();
    } finally { await second.close(); }

    await copilot.getByText(/The project now uses Claude Code/).waitFor();
    assert.equal(await draft.isEditable(), false);
    assert.equal((await draft.inputValue()).trim(), "Explain");
    await copilot.getByRole("button", { name: "Remove sample.bin" }).waitFor();
    await copilot.getByRole("button", { name: "Start a Claude Code chat" }).click();
    const claude = page.getByRole("region", { name: "Claude Code chat" });
    const saved = claude.getByRole("combobox", { name: "Saved chats" });
    await saved.waitFor();
    assert.notEqual(await saved.inputValue(), original);
    assert.equal(await claude.getByRole("textbox").inputValue(), "");
    await saved.selectOption(original);
    await copilot.getByText(/The project now uses Claude Code/).waitFor();
  }, env);
  await withBoard(repo, async page => {
    await page.getByRole("textbox", { name: "Message Claude Code" }).waitFor();
    assert.equal(await page.getByRole("region", { name: "Project chat setup" }).count(), 0);
  }, env);
});

test("opens a chat with the new project provider and can still stop the previous provider's run", async t => {
  const repo = await fixture(t);
  await createChange(repo, "SHOP-8-checkout", "Checkout");
  const env = { ...await peerEnvironment(t), XDG_STATE_HOME: await fixture(t) };
  await withBoard(repo, async page => {
    const setup = page.getByRole("region", { name: "Project chat setup" });
    await setup.getByRole("radio", { name: "Codex" }).check();
    await setup.getByRole("button", { name: "Save provider" }).click();
    const codex = page.getByRole("region", { name: "Codex chat" });
    await codex.getByRole("textbox").fill("Wait for stop");
    await codex.getByRole("button", { name: "Send message" }).click();
    await codex.getByText("Waiting for interruption.", { exact: true }).waitFor();
    const original = await codex.getByRole("combobox", { name: "Saved chats" }).inputValue();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Project settings" });
    await settings.getByRole("radio", { name: "GitHub Copilot" }).check();
    await settings.getByRole("button", { name: "Save provider" }).click();
    await codex.getByText(/The project now uses GitHub Copilot/).waitFor();
    await codex.getByRole("button", { name: "New chat", exact: true }).click();
    const copilot = page.getByRole("region", { name: "GitHub Copilot chat" });
    await copilot.getByRole("combobox", { name: "Saved chats" }).selectOption(original);
    await codex.getByRole("button", { name: "Stop", exact: true }).click();
    await codex.getByText("Chat stopped", { exact: true }).waitFor();
    assert.equal(await codex.getByRole("button", { name: "Send message" }).isDisabled(), true);
  }, env);
});
