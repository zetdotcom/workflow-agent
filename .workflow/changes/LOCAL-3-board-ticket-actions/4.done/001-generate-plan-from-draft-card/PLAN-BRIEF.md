---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

A Draft ticket can be planned directly from either ticket view, and the resulting files and stage are visible in the board.

## Current State

The board shows a live view of the ticket folder and document contents. Workflow actions can already be approved in chat.

## Main Changes

Add **Generate plan** to Draft cards and open a planning proposal for the exact ticket. After approval, execute the workflow and report the observed result.

## Architecture And Data Flow

```mermaid
flowchart LR
  Card["Draft card"] --> Approval["Workflow proposal and approval"]
  Approval --> Plan["Installed planning workflow"]
  Plan --> Files["Plan, brief, and To Do folder"]
  Files --> Board["Board update"]
```

## Phase Map

1. Deliver the card action, the workflow execution, and browser coverage together.

## Important Decisions

Keep folders authoritative and verify the files before reporting plan success. Bind approval to the current planning inputs.

## Risks And Rollout

Ticket state can change between the action preview and approval. Verify the current stage and input identity before running. The board package adds the action while existing ticket documents retain their format.

## Testing Summary

Verify success, missing inputs, and retained navigation through Playwright. Capture browser evidence for both outcomes.

## Human Review Focus

Check that the card opens an approval for the correct ticket and that stage changes come from the workflow result.
