---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Checkpoint terminal PR delivery through the local workflow board.

## Current State

Terminal wf to-pr already prepares and publishes within a single invocation. The delivery journal carries inputs, phase evidence, and recovery state.

## Main Changes

Use shared preparation and publication steps with a durable reviewed checkpoint between them. Terminal invocation runs both steps. Publication resumes from a matching reviewed head and recorded target, preserving recorded PR evidence.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

resumes reviewed preparation and requires a second card approval to publish.

## Human Review Focus

The workflow defines separate capability checks for preparation and publication. Validator tests exercise valid reviewed checkpoints, missing reviewed commit, incorrect folder, and premature publication metadata. The browser and HTTP tests exercise restart paths through the shared journal.
