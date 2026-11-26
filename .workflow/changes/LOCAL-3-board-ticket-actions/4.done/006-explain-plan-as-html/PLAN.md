---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

The board renders the saved plan and brief as Markdown. Codex can read selected repository files and constrain a turn reply using outputSchema.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `downloads an offline explanation with diagrams, source excerpts, and revision status` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Generate an explanation from To Do | Running board | Click Explain plan and observe the completed report linked in ticket details. | 1 |
| Read the standalone file offline | Running board | Download the HTML, disconnect the browser, and inspect both diagrams, verified current code, labeled proposed code, and review pointers. | 1 |
| Detect an outdated explanation | Running board | Revise the plan and observe the outdated state with a regenerate action. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Send a versioned prompt and schema through a read-only turn. Validate graph references and source ranges. Save the structured explanation with its plan revision and render standalone HTML with embedded diagrams and code excerpts.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{explanation,chat,chat-files,chat-store,server}.ts`, `wf-agent/web/{main,plan-explanation}.tsx`, and the browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
