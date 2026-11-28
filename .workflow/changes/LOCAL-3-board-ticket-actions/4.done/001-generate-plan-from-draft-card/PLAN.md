---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Both views render `TicketCard`. The loopback server already checks same-origin JSON requests. `BoardChats` persists proposals and checks fingerprints before executing the installed `wf` skill. The watcher projects the resulting directory change into the board.

## Relevant Archived Decisions

The archived to-PR change preserves ticket folders and repository-based verification as the source of truth. Planning follows the same lifecycle model.

## Verified Project Commands

- Focused: `PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/browsers" node --test --test-name-pattern="generates a plan from either ticket view" tests/browser.test.mjs` from `wf-agent` after building.
- Full board: `npm test` from `wf-agent`.
- Workflow: `bash scripts/verify.sh` from the repository root.

## Verification Seams

Use the Playwright board via the normal launcher, the JSON action and approval routes, the Codex app-server protocol fixture, and the observed ticket directory and status file.

## Specification Verification

| Scenario or protected behavior | Verification seam | Planned evidence | Phase |
|---|---|---|---|
| Generate a plan from a Draft card | Both ticket views | Launch and approve from the scoped view, observe the new lane in both views and open both documents | 1 |
| Planning failure stays in Draft | App-server failure and Draft lane | Observe the exact blocker and the unchanged lane | 1 |
| Ticket navigation and folder refresh | Ticket link and watcher | Open the details after the move and return to the board | 1 |
| Chat authorization binds the selected inputs | Workflow proposal and approval | Verify the production approval path and keep existing stale-input tests green | 1 |

## Approach Summary

Extend the existing approval and workflow-run path to accept a direct, typed planning request. Project the result from files and stages already read by the board.

## Phase 1 — Generate a plan in both views

**Goal / observable outcome:** A Draft card starts a verifiable planning action and the developer can inspect its result.

**Dependencies:** None.

**Changes:**
1. Add planning to the typed workflow actions and validate the exact card target and input revision.
2. Open the saved-chat approval view from a Draft card. Reuse the watcher and document views for the resulting artifacts.
3. Verify the resulting ticket stage and documents after a successful turn. Show run failures in the existing transcript.
4. Add Playwright coverage and record screenshots and video for the observed behavior.

**Affected files:** `wf-agent/server/{chat-model,chat-files,chat,server}.ts`, `wf-agent/web/{main,chat}.tsx`, `wf-agent/web/style.css`, and the browser and Codex protocol test fixtures.

**Pre-change evidence:** The Playwright scenario fails waiting for the missing Generate plan button.

**Verification:** Focused browser scenario, full board suite, workflow checks, and recorded browser evidence.

**Completion criteria:**
- [x] Successful planning and the failure path pass in the browser.
- [x] Both views reflect the new stage, and both documents are visible.
- [x] Existing workflow and board checks pass.

## Final Verification

- [x] Run the full board suite and workflow validation after the final changes.
- [x] Capture the successful and blocked actions through the running board.

## Deploy Notes

The feature ships in the existing local board package and uses the installed workflow skill. Existing repositories use the same ticket folder format.
