---
created: 2026-11-26
updated: 2026-11-26
---

# 008 — Prepare and resume implementation from cards and chat

## Summary

**Goal:** Let developers implement and verify a planned ticket from the board and stop at reviewed work ready for a PR.

**User-Visible / Operational Behavior:** The To Do card offers **Implement all phases**. Board chat can request the same preparation step. The card updates as the work starts, reports blockers, and offers **Resume implementation** for an interrupted run.

**Scope:** Expose the shared preparation stage from both ticket views and board chat. Show the recorded **Ready for PR** result in In Progress.

**Acceptance Criteria:**
- [ ] The card and board chat check the confirmed behavior spec and current plan before starting. Missing or outdated documents produce an actionable next step.
- [ ] Successful preflight moves the ticket to In Progress and preparation implements, verifies, and reviews the work, recording **Ready for PR** without invoking publication.
- [ ] An interrupted run can resume its remaining work from the card or board chat. One board chat preparation approval authorizes preparation only.

**Verification Required:**
- [ ] Exercise valid and blocked preparation, resume, and chat action routing through the board interface, checking the stage and recorded work.
- [ ] In a running board, trigger preparation, observe the ticket move, and verify the **Ready for PR** result on a completed run.

**Risk:** high

**Dependencies:** `003`, `007`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** Board chat currently allows one `to-pr` approval to run through publication. The board should use the shared preparation step and journal from 007.

**Known Interfaces / Constraints:** Use confirmed spec behavior and current plan coverage established by 003. Maintain a single effective preparation run per ticket.

**Suggested Direction:** Bind both the direct action and the chat tool to preparation. Project the recorded run state into the shared ticket card view.

**Codebase Anchors To Validate:**
- `wf-agent/server/chat.ts`, `wf-agent/server/chat-files.ts`, and `wf-agent/server/codex.ts`
- `wf-agent/web/main.tsx` (`TicketCard`) and `wf-agent/web/chat.tsx`
- `skills/wf/references/to-pr.md` and `wf-agent/tests/chat.test.mjs`

**Edge Cases / Gotchas:**
- Approval can become stale if the plan, spec, or branch changes. A chat request and a card click can race for the same ticket.
