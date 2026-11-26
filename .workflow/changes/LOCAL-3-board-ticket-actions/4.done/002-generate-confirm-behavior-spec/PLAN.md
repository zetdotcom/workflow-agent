---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Ticket details render saved Markdown and the board already persists approval proposals. The installed wf skill requires confirmation before writing a specification.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `revises and confirms a full behavior spec and discards declined drafts` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Generate and revise the draft | Running board | From a Draft ticket, generate a complete spec and send feedback. The board displays the revised scenarios before confirmation. | 1 |
| Confirm the displayed revision | Running board | After confirmation the board saves the exact displayed Markdown body and renders it in ticket details. The ticket remains Draft. | 1 |
| Decline the proposal | Running board | Declining the draft leaves the ticket and any saved spec as they were. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Draft in a read-only Codex turn using the structured reply protocol. Show the full Markdown and accept feedback in the action chat. Protect the exact draft and input revisions with the existing approval flow, then verify the saved specification.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat,chat-files,chat-model,codex,specification}.ts`, `wf-agent/web/{main,chat}.tsx`, CSS, and the browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
