---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Spec confirmation and planning are established workflows. A plan can be present before developers confirm a behavior specification.

## Relevant Archived Decisions

The archived to-PR change establishes repository files and recorded verification as the workflow evidence. Apply that principle to this action.

## Verified Project Commands

- From wf-agent, run `npm test`.
- From the repository root, run `bash scripts/verify.sh` and the workflow metadata validator.
- Run the focused Playwright scenario `updates a planned ticket after spec confirmation and retries interrupted planning` via `node --test --test-name-pattern` against `tests/browser.test.mjs` after building.

## Verification Seams

The normal board launcher, same-origin HTTP requests, the workflow files, and the Codex app-server protocol peer.

## Specification Verification

| Scenario or protected behavior | Seam | Evidence | Phase |
| --- | --- | --- | --- |
| Automatically reconcile a new spec | Running board | Confirm the first spec on a planned ticket and observe both plans update without a second click. | 1 |
| Reconcile changed behaviors | Running board | Confirm a revised scenario and observe the new scenario in the plan's verification table. | 1 |
| Retry an interrupted refresh | Running board | Observe the workflow error, keep the confirmed spec, and retry planning from the stale-plan action. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

After a confirmed spec save on a To Do ticket, invoke planning automatically within the current workflow run. Bind the plan to the exact spec digest and scenario mapping. Show a stale plan and provide a retry if generation stops.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `wf-agent/server/{chat,chat-model,chat-files,model,repository,specification}.ts`, ticket details and chat, `skills/wf/references/plan.md`, and browser and protocol tests.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Every specification scenario has observed browser evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
