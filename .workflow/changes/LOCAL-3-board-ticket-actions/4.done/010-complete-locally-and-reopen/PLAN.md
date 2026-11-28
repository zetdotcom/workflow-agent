---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

The completion skill defines readiness checks, local stage changes, and an explicit reopening path. Ticket card controls already use approval-bound workflow requests.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `completes verified local work and reopens a ticket with a recorded reason` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Block unverified local completion | Running board | Given missing verification evidence, when local completion is approved, then the blocker is shown and the current stage is preserved. | 1 |
| Mark verified work Done locally | Running board | Given a verified In Progress ticket, when Mark Done without PR is approved, then the card moves to Done and the status records local completion. | 1 |
| Reopen with a recorded reason | Running board | Given a Done ticket, when a developer supplies and approves a reopening reason, then the progress log records that reason and both views show the In Progress ticket. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Expose local completion from secondary card actions. Collect an explicit reason before requesting reopening. Authenticate the current progress and journal, then observe the completed transition and reason in the workflow files.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat-files,chat,chat-model}.ts`, `wf-agent/web/{main,chat}.tsx`, `skills/wf/references/complete.md`, the journal validator, and browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
