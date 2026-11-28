---
created: 2026-11-26
updated: 2026-11-26
---

# 009 — Publish reviewed work from cards and chat

## Summary

**Goal:** Give developers a separate, explicit decision to create a PR for reviewed work from the board.

**User-Visible / Operational Behavior:** A ticket at **Ready for PR** offers **Create PR**. The board or board chat shows what will be published and asks for approval before publishing.

**Scope:** Expose the shared publication stage in ticket cards and board chat, bound to the prepared evidence and approved branch.

**Acceptance Criteria:**
- [ ] Before approval, the board and board chat show the reviewed commit, target branch, source branch, and commit range.
- [ ] Publication requires a distinct approval. A declined or stale approval produces a visible outcome and leaves the prepared work available for the appropriate next action.
- [ ] An approved valid run publishes the reviewed work, records the PR, and moves the ticket to Done. A retry reuses an existing PR.

**Verification Required:**
- [ ] Exercise preparation followed by publication at the board interface, including a decline, a changed commit, and an interrupted delivery retry.
- [ ] In a running board, inspect the publication preview from a card and from chat and verify the PR receipt and stage update in a test environment.

**Risk:** high

**Dependencies:** `008`.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** The existing board approval already binds selected inputs and a branch. Separate publication must bind the reviewed checkpoint and target before invoking the shared step.

**Known Interfaces / Constraints:** Use the same publication step as terminal `wf to-pr`. Require a separate approval in both board entry points and preserve workflow delivery and recovery checks.

**Suggested Direction:** Use the reviewed checkpoint for the preview, verify it again at execution, and report the recorded PR and resulting stage.

**Codebase Anchors To Validate:**
- `wf-agent/server/chat-files.ts` (approval fingerprint), `wf-agent/server/chat.ts` (delivery receipt), and `wf-agent/web/chat.tsx` (approval display)
- `wf-agent/web/main.tsx` (`TicketCard`) and `skills/wf/references/to-pr.md`
- `wf-agent/tests/chat.test.mjs` and `wf-agent/tests/browser.test.mjs`

**Edge Cases / Gotchas:**
- Source or target can change after preview. A PR may be created before the board receives the result. A retry should recover the existing delivery record.
