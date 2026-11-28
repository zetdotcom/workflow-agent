import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { contextPath, stages, type Board, type Change, type Document, type Stage, type Ticket } from "../server/model";
import { ChatDock } from "./chat";
import { ProviderForm, SettingsDialog, useProjectSettings } from "./provider-settings";
import { cardActions, type CardAction } from "../server/chat-model";
import { api } from "./api";
import { RichText } from "./rich-text";
import { TicketComments } from "./ticket-comments";
import { PlanExplanation } from "./plan-explanation";
import "./style.css";

const archivePath = "#/archive";
const boardPath = "#/board";
const ticketsPath = boardPath + "/tickets";
const changePath = (id: string) => boardPath + "/changes/" + encodeURIComponent(id);
const stageIndex = (stage: Stage) => stages.indexOf(stage);
const changeKey = (id: string) => /^[A-Za-z][A-Za-z0-9]*-\d+(?=-|$)/.exec(id)?.[0] ?? id;
const ticketKey = (id: string) => id.split("-")[0];

function TicketDocument({ document, change, ticket }: { document: Document; change: string; ticket: string }) {
  const [expanded, setExpanded] = useState(false);
  return <details onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>{document.label}</summary>
    {expanded && <RichText text={document.markdown} />}
    {expanded && document.revision && <TicketComments document={document} change={change} ticket={ticket} />}
  </details>;
}

function useBoard() {
  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [chatRevision, setChatRevision] = useState(0);
  const [settingsRevision, setSettingsRevision] = useState(0);
  useEffect(() => {
    const stream = new EventSource("/api/events");
    let active: AbortController | undefined;
    stream.addEventListener("update", async () => {
      active?.abort();
      const request = new AbortController();
      active = request;
      try {
        const response = await fetch("/api/board", { signal: request.signal });
        if (!response.ok) throw new Error(await response.text());
        const snapshot: Board = await response.json();
        if (!request.signal.aborted) { setBoard(snapshot); setError(""); }
      } catch (cause) {
        if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not read the workflow.");
      }
    });
    stream.addEventListener("chat", () => setChatRevision(value => value + 1));
    stream.addEventListener("settings", () => setSettingsRevision(value => value + 1));
    stream.onopen = () => {
      setOnline(true); setChatRevision(value => value + 1); setSettingsRevision(value => value + 1);
    };
    stream.onerror = () => setOnline(false);
    return () => { stream.close(); active?.abort(); };
  }, []);
  return { board, error, online, chatRevision, settingsRevision };
}

function StageLabel({ stage }: { stage: Stage }) {
  return <span className={"stage s" + stageIndex(stage)}><i aria-hidden="true" />{stage}</span>;
}

function ChangeCard({ change }: { change: Change }) {
  const done = change.tickets.filter(ticket => ticket.stage === "Done").length;
  const count = change.tickets.length;
  return <a className="card" href={changePath(change.id)}>
    <div className="card-top"><code>{changeKey(change.id)}</code><span aria-hidden="true">↗</span></div>
    <h3>{change.title}</h3>
    {change.goal && <p className="goal-preview"><Markdown remarkPlugins={[remarkGfm]} skipHtml
      allowedElements={[]} unwrapDisallowed>{change.goal}</Markdown></p>}
    <progress aria-label="Completed tickets" max={count || 1} value={done} />
    <small>{done} of {count} done</small>
  </a>;
}

type PanelLinkHandler = React.MouseEventHandler<HTMLAnchorElement>;

type TicketAction = (command: CardAction, changeId: string, ticketId: string, reason?: string) => void;

function primaryAction(ticket: Ticket): CardAction | undefined {
  if (ticket.stage === "Draft") return "plan";
  if (ticket.stage === "Done") return "reopen";
  if (ticket.stage === "In Progress") {
    if (ticket.readyToPublish) return "publish-pr";
    if (ticket.runState && /^(preflight|phase-[1-9][0-9]*|final-verification|review|review-repair|blocked)$/.test(ticket.runState)) return "prepare-pr";
  }
  if (ticket.stage === "To Do") {
    if (!ticket.documents.some(doc => doc.label === "Specification")) return "specify";
    return ticket.planNeedsUpdate ? "plan" : "prepare-pr";
  }
}

function TicketCard({ change, ticket, scoped, openPanel, runAction, actionPending }: {
  change: Change; ticket: Ticket; scoped: boolean; openPanel: PanelLinkHandler; runAction: TicketAction; actionPending: boolean;
}) {
  const parent = changePath(change.id);
  const [reopeningReason, setReopeningReason] = useState<string>();
  const ticketBase = scoped ? parent + "/tickets" : ticketsPath + "/" + encodeURIComponent(change.id);
  const primary = primaryAction(ticket);
  const canComplete = ticket.stage === "In Progress" && ticket.documents.some(doc => doc.label === "Progress") &&
    (!ticket.runState || ["ready-for-pr", "reopened"].includes(ticket.runState));
  const secondary = ticket.stage === "Draft" ? "specify" : canComplete ? "complete" : undefined;
  const title = primary === "prepare-pr" && ticket.stage === "In Progress" ? "Resume implementation"
    : primary === "plan" && ticket.stage === "To Do" ? "Update plan" : primary ? cardActions[primary].title : "";
  return <article className="card ticket-card">
    <h3><a className="ticket-link" href={ticketBase + "/" + encodeURIComponent(ticket.id)} onClick={openPanel}>
      <code>{ticketKey(ticket.id)}</code>
      {ticket.title}
    </a></h3>
    <div className="ticket-card-footer">
      <a className="parent-link" href={parent} aria-label={"Parent change " + changeKey(change.id)}>
        <code>{changeKey(change.id)}</code>
      </a>
      {primary && reopeningReason === undefined && <button type="button" className="ticket-action" disabled={actionPending}
        onClick={() => primary === "reopen" ? setReopeningReason("") : runAction(primary, change.id, ticket.id)}>{title}</button>}
      {secondary && <details className="ticket-action-menu">
        <summary aria-label="More ticket actions">⋯</summary>
        <button type="button" className="ticket-action" disabled={actionPending}
          onClick={event => {
            event.currentTarget.closest("details")?.removeAttribute("open");
            runAction(secondary, change.id, ticket.id);
          }}>{cardActions[secondary].title}</button>
      </details>}
    </div>
    {ticket.stage === "Done" && reopeningReason !== undefined && <form className="ticket-reopen" onSubmit={event => {
      event.preventDefault();
      if (!reopeningReason.trim() || actionPending) return;
      runAction("reopen", change.id, ticket.id, reopeningReason);
      setReopeningReason(undefined);
    }}>
      <label>Reason for reopening
        <textarea rows={2} maxLength={1000} value={reopeningReason} onChange={event => setReopeningReason(event.target.value)} autoFocus />
      </label>
      <div><button className="ticket-action" type="submit" disabled={actionPending || !reopeningReason.trim()}>Reopen ticket</button>
        <button className="ticket-action" type="button" onClick={() => setReopeningReason(undefined)}>Cancel</button></div>
    </form>}
  </article>;
}

function Lanes<Item extends { stage: Stage }>({ items, renderCard, emptyLabel }: {
  items: Item[]; renderCard: (item: Item) => React.ReactNode; emptyLabel: string;
}) {
  return <div className="lanes">{stages.map(stage => {
    const laneItems = items.filter(item => item.stage === stage);
    return <section className={"lane s" + stageIndex(stage)} key={stage} aria-label={stage}>
      <h2><StageLabel stage={stage} /><span className="count">{laneItems.length}</span></h2>
      {laneItems.map(renderCard)}
      {!laneItems.length && <p className="empty">{emptyLabel}</p>}
    </section>;
  })}</div>;
}

type PanelProps = { title: string; id: string; close: string; children: React.ReactNode; chatHost: (node: HTMLDivElement | null) => void };
function Panel({ title, id, close, children, chatHost }: PanelProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function dismiss() {
    if (history.state?.panelFrom === close) {
      history.back();
    } else {
      location.replace(close);
    }
  }
  return <dialog ref={ref} aria-labelledby="detail-title" onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => { if (event.target === ref.current) dismiss(); }}>
    <div className="sheet">
      <header className="sheet-bar"><code>{id}</code><button type="button" aria-label="Close details" className="close" onClick={dismiss}>×</button></header>
      <div className="sheet-body"><h2 id="detail-title">{title}</h2>{children}</div>
      <div ref={chatHost} className="sheet-chat" />
    </div>
  </dialog>;
}

function App() {
  const { board, error, online, chatRevision, settingsRevision } = useBoard();
  const settings = useProjectSettings(settingsRevision);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [setupDeferred, setSetupDeferred] = useState(false);
  const [chatHost, setChatHost] = useState<HTMLDivElement | null>(null);
  const [hash, setHash] = useState(location.hash);
  const [actionChat, setActionChat] = useState<string>();
  const [actionError, setActionError] = useState("");
  const [actionPending, setActionPending] = useState(false);
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const [, page, view, selected, action, scopedTicketId] = hash.split("/");
  const archive = page === "archive";
  const scoped = page === "board" && view === "changes" && Boolean(selected);
  const tickets = page === "board" && view === "tickets";
  const showTickets = scoped || tickets;
  const change = showTickets && board?.changes.find(item => encodeURIComponent(item.id) === selected);
  const ticketId = tickets ? action : action === "tickets" ? scopedTicketId : undefined;
  const ticket = change && change.tickets.find(item => encodeURIComponent(item.id) === ticketId);
  const record = archive && board?.archive.find(item => encodeURIComponent(item.folder) === view);
  const ticketChanges = scoped ? (change ? [change] : []) : board?.changes ?? [];
  const ticketCards = showTickets ? ticketChanges.flatMap(parent =>
    parent.tickets.map(item => ({ change: parent, ticket: item, stage: item.stage }))) : [];
  const count = archive ? board?.archive.length : showTickets ? ticketCards.length : board?.changes.length;
  const itemName = showTickets ? "ticket" : "change";
  const title = archive ? "Archive" : scoped && change ? change.title : "Change board";

  function openPanel(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({ panelFrom: location.hash }, "", event.currentTarget.href);
    setHash(location.hash);
  }

  const runAction: TicketAction = (command, change, ticket, reason) => {
    if (actionPending) return;
    if (!settings.provider) { setSettingsOpen(true); return; }
    setActionPending(true);
    setActionError("");
    void api<{ id: string }>("chats", { expectedProvider: settings.provider, action: { command, change, ticket, reason } })
      .then(response => setActionChat(response.id))
      .catch(cause => setActionError(cause instanceof Error ? cause.message : "Could not start the ticket action."))
      .finally(() => setActionPending(false));
  };

  useEffect(() => {
    document.title = title + (board ? " · " + board.repository : "") + " · wf-agent";
  }, [title, board?.repository]);

  return <>
    <header className="topbar">
      <a className="brand" href={boardPath}><span className="mark" aria-hidden="true">w</span>workflow-agent</a>
      {board && <div className="repo">
        <strong>{board.repository}</strong>
        <code>{board.repositoryPath}</code>
      </div>}
      <nav aria-label="Workspace"><a href={boardPath} aria-current={!archive ? "page" : undefined}>Board</a><a href={archivePath} aria-current={archive ? "page" : undefined}>Archive</a>
        <button type="button" onClick={() => setSettingsOpen(true)}>Settings</button></nav>
    </header>
    <main>
      {scoped && <a className="board-back" href={boardPath}>← Back to changes</a>}
      <div className="page-heading"><div>
        {scoped && change ? <p className="kicker">{changeKey(change.id)} · {count} {count === 1 ? "ticket" : "tickets"}</p>
          : board && !scoped && <p className="kicker">{count} {archive ? "archived " : tickets ? "" : "active "}{itemName}{count === 1 ? "" : "s"}</p>}
        <h1>{title}</h1></div>
        <div className="heading-actions">
          {!archive && !scoped && <nav className="view-toggle" aria-label="Board view">
            <a href={boardPath} aria-current={!tickets ? "page" : undefined}>Changes</a>
            <a href={ticketsPath} aria-current={tickets ? "page" : undefined}>Tickets</a>
          </nav>}
          {scoped && change && <a className="change-details" href={changePath(change.id) + "/details"} onClick={openPanel}>Change details</a>}
          <div className="connection" role="status"><i className={online && !error ? "live" : ""} />{error ? "Read error" : online ? "Live updates" : "Connecting…"}</div>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {settings.error && !settingsOpen && <div className="error" role="alert">{settings.error} <button type="button" onClick={settings.refresh}>Retry settings</button></div>}
      {!board && !error && <p>Reading workflow…</p>}
      {board && !archive && !showTickets && <Lanes items={board.changes} emptyLabel="No changes"
        renderCard={item => <ChangeCard key={item.id} change={item} />} />}
      {board && showTickets && (!scoped || change) && <>
        {scoped && !ticketCards.length && <p className="board-message">No tickets yet.</p>}
        {ticketId && !ticket && <p className="board-message">This ticket is no longer on the board.</p>}
        <Lanes items={ticketCards} emptyLabel="No tickets"
          renderCard={item => <TicketCard key={JSON.stringify([item.change.id, item.ticket.id])}
            change={item.change} ticket={item.ticket} scoped={scoped} openPanel={openPanel} runAction={runAction} actionPending={actionPending} />} />
      </>}
      {board && scoped && !change && <p className="board-message">This change is no longer on the board.</p>}
      {board && archive && <section className="archive-list" aria-label="Archived changes">
        {board.archive.map(item => <a key={item.folder} href={archivePath + "/" + encodeURIComponent(item.folder)} onClick={openPanel}>
          <div><code>{changeKey(item.id)}</code><h3>{item.title}</h3></div>
          <span className="outcome">{item.outcome}</span><time>{item.date}</time><span aria-hidden="true">↗</span>
        </a>)}
        {!board.archive.length && <p className="empty">No archived changes</p>}
      </section>}
    </main>
    {scoped && change && action === "details" && <Panel chatHost={setChatHost} key={hash} title={change.title} id={changeKey(change.id)} close={changePath(change.id)}>
      <StageLabel stage={change.stage} />
      {change.goal && <section><h3>Goal</h3><RichText text={change.goal} /></section>}
    </Panel>}
    {change && ticket && <Panel chatHost={setChatHost} key={hash} title={ticket.title} id={changeKey(change.id) + " / " + ticketKey(ticket.id)}
      close={scoped ? changePath(change.id) : ticketsPath}>
      <StageLabel stage={ticket.stage} />
      {([["Goal", ticket.goal], ["Scope", ticket.scope], ["Delivery criteria", ticket.criteria]] as const).map(([label, value]) =>
        value && <section key={label}><h3>{label}</h3><RichText text={value} /></section>)}
      <section><h3>Documents</h3>
        <div className="ticket-document-actions">
          {(ticket.stage === "Draft" || ticket.stage === "To Do") && <button className="ticket-action" type="button" disabled={actionPending}
            onClick={() => runAction("specify", change.id, ticket.id)}>Generate spec</button>}
          {ticket.stage === "To Do" && ticket.planNeedsUpdate && <button className="ticket-action" type="button" disabled={actionPending}
            onClick={() => runAction("plan", change.id, ticket.id)}>Update plan</button>}
          {ticket.stage === "To Do" && !ticket.planNeedsUpdate && ["Plan", "Plan brief"].every(label => ticket.documents.some(doc => doc.label === label)) &&
            <button className="ticket-action" type="button" disabled={actionPending}
              onClick={() => runAction("plan-review", change.id, ticket.id)}>Review plan</button>}
          {ticket.documents.some(doc => doc.label === "Plan") && <PlanExplanation change={change.id} ticket={ticket.id}
            revision={chatRevision + "/" + ticket.documents.find(doc => doc.label === "Plan")?.revision + "/" + ticket.documents.find(doc => doc.label === "Plan brief")?.markdown}
            eligible={ticket.stage === "To Do" && !ticket.planNeedsUpdate && ticket.documents.some(doc => doc.label === "Plan brief")}
            pending={actionPending} generate={() => runAction("explain-plan", change.id, ticket.id)} />}
        </div>
        {ticket.stage === "To Do" && ticket.planNeedsUpdate && <p role="status">The plan needs to be updated for the confirmed specification.</p>}
        {ticket.documents.map(doc => <TicketDocument key={doc.label} document={doc} change={change.id} ticket={ticket.id} />)}
      </section>
    </Panel>}
    {record && <Panel chatHost={setChatHost} key={hash} title={record.title} id={changeKey(record.id)} close={archivePath}>
      <p className="archive-meta">{record.date} · {record.outcome}</p>
      <RichText text={record.summary.replace(/^# [^\n]+\n?/, "")} />
    </Panel>}
    {board && settings.provider === null && !setupDeferred && !settingsOpen
      ? createPortal(<section aria-label="Project chat setup" className="chat-dock setup-dock">
        <ProviderForm provider={null} setup save={settings.save} close={() => setSetupDeferred(true)} />
      </section>, chatHost ?? document.body)
      : board && settings.provider !== undefined && <ChatDock host={chatHost} revision={chatRevision} projectProvider={settings.provider} actionChat={actionChat}
      openSettings={() => setSettingsOpen(true)} refreshSettings={settings.refresh}
      selectedPath={change ? contextPath(change, ticket || undefined) : record ? ".workflow/archive/" + record.folder + "/SUMMARY.md" : ""}
      selection={change ? { change: change.id, ticket: ticket ? ticket.id : undefined } : record ? { change: "archived " + record.folder } : undefined} />}
    {settingsOpen && <SettingsDialog close={() => setSettingsOpen(false)}>
      {settings.error && <p role="alert">{settings.error} <button type="button" onClick={settings.refresh}>Retry settings</button></p>}
      {settings.provider === undefined ? !settings.error && <p>Loading settings…</p> :
        <ProviderForm provider={settings.provider} save={settings.save} close={() => setSettingsOpen(false)} />}
    </SettingsDialog>}
  </>;
}

createRoot(document.getElementById("root")!).render(<App />);
