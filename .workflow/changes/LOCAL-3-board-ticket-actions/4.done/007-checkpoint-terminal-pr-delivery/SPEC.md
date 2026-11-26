---
created: 2026-11-26
updated: 2026-11-26
---

# Checkpoint terminal PR delivery

## User Stories

- A developer can checkpoint terminal PR delivery.

## Scenarios

### Retain end-to-end terminal routing

Given an authorized terminal invocation, when preparation records the reviewed checkpoint, then the workflow continues into publication.

### Persist and validate reviewed work

Given completed verification and review, when preparation finishes, then it records the exact reviewed commit in the In Progress journal.

### Resume only the recorded publication

Given a recorded checkpoint or delivery attempt, when publication resumes, then it uses the matching reviewed work and preserves the existing PR receipt.

## Protected Behaviors

- Ticket stage reflects the workflow folder. Board navigation and other chat actions retain their behavior.
