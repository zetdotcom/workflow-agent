---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

The plan and brief already open from ticket details. The plan review workflow writes a verdict in REVIEWS.md and may change both plans.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `reviews a To Do plan and displays its verdict and revised documents` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Request a review from the current plan | Running board | An eligible To Do ticket displays Review plan with notice that the action can revise both documents. | 1 |
| Inspect the review and edits | Running board | After a review changes the plan and brief, the board displays the verdict, identifies both documents, and makes their revised content visible. | 1 |
| Inspect a blocked review | Running board | A blocked result shows the reason and leaves the current plan accessible. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Expose a To Do review action through the same approval path as planning. Bind it to the current documents and verify a new review verdict. Identify both updated files and show the recorded blocker when review cannot continue.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat,chat-files,chat-model}.ts`, `wf-agent/web/{main,chat}.tsx`, CSS, and the browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
