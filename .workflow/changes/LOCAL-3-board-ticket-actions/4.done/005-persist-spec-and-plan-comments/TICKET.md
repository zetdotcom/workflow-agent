---
created: 2026-11-26
updated: 2026-11-26
---

# 005 — Persist spec and plan comments

## Summary

**Goal:** Keep review feedback on spec and plan sections accessible across board sessions.

**User-Visible / Operational Behavior:** A developer can leave a comment on a section of a saved spec or plan, return to the ticket, and see the feedback with its document and revision.

**Scope:** Add persistent section-level comments to the board's saved spec and plan views.

**Acceptance Criteria:**
- [ ] A developer can add and read a comment attached to a specific section and revision of `SPEC.md` or `PLAN.md`.
- [ ] Comments remain accessible after refresh, board restart, and ticket stage changes.
- [ ] When a document is revised, earlier comments remain traceable to their original revision.

**Verification Required:**
- [ ] Exercise persistence and retrieval through the board, including a moved ticket and an updated document.
- [ ] In a running board, comment on both document types, reopen the board, and verify the comments and their revision context.

**Risk:** medium

**Dependencies:** None.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** Document paths include the stage folder and therefore change when a ticket moves. A stable ticket identity and document revision are needed to retrieve comments reliably.

**Known Interfaces / Constraints:** Associate comments with the current repository, change, ticket, document, and revision. Preserve the authored spec and plan as workflow inputs.

**Suggested Direction:** Store review feedback alongside ticket information and give the existing document view a way to display the associated section and revision.

**Codebase Anchors To Validate:**
- `wf-agent/web/main.tsx` (`TicketDocument` and ticket detail routes)
- `wf-agent/server/repository.ts` and `wf-agent/server/model.ts` (document and ticket identity)
- `wf-agent/tests/browser.test.mjs` (open documents and stage moves)

**Edge Cases / Gotchas:**
- Different changes can have the same ticket number. Headings may be repeated, renamed, or removed in later revisions.
