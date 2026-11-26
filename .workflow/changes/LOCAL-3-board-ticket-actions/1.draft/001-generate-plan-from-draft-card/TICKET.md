---
created: 2026-11-26
updated: 2026-11-26
---

# 001 — Generate a plan from a Draft card

## Summary

**Goal:** Let a developer prepare a Draft ticket for implementation from the board.

**User-Visible / Operational Behavior:** The Draft card offers **Generate plan** in both ticket views. The developer can follow the run and open the resulting plan and brief after the ticket reaches To Do.

**Scope:** Add the first stage-specific card action, invoke the existing planning workflow, and surface its progress and result in the board.

**Acceptance Criteria:**
- [ ] A Draft ticket offers **Generate plan** from both the all-tickets and change-scoped boards without interfering with the link to ticket details.
- [ ] A successful run saves `PLAN.md` and `PLAN-BRIEF.md`, updates `STATUS.md`, and moves the ticket to To Do in both views.
- [ ] A failed run shows the actionable error and leaves the ticket in Draft.

**Verification Required:**
- [ ] Exercise the action through the board and its real request path with a workflow fixture, asserting the saved files and stage.
- [ ] In a running board, generate a plan from a Draft card, inspect the new documents, and reproduce a reported failure.

**Risk:** medium

**Dependencies:** None.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** Both ticket views share the ticket card renderer. The board already reads stages from ticket directories and receives live workflow updates.

**Known Interfaces / Constraints:** Use the planning command's existing readiness and metadata rules. Resolve the current ticket and stage when the request is acted on.

**Suggested Direction:** Start with one stage-specific card action and use the existing workflow invocation, feedback, and board refresh paths where they fit.

**Codebase Anchors To Validate:**
- `wf-agent/web/main.tsx` (`TicketCard`, `useBoard`, and both ticket views)
- `wf-agent/server/chat.ts` and `wf-agent/server/server.ts` (workflow invocation and board events)
- `skills/wf/references/plan.md` and `wf-agent/tests/browser.test.mjs`

**Edge Cases / Gotchas:**
- A ticket may move or be archived between render and invocation. Repeated clicks must resolve to one run.
