---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Ticket documents expand from a shared details view. Tickets can move between folders without changing their change and ticket IDs. The board uses a repository-scoped SQLite database for local state.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `preserves section comments across document revisions and board restarts` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Comment on a spec and plan | Running board | Add comments to a selected section in both files, with the current revision visible. | 1 |
| Read older feedback after a revision | Running board | Update the plan, then observe the existing comment under its earlier revision and original section. | 1 |
| Read feedback after moving or restarting | Running board | Move the ticket to In Progress, reload, and restart the board. Existing spec and plan comments remain visible. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Store comment text alongside the repository-scoped change, ticket, document, section, and revision. Resolve valid anchors from the current Markdown at save time. Load comments when the document opens and label earlier revisions.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/{server/{model,repository,chat-store,chat,server}.ts,web/{main,ticket-comments}.tsx,web/style.css}` and the browser test.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
