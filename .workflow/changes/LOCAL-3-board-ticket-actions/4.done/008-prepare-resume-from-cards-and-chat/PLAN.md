---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

The board shows Git workflow stages and stores approval-bound actions. The shared journal identifies the current reviewed state.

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
| Offer spec and plan prerequisites | Running board | Given an unconfirmed or stale spec, when the developer views the To Do card or requests preparation, then the board identifies or offers the corrective action. | 1 |
| Resume interrupted local preparation | Running board | Given an interrupted implementation, when the developer resumes from the In Progress card, then it continues from the journal and records reviewed work. | 1 |
| Stop at Ready for PR | Running board | Given approved preparation, when verification and review complete, then the board shows the reviewed commit and a separate Create PR action. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Use separate preparation requests from the card and chat. Validate named scenario coverage and the plan version before starting. Enable local workspace and Git metadata writes while disabling direct network and publisher integrations. Show the run and verified checkpoint from actual workflow files.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat-files,chat,chat-model,codex,pr-journal,repository}.ts`, `wf-agent/web/{main,chat}.tsx`, and browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
