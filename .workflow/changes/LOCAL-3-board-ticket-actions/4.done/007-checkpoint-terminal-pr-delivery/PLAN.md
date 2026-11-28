---
created: 2026-11-26
updated: 2026-11-26
---

# Implementation Plan

## Validated Assumptions

Terminal wf to-pr already prepares and publishes within a single invocation. The delivery journal carries inputs, phase evidence, and recovery state.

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
| Retain end-to-end terminal routing | Terminal skill contract | The distribution checks verify that terminal wf to-pr runs both shared steps in sequence. | 1 |
| Persist and validate reviewed work | Running board | Given completed verification and review, when preparation finishes, then it records the exact reviewed commit in the In Progress journal. | 1 |
| Resume only the recorded publication | Running board | Given a recorded checkpoint or delivery attempt, when publication resumes, then it uses the matching reviewed work and preserves the existing PR receipt. | 1 |
| Existing board behavior | Full board suite | Existing navigation, stage moves, and chat requests pass. | 1 |

## Approach Summary

Use shared preparation and publication steps with a durable reviewed checkpoint between them. Terminal invocation runs both steps. Publication resumes from a matching reviewed head and recorded target, preserving recorded PR evidence.

## Phase 1 — Deliver the ticket action

Implement the full behavior through the board, HTTP interface, and workflow evidence. Add Playwright coverage through the normal launcher.

**Affected files:** `skills/wf/SKILL.md`, `skills/wf/references/to-pr{,-template}.md`, `skills/wf/scripts/validate-workflow.sh`, shell contract tests, and the board journal consumers.

**Verification:** Run the focused Playwright scenario, full board tests, and workflow checks.

**Completion criteria:**
- [x] Terminal routing and checkpoint states pass the workflow contract and validator tests. The shared handoff and resume have observed browser and HTTP evidence.
- [x] Full board and metadata checks pass.

## Final Verification

- [x] Capture screenshots and video through the running board.
- [x] Run final repository checks.

## Deploy Notes

Ship through the existing board package. The stored workflow artifacts keep their standard Markdown format.
