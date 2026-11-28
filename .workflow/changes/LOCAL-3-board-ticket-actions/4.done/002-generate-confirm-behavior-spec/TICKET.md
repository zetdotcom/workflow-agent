---
created: 2026-11-26
updated: 2026-11-26
---

# 002 — Generate and confirm a behavior spec

## Summary

**Goal:** Let a developer define and approve observable behavior on an unplanned ticket from the board.

**User-Visible / Operational Behavior:** The developer can generate a complete spec draft, read it in ticket details, ask for revisions, and confirm the version they want to save.

**Scope:** Support specification drafting, revision, confirmation, and viewing for unplanned tickets. Planned-ticket reconciliation is covered by 003.

**Acceptance Criteria:**
- [ ] From an unplanned ticket, **Generate spec** opens a full draft with observable behavior scenarios and allows the developer to request revisions.
- [ ] Confirming the displayed revision writes `SPEC.md`, which is visible from ticket details.
- [ ] Canceling or declining leaves the ticket stage and saved specification as they were.

**Verification Required:**
- [ ] Exercise generation, revision, confirmation, and cancellation through the board, asserting the exact saved draft and ticket stage.
- [ ] In a running board, review a revised draft and confirm that opening ticket details shows the approved spec.

**Risk:** medium

**Dependencies:** `001`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** Ticket details already render saved Markdown. The specification workflow separates discussion of the complete draft from writing the confirmed document.

**Known Interfaces / Constraints:** Write the specification only after the developer confirms the exact draft. Preserve the workflow's specification format and lifecycle rules.

**Suggested Direction:** Use the card and ticket action pattern from 001 and reuse the board's question and confirmation surfaces where they support document revision.

**Codebase Anchors To Validate:**
- `wf-agent/web/main.tsx` (`TicketDocument` and ticket details) and `wf-agent/web/chat.tsx`
- `wf-agent/server/chat.ts` and `wf-agent/server/codex.ts` (tool prompts and workflow runs)
- `skills/wf/references/specify.md` and `skills/wf/references/spec-template.md`

**Edge Cases / Gotchas:**
- A draft can change while the user is reviewing it. A cancel, interrupted run, or stale confirmation must not write a different revision.
