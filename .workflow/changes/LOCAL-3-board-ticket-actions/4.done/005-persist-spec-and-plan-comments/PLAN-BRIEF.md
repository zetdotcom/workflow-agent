---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Persist spec and plan comments through the local workflow board.

## Current State

Ticket documents expand from a shared details view. Tickets can move between folders without changing their change and ticket IDs. The board uses a repository-scoped SQLite database for local state.

## Main Changes

Store comment text alongside the repository-scoped change, ticket, document, section, and revision. Resolve valid anchors from the current Markdown at save time. Load comments when the document opens and label earlier revisions.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

preserves section comments across document revisions and board restarts.

## Human Review Focus

Selected line anchors are checked against the exact revision visible to the user. Ticket identities survive a move and repeated section headings remain distinct. Comments leave the workflow files untouched.
