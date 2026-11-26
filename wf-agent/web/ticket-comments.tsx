import { useEffect, useState } from "react";
import { commentSections, type Document, type TicketComment } from "../server/model";
import { api } from "./chat";

export function TicketComments({ document, change, ticket }: { document: Document; change: string; ticket: string }) {
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [section, setSection] = useState(0);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const sections = commentSections(document.markdown);
  const selected = sections.some(option => option.line === section) ? section : 0;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ change, ticket, document: document.label });
    api<TicketComment[]>("ticket-comments?" + params, undefined, controller.signal).then(items => {
      if (!controller.signal.aborted) setComments(current => [...items, ...current.filter(comment => !items.some(item => item.id === comment.id))]);
    })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [change, ticket, document.label, document.revision]);

  async function save() {
    setSaving(true); setError("");
    try {
      const comment = await api<TicketComment>("ticket-comments", {
        change, ticket, document: document.label, revision: document.revision, section: selected, text
      });
      setComments(items => items.some(item => item.id === comment.id) ? items : [...items, comment]);
      setText("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the comment.");
    } finally { setSaving(false); }
  }

  return <section className="ticket-comments" aria-label={document.label + " comments"}>
    <h4>Comments</h4>
    {comments.map(comment => <article key={comment.id}>
      <strong>{comment.heading}</strong>
      <small>{comment.revision === document.revision ? "Current revision" : "Earlier revision"} · {comment.revision.slice(0, 8)}</small>
      <p>{comment.text}</p>
    </article>)}
    {error && <p role="alert">{error}</p>}
    <form onSubmit={event => { event.preventDefault(); if (!saving && text.trim()) void save(); }}>
      <label>Section
        <select value={selected} onChange={event => setSection(Number(event.target.value))}>
          {sections.map(option => <option key={option.line} value={option.line}>{option.heading}</option>)}
        </select>
      </label>
      <label>Comment<textarea value={text} maxLength={4000} rows={2} onChange={event => setText(event.target.value)} /></label>
      <button type="submit" className="ticket-action" disabled={saving || !text.trim()}>Add comment</button>
    </form>
  </section>;
}
