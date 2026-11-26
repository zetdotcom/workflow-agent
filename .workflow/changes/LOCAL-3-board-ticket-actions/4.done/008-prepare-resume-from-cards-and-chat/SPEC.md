---
created: 2026-11-26
updated: 2026-11-26
---

# Prepare and resume implementation from cards and chat

## User Stories

- A developer can prepare and resume implementation from cards and chat.

## Scenarios

### Offer spec and plan prerequisites

Given an unconfirmed or stale spec, when the developer views the To Do card or requests preparation, then the board identifies or offers the corrective action.

### Resume interrupted local preparation

Given an interrupted implementation, when the developer resumes from the In Progress card, then it continues from the journal and records reviewed work.

### Stop at Ready for PR

Given approved preparation, when verification and review complete, then the board shows the reviewed commit and a separate Create PR action.

## Protected Behaviors

- Ticket stage reflects the workflow folder. Board navigation and other chat actions retain their behavior.
