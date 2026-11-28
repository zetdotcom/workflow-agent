---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Publish reviewed work from cards and chat through the local workflow board.

## Current State

Preparation produces an In Progress journal with the reviewed Git commit. Card actions and board chat share the approval mechanism.

## Main Changes

Resolve the delivery remote and target for the preview. Bind approval to the current reviewed commit, target branch and commit, and approved input identities. Use the shared publication step and require a matching Done receipt before displaying the link.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

resumes reviewed preparation and requires a second card approval to publish.

## Human Review Focus

Separate approvals are exercised in both interfaces. A changed target invalidates the proposal. Retrying a recorded publication retains the existing destination and fixture PR; an assistant claim without a receipt is rejected.
