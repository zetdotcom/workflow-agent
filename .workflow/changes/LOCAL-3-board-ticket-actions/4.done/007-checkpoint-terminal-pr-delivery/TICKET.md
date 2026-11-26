---
created: 2026-11-26
updated: 2026-11-26
---

# 007 — Checkpoint terminal PR delivery

## Summary

**Goal:** Make reviewed PR preparation a durable checkpoint in the end-to-end terminal workflow.

**User-Visible / Operational Behavior:** Terminal `wf to-pr` runs through preparation and publication. An interruption after review can resume from the recorded reviewed commit when its inputs still match.

**Scope:** Separate the shared preparation and publication steps, persist their handoff, and run them in sequence from terminal `wf to-pr`.

**Acceptance Criteria:**
- [ ] Terminal `wf to-pr` prepares, verifies, reviews, and publishes through the two steps under one invocation.
- [ ] Preparation records the reviewed commit, relevant input identities, and verification evidence before publication begins.
- [ ] A resume at the checkpoint uses the recorded reviewed work. Changed inputs or commit block publication with a clear reason. Retried delivery reuses an existing recorded PR.

**Verification Required:**
- [ ] Exercise the workflow journal and public terminal path through complete delivery, interruption, resume, stale inputs, and duplicate prevention in a test environment.
- [ ] Run a terminal smoke through the reviewed checkpoint and confirm resumption and journal validation in a disposable repository.

**Risk:** high

**Dependencies:** None.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** The existing `wf to-pr` state machine transitions from final review to delivery and already records phase commits, input identities, and delivery metadata.

**Known Interfaces / Constraints:** Preserve current workflow verification, independent review, completion, and delivery checks. Preparation and publication share the durable journal. Preparation can produce evidence independently of the publisher.

**Suggested Direction:** Place a durable state at the handoff and make the publication step verify it before acting. Use the same two steps when the board invokes them separately.

**Codebase Anchors To Validate:**
- `skills/wf/references/to-pr.md` and `skills/wf/references/to-pr-template.md`
- `skills/wf/scripts/validate-workflow.sh` and `tests/workflow-validation.sh`
- `wf-agent/server/chat-files.ts` and `wf-agent/server/chat.ts` (current input matching and delivery evidence)

**Edge Cases / Gotchas:**
- A branch or approved input can change after review. Publication may succeed before local delivery metadata is fully recorded.
