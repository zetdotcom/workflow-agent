---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Complete locally and reopen from cards through the local workflow board.

## Current State

The completion skill defines readiness checks, local stage changes, and an explicit reopening path. Ticket card controls already use approval-bound workflow requests.

## Main Changes

Expose local completion from secondary card actions. Collect an explicit reason before requesting reopening. Authenticate the current progress and journal, then observe the completed transition and reason in the workflow files.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

completes verified local work and reopens a ticket with a recorded reason.

## Human Review Focus

A failed readiness check remains visible with the ticket in In Progress. Local completion and reopening update the status summary and progress in direct runtime tests. The CLI validator accepts the journal states only in their matching folders.
