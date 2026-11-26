---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Generate and confirm a behavior spec through the local workflow board.

## Current State

Ticket details render saved Markdown and the board already persists approval proposals. The installed wf skill requires confirmation before writing a specification.

## Main Changes

Draft in a read-only Codex turn using the structured reply protocol. Show the full Markdown and accept feedback in the action chat. Protect the exact draft and input revisions with the existing approval flow, then verify the saved specification.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

revises and confirms a full behavior spec and discards declined drafts.

## Human Review Focus

The structured turn only receives repository-reading tools. Success requires both a returned scenario draft and a receipt matching the confirmed body after the write. Revision and decline use the existing activity history.
