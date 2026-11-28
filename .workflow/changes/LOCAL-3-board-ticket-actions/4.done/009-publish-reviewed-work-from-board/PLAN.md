---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Preparation produces an In Progress journal with the reviewed Git commit. Card actions and board chat share the approval mechanism.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `resumes reviewed preparation and requires a second card approval to publish` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Preview and decline publication | Running board | Given Ready for PR, when the developer opens Create PR, then the exact reviewed commit, target branch, and commit range are visible. Declining leaves the work in In Progress. | 1 |
| Approve from board chat | Running board | Given a request to take a ticket to PR from chat, when preparation finishes, then chat requests separate approval showing the reviewed commit and target. | 1 |
| Retry publication and record delivery | Running board | Given a separately approved publication interrupted after the receipt is written, when the developer retries, then the existing PR is reused and the ticket moves to Done after the receipt is validated. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Resolve the delivery remote and target for the preview. Bind approval to the current reviewed commit, target branch and commit, and approved input identities. Use the shared publication step and require a matching Done receipt before displaying the link.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat-files,chat,chat-model,codex,pr-journal}.ts`, `wf-agent/web/{main,chat}.tsx`, and browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
