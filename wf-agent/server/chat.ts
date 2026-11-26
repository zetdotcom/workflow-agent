import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import { prepareAction, RepositoryFiles, repositoryGit, ticketJournal } from "./chat-files.js";
import { cardActions, ChatError, displayText, message, object, type CardAction, type ChatEntry, type HostPrompt, type WorkflowAction } from "./chat-model.js";
import { ChatStore } from "./chat-store.js";
import { runCodex } from "./codex.js";
import { commentSections, contextPath } from "./model.js";
import { readBoard } from "./repository.js";
import { specification, specReply } from "./specification.js";
import { explanationInput, explanationReply, explanationRevision, explanationVersion, readExplanation, renderExplanation } from "./explanation.js";
import { journalMatches, reviewedCheckpoint } from "./pr-journal.js";

function field(value: unknown, name: string, max = 1024) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new ChatError(400, "Invalid " + name + ".");
  return value.trim();
}

const label = (action: WorkflowAction) => ["wf", action.command, action.change, action.ticket].filter(Boolean).join(" ");

const actionInstructions: Record<Exclude<WorkflowAction["command"], "explain-plan">, string> = {
  status: "Follow the status reference, including active STATUS.md reconciliation when needed.",
  plan: "Run wf plan for the selected ticket. Create or update PLAN.md and PLAN-BRIEF.md together. When specDigest is provided, record it unquoted as spec_digest in PLAN.md frontmatter and map all behavior scenarios and protected behaviors to verification. Move a successfully planned Draft ticket to To Do and update STATUS.md. A To Do ticket stays in To Do.",
  specify: "The user confirmed the full approvedSpec displayed in the board. Run wf specify for the selected ticket using this confirmation. Save the exact approved Markdown body with workflow date metadata. Preserve the ticket stage and run the workflow validator.",
  "plan-review": "Run wf plan-review for the selected ticket. Record the verdict. If the workflow calls for revisions, update both plan files and report the edits.",
  complete: "Run wf complete locally. Enforce the normal readiness and verification requirements and report any blocker. Record local completion in the progress log, journal if present, and STATUS.md, then move the ticket to Done. This action authorizes local completion only.",
  reopen: "Use the explicit reopening path in wf complete for the selected Done ticket. Append a dated reopening entry with the exact supplied reason. Update the delivery journal if present and STATUS.md, then move the ticket to In Progress.",
  "prepare-pr": "Load the wf to-pr reference and execute preparation only. Implement, verify, and independently review the approved spec and plan. Store state ready-for-pr and the exact reviewed_head in TO-PR.md after verification. Keep the ticket in In Progress. This action does not authorize a push, remote publication, or pull request creation.",
  "publish-pr": "Load the wf to-pr reference and execute publication only. The user separately approved the reviewed commit, source branch, target branch, commit range, and remote. Revalidate these against Git and the journal including the remote target's current identity. Reuse a recorded PR on retry. Preserve reviewed_head and record publication_remote, target_branch and target_head in TO-PR.md before recording delivery. Stop if any approved input differs. Do not rerun implementation or review."
};

function actionInput(action: WorkflowAction) {
  if (action.command === "explain-plan") throw new ChatError(400, "Explain plan is a read-only action.");
  return [
    "Run the installed wf skill for this authorized invocation.",
    JSON.stringify({ command: action.command, change: action.change, ticket: action.ticket, stage: action.stage, branch: action.branch,
      remote: action.remote, reason: action.reason, approvedHead: action.head, specIdentity: action.specIdentity, specDigest: action.specDigest, planIdentity: action.planIdentity,
      targetBranch: action.targetBranch, targetHead: action.targetHead, commitRange: action.commitRange,
      approvedSpec: action.command === "specify" ? action.spec : undefined }),
    actionInstructions[action.command]
  ].join("\n");
}

function specInput(draft: WorkflowAction, feedback?: string, files: string[] = []) {
  return [
    "Use find_files and read_file to inspect the ticket, its change context, and relevant implementation. Draft the full SPEC.md Markdown body without frontmatter. Use level-two User Story headings, level-three Scenario headings with Given/When/Then steps, and any applicable Protected Behaviors and Out of Scope sections. Keep observable behavior within the ticket's scope. Use no secrets. Return the Markdown in the markdown JSON field.",
    JSON.stringify({ ticketPath: draft.directory + "/TICKET.md", currentDraft: draft.spec, feedback, files })
  ].join("\n");
}

async function verifyAction(files: RepositoryFiles, action: WorkflowAction) {
  if (action.command !== "status" && !Object.hasOwn(cardActions, action.command)) {
    throw new ChatError(409, "This workflow approval expired. Request a new action from the ticket.");
  }
  const current = await prepareAction(files, action.command, action.change, action.ticket ?? "", action.reason, action.remote, action.targetBranch)
    .catch(cause => { throw new ChatError(409, "The workflow inputs changed. " + message(cause)); });
  if (current.fingerprint !== action.fingerprint) throw new ChatError(409, "The workflow inputs changed. Ask Codex to prepare a fresh proposal.");
}

async function completedPlan(files: RepositoryFiles, action: WorkflowAction) {
  const board = await readBoard(files.root);
  const ticket = board.changes.find(item => item.id === action.change)?.tickets.find(item => item.id === action.ticket);
  const plan = ticket?.documents.find(doc => doc.label === "Plan")?.markdown;
  if (ticket?.stage !== "To Do" || !plan || !ticket.documents.some(doc => doc.label === "Plan brief" && doc.markdown) || ticket.planNeedsUpdate) {
    throw new Error("The planning workflow did not produce a current plan and brief in To Do. Inspect the run activity for the blocker.");
  }
}

async function deliveryReceipt(files: RepositoryFiles, action: WorkflowAction) {
  const { changes } = await readBoard(files.root);
  const change = changes.find(item => item.id === action.change);
  const ticket = change?.tickets.find(item => item.id === action.ticket);
  if (change && ticket?.stage === "Done" && ticket.documents.some(doc => doc.label === "PR delivery")) {
    const path = contextPath(change, ticket);
    const metadata = await ticketJournal(files, path.slice(0, path.lastIndexOf("/")));
    const link = metadata.pr_url;
    const url = typeof link === "string" && /^https?:\/\//i.test(link) && displayText(link) === link && URL.canParse(link) ? new URL(link) : undefined;
    const sameWork = journalMatches(metadata, action) && metadata.reviewed_head === action.head &&
      metadata.target_branch === action.targetBranch && metadata.target_head === action.targetHead && metadata.publication_remote === action.remote;
    const delivered = metadata.state === "delivered-to-review" && reviewedCheckpoint(metadata) &&
      metadata.push_result === "success" && metadata.completion_recorded === "yes";
    if (sameWork && delivered && url && !url.username && !url.password) return url.href;
  }
  throw new Error("PR delivery is unconfirmed. Inspect the run activity and the ticket delivery journal before resuming.");
}

async function preparationReceipt(files: RepositoryFiles, action: WorkflowAction) {
  const { changes } = await readBoard(files.root);
  const change = changes.find(item => item.id === action.change);
  const ticket = change?.tickets.find(item => item.id === action.ticket);
  if (change && ticket?.stage === "In Progress" && ticket.runState === "ready-for-pr") {
    const path = contextPath(change, ticket);
    const directory = path.slice(0, path.lastIndexOf("/"));
    const [metadata, head, branch, identities] = await Promise.all([
      ticketJournal(files, directory), repositoryGit(files.root, ["rev-parse", "--verify", "HEAD"]),
      repositoryGit(files.root, ["branch", "--show-current"]),
      repositoryGit(files.root, ["hash-object", "--", directory + "/SPEC.md", directory + "/PLAN.md"])
    ]);
    if (reviewedCheckpoint(metadata) && journalMatches(metadata, action) && metadata.reviewed_head === head &&
      metadata.completion_recorded === "no" && metadata.push_result === "none" && branch === action.branch &&
      identities.split(/\s+/).join(" ") === action.specIdentity + " " + action.planIdentity) return head;
  }
  throw new Error("Preparation did not record verified work ready for a PR. See the run activity and delivery journal.");
}

export class BoardChats {
  readonly files: RepositoryFiles;
  readonly store: ChatStore;
  private runs = new Map<string, { stop: AbortController; done: Promise<void> }>();
  private replies = new Map<string, (result: { approve: boolean; answers: Record<string, string> }) => void>();
  private closing = false;
  constructor(repository: string, changed: (id: string) => void) {
    this.files = new RepositoryFiles(repository);
    this.store = new ChatStore(repository, changed);
  }

  async comments(body: Record<string, unknown>, save: boolean) {
    const changeId = field(body.change, "change");
    const ticketId = field(body.ticket, "ticket");
    const document = field(body.document, "document");
    const board = await readBoard(this.files.root);
    const ticket = board.changes.find(item => item.id === changeId)?.tickets.find(item => item.id === ticketId);
    const doc = ticket?.documents.find(item => item.label === document && item.revision);
    if (!doc?.revision) throw new ChatError(404, "The spec or plan is no longer available.");
    if (!save) return this.store.comments(changeId, ticketId, document);
    if (body.revision !== doc.revision) throw new ChatError(409, "The document changed. Review the new revision before commenting.");
    const section = commentSections(doc.markdown).find(item => item.line === body.section);
    if (!section) throw new ChatError(422, "Choose a section in the current document.");
    return this.store.addComment(changeId, ticketId, document, {
      section: section.line, heading: section.heading, revision: doc.revision, text: field(body.text, "comment", 4000)
    });
  }

  async explanation(query: URLSearchParams) {
    const changeId = field(query.get("change"), "change");
    const ticketId = field(query.get("ticket"), "ticket");
    const board = await readBoard(this.files.root);
    const change = board.changes.find(item => item.id === changeId);
    const ticket = change?.tickets.find(item => item.id === ticketId);
    if (!change || !ticket) throw new ChatError(404, "The ticket is no longer on the board.");
    const report = this.store.explanation(changeId, ticketId);
    if (!query.has("file")) {
      return { status: report ? (report.version === explanationVersion && report.revision === explanationRevision(ticket) ? "ready" : "outdated") : "unavailable" };
    }
    if (!report) throw new ChatError(404, "Generate an explanation first.");
    let diffUrl: string | undefined;
    if (ticket.documents.some(doc => doc.label === "PR delivery")) {
      const path = contextPath(change, ticket).replace(/TICKET\.md$/, "TO-PR.md");
      const journal = await readFile(await this.files.file(path), "utf8");
      const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(journal);
      const value = object(header && parse(header[1], { schema: "failsafe" })).pr_url;
      if (typeof value === "string" && value === displayText(value) && URL.canParse(value)) {
        const url = new URL(value);
        if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
          if (url.hostname === "github.com" && /\/pull\/\d+\/?$/.test(url.pathname)) url.pathname = url.pathname.replace(/\/$/, "") + "/files";
          diffUrl = url.href;
        }
      }
    }
    return renderExplanation(report, diffUrl);
  }

  async create(body: Record<string, unknown>) {
    if (body.action === undefined) return this.store.create();
    const request = object(body.action);
    if (typeof request.command !== "string" || !Object.hasOwn(cardActions, request.command)) throw new ChatError(400, "Unknown ticket action.");
    const command = request.command as CardAction;
    const change = field(request.change, "change");
    const ticket = field(request.ticket, "ticket");
    const reason = command === "reopen" ? field(request.reason, "reopening reason", 1000) : cardActions[command].reason;
    const proposal = await prepareAction(this.files, command, change, ticket, reason);
    if (proposal.change !== change || proposal.ticket !== ticket) throw new ChatError(409, "The selected ticket is no longer on the board.");
    const id = this.store.create();
    const run = this.store.edit(id, (state, emit) => {
      state.title = cardActions[command].title + " · " + ticket;
      if (command === "specify" || command === "explain-plan") return this.store.claim(state, false);
      state.proposal = proposal;
      emit({ id: proposal.id, kind: "decision", title: "Proposed " + label(proposal), text: proposal.reason });
    });
    if (run) this.launch(id, run, undefined, command === "explain-plan" ? explanationInput(proposal) : specInput(proposal), undefined, proposal);
    return id;
  }

  async send(id: string, body: Record<string, unknown>) {
    const text = field(body.text, "message", 24_000);
    const refs = body.files ?? [];
    if (!Array.isArray(refs) || refs.length > 32) throw new ChatError(400, "Choose up to 32 repository files.");
    const paths = [...new Set(refs.map(value => field(value, "file", 4096)))];
    await Promise.all(paths.map(path => this.files.file(path)));
    const selection = object(body.selection);
    const target = selection.change ? { change: field(selection.change, "change"), ticket: selection.ticket ? field(selection.ticket, "ticket") : undefined } : undefined;
    const start = this.store.edit(id, (state, emit) => {
      const run = this.store.claim(state, false);
      if (!state.thread && state.title === "New chat") state.title = displayText(text).slice(0, 80);
      const draft = state.proposal?.command === "specify" ? state.proposal : undefined;
      if (state.proposal && !draft) {
        emit({ id: randomUUID(), kind: "notice", title: "Previous proposal closed", text: label(state.proposal) });
        delete state.proposal;
      }
      emit({ id: run, kind: "user", title: "You", text: [text, ...paths.map(path => "@" + path)].join("\n") });
      return { run, thread: state.thread, lastOutcome: state.lastOutcome, draft };
    });
    const input = [text, target && "Current board selection: " + JSON.stringify(target),
      paths.length > 0 && "User-selected repository files: " + JSON.stringify(paths),
      start.lastOutcome && "Latest authorized workflow result: " + start.lastOutcome].filter(Boolean).join("\n\n");
    if (start.draft) this.launch(id, start.run, undefined, specInput(start.draft, text, paths), undefined, start.draft);
    else this.launch(id, start.run, start.thread, input);
  }

  async decide(id: string, body: Record<string, unknown>) {
    const proposed = this.store.view(id).proposal;
    if (!proposed || proposed.id !== body.id) throw new ChatError(409, "This proposal is no longer pending.");
    if (typeof body.approve !== "boolean") throw new ChatError(400, "Choose whether to authorize the action.");
    if (body.approve) await verifyAction(this.files, proposed);
    const run = this.store.edit(id, (state, emit) => {
      if (state.proposal?.id !== proposed.id) throw new ChatError(409, "This proposal was already handled.");
      if (state.run) throw new ChatError(409, "The current request is still running.");
      delete state.proposal;
      emit({ id: randomUUID(), kind: "decision", title: body.approve ? "Authorized" : "Declined", text: label(proposed) });
      return body.approve ? this.store.claim(state, true) : undefined;
    });
    if (run) this.launch(id, run, undefined, actionInput(proposed), proposed);
  }

  private launch(id: string, run: string, thread: string | undefined, input: string, action?: WorkflowAction, draft?: WorkflowAction) {
    const stop = new AbortController();
    const entry = (value: ChatEntry) => this.store.edit(id, (state, emit) => {
      if (state.run?.id === run) emit({ ...value, id: run + "/" + value.id });
    });
    const execute = async () => {
      let outcome: string | undefined;
      let failed = false;
      try {
        if (this.closing) throw new Error("Board is shutting down.");
        const invoke = (startingThread: string | undefined, input: string, action?: WorkflowAction, draft?: WorkflowAction) =>
          runCodex(this.files.root, startingThread, input, action, {
          beforeTurn: async () => {
            const target = action ?? draft;
            if (target) await verifyAction(this.files, target);
          },
          thread: threadId => {
            this.store.edit(id, (state, emit) => {
              if (!action && !draft) state.thread = threadId;
              else if (draft) emit({ id: run + "/" + threadId, kind: "tool", title: draft.command === "explain-plan" ? "Generating plan explanation" : "Drafting specification", text: "Codex workflow thread " + threadId });
              else if (action) emit({ id: run + "/" + threadId, kind: "tool", title: "Running " + label(action), text: "Codex workflow thread " + threadId });
            });
          },
          entry,
          projectTool: async (name, args) => {
            if (name === "find_files") {
              if (typeof args.query !== "string") throw new ChatError(400, "Provide a filename or path query.");
              return this.files.search(args.query);
            }
            if (name === "read_file") {
              const offset = args.offset ?? 0;
              if (typeof offset !== "number" || !Number.isSafeInteger(offset) || offset < 0) throw new ChatError(400, "Invalid file offset.");
              return this.files.read(field(args.path, "file", 4096), offset);
            }
            if (draft || !["wf_status", "wf_prepare_pr", "wf_publish_pr"].includes(name)) throw new Error("Unknown project tool " + name);
            const command = name === "wf_status" ? "status" : name === "wf_prepare_pr" ? "prepare-pr" : "publish-pr";
            const proposal = await prepareAction(this.files, command,
              field(args.change, "change"), args.ticket ? field(args.ticket, "ticket") : "", field(args.reason, "action explanation"),
              args.remote ? field(args.remote, "remote") : undefined, args.targetBranch ? field(args.targetBranch, "target branch") : undefined);
            if (command === "prepare-pr" && args.offerPublication === true) proposal.offerPublication = true;
            stop.signal.throwIfAborted();
            this.store.edit(id, (state, emit) => {
              if (state.run?.id !== run || state.proposal) throw new Error("Only one workflow action can be proposed at a time.");
              state.proposal = proposal;
              emit({ id: proposal.id, kind: "decision", title: "Proposed " + label(proposal), text: proposal.reason });
            });
            return { status: "awaiting_user_authorization", change: proposal.change, ticket: proposal.ticket, stage: proposal.stage };
          },
          prompt: (prompt: HostPrompt) => {
            stop.signal.throwIfAborted();
            const pending = Promise.withResolvers<{ approve: boolean; answers: Record<string, string> }>();
            this.replies.set(prompt.id, pending.resolve);
            const abort = () => pending.reject(new Error("Permission request interrupted."));
            stop.signal.addEventListener("abort", abort, { once: true });
            this.store.edit(id, state => {
              if (state.prompt) throw new Error("Another Codex permission request is pending.");
              state.prompt = { ...prompt, detail: displayText(prompt.detail) };
            });
            return pending.promise.finally(() => {
              stop.signal.removeEventListener("abort", abort);
              this.replies.delete(prompt.id);
            });
          }
          }, stop.signal, draft?.command === "explain-plan" ? explanationReply : draft ? specReply : undefined);
        const reply = await invoke(thread, input, action, draft);
        if (draft?.command === "explain-plan") {
          const board = await readBoard(this.files.root);
          const ticket = board.changes.find(item => item.id === draft.change)?.tickets.find(item => item.id === draft.ticket);
          if (!ticket) throw new Error("The ticket moved or is no longer available.");
          const report = await readExplanation(this.files, reply, ticket);
          await verifyAction(this.files, draft);
          stop.signal.throwIfAborted();
          this.store.saveExplanation(draft.change, ticket.id, report);
          entry({ id: "explanation", kind: "notice", title: "Plan explanation ready", text: "Open or download the HTML from ticket details." });
        } else if (draft) {
          const spec = specification(reply);
          await verifyAction(this.files, draft);
          stop.signal.throwIfAborted();
          this.store.edit(id, (state, emit) => {
            state.proposal = { ...draft, id: randomUUID(), spec };
            emit({ id: state.proposal.id, kind: "notice", title: "Specification draft ready", text: "Review the full draft. Send feedback to revise it or confirm it to save." });
          });
        }
        if (action) {
          if (action.command === "publish-pr") {
            const url = await deliveryReceipt(this.files, action);
            outcome = "Published pull request: " + url;
            entry({ id: "outcome", kind: "notice", title: "PR published", text: url, url });
          } else if (action.command === "prepare-pr") {
            const head = await preparationReceipt(this.files, action);
            outcome = "Ready for PR at " + head;
            entry({ id: "outcome", kind: "notice", title: "Ready for PR", text: "Reviewed commit " + head });
            if (action.offerPublication) {
              try {
                const proposal = await prepareAction(this.files, "publish-pr", action.change, action.ticket!, cardActions["publish-pr"].reason, action.remote, action.targetBranch);
                stop.signal.throwIfAborted();
                this.store.edit(id, (state, emit) => {
                  state.proposal = proposal;
                  emit({ id: proposal.id, kind: "decision", title: "Proposed " + label(proposal), text: proposal.reason });
                });
              } catch (cause) {
                entry({ id: "publish-blocker", kind: "error", title: "Create PR needs attention", text: message(cause) });
              }
            }
          } else if (action.command === "plan") {
            await completedPlan(this.files, action);
            outcome = reply;
            entry({ id: "outcome", kind: "notice", title: "Plan ready", text: label(action) });
          } else if (action.command === "complete" || action.command === "reopen") {
            const board = await readBoard(this.files.root);
            const ticket = board.changes.find(item => item.id === action.change)?.tickets.find(item => item.id === action.ticket);
            const progress = ticket?.documents.find(doc => doc.label === "Progress")?.markdown;
            const complete = action.command === "complete";
            const expectedStage = complete ? "Done" : "In Progress";
            if (ticket?.stage !== expectedStage || !progress || progress === action.progressBefore ||
              (complete ? !/^### Completed\b/m.test(progress) : !progress.includes(action.reason))) {
              throw new Error("The workflow did not record the requested ticket transition.");
            }
            if (ticket.runState && ticket.runState !== (complete ? "completed-locally" : "reopened")) {
              throw new Error("The workflow did not reconcile the existing delivery journal.");
            }
            outcome = reply;
            entry({ id: "outcome", kind: "notice", title: complete ? "Ticket marked Done" : "Ticket reopened", text: label(action) });
          } else if (action.command === "specify" || action.command === "plan-review") {
            const board = await readBoard(this.files.root);
            const ticket = board.changes.find(item => item.id === action.change)?.tickets.find(item => item.id === action.ticket);
            const document = (label: string) => displayText(ticket?.documents.find(doc => doc.label === label)?.markdown ?? "");
            if (action.command === "specify") {
              if (ticket?.stage !== action.stage || document("Specification") !== action.spec) {
                throw new Error("The workflow did not save the confirmed specification.");
              }
              entry({ id: "outcome", kind: "notice", title: "Specification saved", text: label(action) });
              if (ticket.stage === "To Do" && ticket.planNeedsUpdate) {
                const plan = await prepareAction(this.files, "plan", action.change, action.ticket!, "Update the plan for the confirmed specification.");
                entry({ id: "replan", kind: "notice", title: "Updating plan", text: "Reconcile the plan and brief with the confirmed specification." });
                await invoke(undefined, actionInput(plan), plan);
                await completedPlan(this.files, plan);
                entry({ id: "replan-done", kind: "notice", title: "Plan updated", text: label(plan) });
              }
            } else {
              const reviews = document("Reviews");
              const latest = reviews.split(/^###\s+Plan Review\b/im).at(-1);
              const verdict = latest?.match(/\*\*Verdict:\*\*\s*(approved|needs-changes|blocked)\b/i)?.[1];
              if (!verdict || reviews === action.reviews) throw new Error("The workflow did not record a new plan review verdict.");
              const edited = [document("Plan") !== action.plan && "PLAN.md", document("Plan brief") !== action.brief && "PLAN-BRIEF.md"].filter(Boolean);
              entry({ id: "outcome", kind: "notice", title: "Plan review · " + verdict, text: edited.length ? "Updated " + edited.join(" and ") + ". Open the revised documents in ticket details." : "See Reviews in ticket details." });
            }
            outcome = reply;
          } else {
            outcome = reply;
            entry({ id: "outcome", kind: "notice", title: "Status response", text: label(action) });
          }
        }
      } catch (error) {
        failed = true;
        outcome = message(error);
        entry({ id: "failure", kind: "error", title: action ? "Workflow stopped" : "Chat stopped", text: outcome });
      } finally {
        stop.abort();
        this.store.edit(id, state => {
          if (state.run?.id !== run) return;
          if (action) state.lastOutcome = displayText(label(action) + "\n" + outcome).slice(0, 12000);
          if (failed && !draft) delete state.proposal;
          delete state.run;
          delete state.prompt;
        });
        this.runs.delete(id);
      }
    };
    const done = Promise.resolve().then(execute);
    this.runs.set(id, { stop, done });
    // A storage failure is not a Codex response. Stop the worker and surface the error to the launcher.
    void done.catch(error => { stop.abort(); console.error("wf-agent chat storage: " + displayText(message(error))); });
  }

  respond(id: string, body: Record<string, unknown>) {
    const key = field(body.id, "prompt");
    const reply = this.replies.get(key);
    if (!reply) throw new ChatError(409, "This Codex prompt is no longer active in this board process.");
    if (typeof body.approve !== "boolean") throw new ChatError(400, "Choose whether to allow the Codex request.");
    const approve = body.approve;
    const answers: Record<string, string> = {};
    this.store.edit(id, (state, emit) => {
      if (state.prompt?.id !== key) throw new ChatError(409, "This prompt is no longer active.");
      if (approve) for (const q of state.prompt.questions ?? []) {
        const value = object(body.answers)[q.id];
        if (!q.optional || value) answers[q.id] = field(value, "answer");
      }
      emit({ id: key, kind: "decision", title: approve ? "Codex request approved" : "Codex request declined", text: state.prompt.detail });
      delete state.prompt;
    });
    this.replies.delete(key);
    reply({ approve, answers });
  }

  stop(id: string) {
    const run = this.runs.get(id);
    if (!run) throw new ChatError(409, "No active run in this board process.");
    run.stop.abort();
  }
  async close() {
    this.closing = true;
    for (const { stop } of this.runs.values()) stop.abort();
    await Promise.allSettled([...this.runs.values()].map(run => run.done));
    this.store.close();
  }
}
