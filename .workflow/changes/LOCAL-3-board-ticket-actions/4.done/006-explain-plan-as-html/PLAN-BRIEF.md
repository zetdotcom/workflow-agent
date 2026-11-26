---
created: 2026-11-26
updated: 2026-11-26
---

# Plan Brief

## Goal And Outcome

Explain a plan as standalone HTML through the local workflow board.

## Current State

The board renders the saved plan and brief as Markdown. Codex can read selected repository files and constrain a turn reply using outputSchema.

## Main Changes

Send a versioned prompt and schema through a read-only turn. Validate graph references and source ranges. Save the structured explanation with its plan revision and render standalone HTML with embedded diagrams and code excerpts.

## Architecture And Data Flow

The board opens the selected ticket action, the server verifies the ticket inputs, and the activity and workflow documents expose the result.

## Phase Map

1. Deliver the complete action and its browser verification.

## Testing Summary

downloads an offline explanation with diagrams, source excerpts, and revision status.

## Human Review Focus

The model supplies structure and references. The server reads current code from the repository and escapes report data into a script-free template. The HTML includes offline styling, revision and prompt metadata, and links to a recorded PR when it becomes available.
