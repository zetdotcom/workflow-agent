---
created: 2026-11-26
updated: 2026-11-26
---

# 010 — Complete locally and reopen from cards

## Summary

**Goal:** Let developers finish local work or reopen a completed ticket using the board.

**User-Visible / Operational Behavior:** The `⋯` menu offers **Mark Done without PR** for eligible In Progress work. A Done ticket offers **Reopen** and asks for the reason.

**Scope:** Connect existing completion and explicit reopening behavior to the card actions and reflect the resulting ticket stage.

**Acceptance Criteria:**
- [ ] An eligible In Progress ticket can be marked Done without creating a PR after the existing completion checks pass. The board explains unmet checks.
- [ ] Reopening a Done ticket requires a reason. The workflow records the reason before moving the ticket back to In Progress.
- [ ] Both actions update `STATUS.md` and appear in both ticket views after the workflow stage changes.

**Verification Required:**
- [ ] Exercise completion readiness, stage updates, reopening reasons, and the saved progress record through the board action interface.
- [ ] From a running board, complete an eligible local ticket, then reopen it and verify the reason and stage in both views.

**Risk:** medium

**Dependencies:** `001`, `007`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** `wf complete` already defines readiness, a Done folder move, and explicit reopening with a reason. PR preparation may already have recorded a review checkpoint.

**Known Interfaces / Constraints:** Use the current workflow completion and reopening rules. Keep progress, journal state, and the status summary consistent.

**Suggested Direction:** Use the stage-specific card action surface from 001 and reconcile any prepared delivery journal from 007 with an explicit local completion.

**Codebase Anchors To Validate:**
- `skills/wf/references/complete.md` and `skills/wf/scripts/validate-workflow.sh`
- `wf-agent/web/main.tsx` (`TicketCard` and board refresh)
- `wf-agent/server/chat.ts` and `wf-agent/tests/browser.test.mjs`

**Edge Cases / Gotchas:**
- A ticket may be running or already moved when an action is invoked. A canceled reopening must leave its stage and history intact.
