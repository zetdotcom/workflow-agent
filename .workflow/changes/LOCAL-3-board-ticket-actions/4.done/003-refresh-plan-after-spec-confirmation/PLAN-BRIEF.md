---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Refresh the plan after spec confirmation through the local workflow board.

## Current State

Spec confirmation and planning are established workflows. A plan can be present before developers confirm a behavior specification.

## Main Changes

After a confirmed spec save on a To Do ticket, invoke planning automatically within the current workflow run. Bind the plan to the exact spec digest and scenario mapping. Show a stale plan and provide a retry if generation stops.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

updates a planned ticket after spec confirmation and retries interrupted planning.

## Human Review Focus

The repository computes currentness from the spec digest and the plan's verification mapping. An interrupted update leaves the confirmed spec durable and the old plan visibly stale. A newer document revision cannot use an older plan.
