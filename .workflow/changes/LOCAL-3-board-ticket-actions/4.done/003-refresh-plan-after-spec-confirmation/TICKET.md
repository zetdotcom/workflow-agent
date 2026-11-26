---
created: 2026-11-26
updated: 2026-11-26
---

# 003 — Refresh the plan after spec confirmation

## Summary

**Goal:** Bring an existing plan into line with the newly confirmed ticket behaviors automatically.

**User-Visible / Operational Behavior:** When a developer confirms a new or materially revised spec for a planned ticket, the board starts updating the plan and brief and reports progress. The developer can retry a failed update.

**Scope:** Extend specification actions to planned tickets and reconcile both plan documents and their verification coverage after confirmation.

**Acceptance Criteria:**
- [ ] Confirming a new spec or a material behavior change on a ticket with a plan starts planning automatically and updates `PLAN.md` and `PLAN-BRIEF.md`.
- [ ] The resulting plan maps confirmed scenarios to verification. Readiness reports the plan as out of date while reconciliation is incomplete.
- [ ] An update failure displays the error and offers retry for the confirmed spec.

**Verification Required:**
- [ ] Exercise confirmation against an existing plan, including failed reconciliation, retry, and a newer spec confirmed before reconciliation completes.
- [ ] In a running board, confirm a material change and inspect the automatically revised plan and brief from ticket details.

**Risk:** high

**Dependencies:** `002`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** The specification workflow requires reconciliation when behavior changes after planning. Planning produces both documents and maps scenarios to evidence.

**Known Interfaces / Constraints:** Keep the confirmed spec as the behavioral source of truth. Preflight for all-phase implementation must be able to determine that the current plan covers it.

**Suggested Direction:** Link the planning job to the confirmed spec revision and route it through the planning action established in 001.

**Codebase Anchors To Validate:**
- `skills/wf/references/specify.md` and `skills/wf/references/plan.md`
- `wf-agent/server/chat.ts` and `wf-agent/server/chat-files.ts` (workflow execution and input identities)
- `wf-agent/web/main.tsx` (document and action status)

**Edge Cases / Gotchas:**
- A retry should use the current confirmed spec. A superseded job must not make an older plan appear current.
