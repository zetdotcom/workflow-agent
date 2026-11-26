---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Prepare and resume implementation from cards and chat through the local workflow board.

## Current State

The board shows Git workflow stages and stores approval-bound actions. The shared journal identifies the current reviewed state.

## Main Changes

Use separate preparation requests from the card and chat. Validate named scenario coverage and the plan version before starting. Enable local workspace and Git metadata writes while disabling direct network and publisher integrations. Show the run and verified checkpoint from actual workflow files.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

resumes reviewed preparation and requires a second card approval to publish.

## Human Review Focus

The preflight binds the input spec, plan, branch, and phase journal. The actual Codex sandbox using the production mode and an explicit Git metadata root created a local test commit. Preparation receipt validates the journal and current Git head before showing Ready for PR.
