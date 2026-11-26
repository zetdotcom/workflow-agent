---
created: 2026-11-26
updated: 2026-11-26
---

# 004 — Review a plan from ticket details

## Summary

**Goal:** Let a developer request and inspect a workflow plan review from the To Do ticket's details.

**User-Visible / Operational Behavior:** **Review plan** starts a review for an eligible ticket. The board shows the verdict and any resulting edits to the plan and brief.

**Scope:** Expose the existing plan-review workflow from ticket details and display its result and edits.

**Acceptance Criteria:**
- [ ] An eligible To Do ticket offers **Review plan** alongside the plan documents and explains that review can revise both plan files.
- [ ] A completed review shows the recorded verdict and identifies any changes to `PLAN.md` and `PLAN-BRIEF.md`.
- [ ] A blocked review explains what the developer needs to address.

**Verification Required:**
- [ ] Exercise approved, revised, and blocked results through the board's workflow action interface and verify the review record.
- [ ] In a running board, request a plan review and inspect the verdict and resulting document changes.

**Risk:** medium

**Dependencies:** `001`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** `wf plan-review` uses the plan and brief, records the verdict in `REVIEWS.md`, and can edit both plan files.

**Known Interfaces / Constraints:** Apply the existing eligibility and review rules to the current ticket and document revisions.

**Suggested Direction:** Reuse the action and activity display from 001. Connect the recorded review and edits to the plan panel.

**Codebase Anchors To Validate:**
- `skills/wf/references/plan-review.md` and `skills/wf/references/reviews-template.md`
- `wf-agent/web/main.tsx` (`TicketDocument`) and `wf-agent/web/chat.tsx`
- `wf-agent/server/chat.ts` and `wf-agent/server/repository.ts`

**Edge Cases / Gotchas:**
- The plan may change between preview and run. A blocked verdict must be distinguishable from an execution failure.
