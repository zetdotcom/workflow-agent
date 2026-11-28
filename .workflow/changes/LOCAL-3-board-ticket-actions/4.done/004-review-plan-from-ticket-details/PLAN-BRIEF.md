---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Review a plan from ticket details through the local workflow board.

## Current State

The plan and brief already open from ticket details. The plan review workflow writes a verdict in REVIEWS.md and may change both plans.

## Main Changes

Expose a To Do review action through the same approval path as planning. Bind it to the current documents and verify a new review verdict. Identify both updated files and show the recorded blocker when review cannot continue.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

reviews a To Do plan and displays its verdict and revised documents.

## Human Review Focus

A review is only offered for To Do tickets with both plan documents. The workflow result distinguishes blocked and revised verdicts and determines the changed files from their actual contents.
