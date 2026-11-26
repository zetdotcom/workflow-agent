---
created: 2026-11-26
updated: 2026-11-26
---

# Complete locally and reopen from cards

## User Stories

- A developer can complete locally and reopen from cards.

## Scenarios

### Block unverified local completion

Given missing verification evidence, when local completion is approved, then the blocker is shown and the current stage is preserved.

### Mark verified work Done locally

Given a verified In Progress ticket, when Mark Done without PR is approved, then the card moves to Done and the status records local completion.

### Reopen with a recorded reason

Given a Done ticket, when a developer supplies and approves a reopening reason, then the progress log records that reason and both views show the In Progress ticket.

## Protected Behaviors

- Ticket stage reflects the workflow folder. Board navigation and other chat actions retain their behavior.
