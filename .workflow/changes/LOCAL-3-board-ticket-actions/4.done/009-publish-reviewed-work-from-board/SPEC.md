---
created: 2026-11-26
updated: 2026-11-26
---

# Publish reviewed work from cards and chat

## User Stories

- A developer can publish reviewed work from cards and chat.

## Scenarios

### Preview and decline publication

Given Ready for PR, when the developer opens Create PR, then the exact reviewed commit, target branch, and commit range are visible. Declining leaves the work in In Progress.

### Approve from board chat

Given a request to take a ticket to PR from chat, when preparation finishes, then chat requests separate approval showing the reviewed commit and target.

### Retry publication and record delivery

Given a separately approved publication interrupted after the receipt is written, when the developer retries, then the existing PR is reused and the ticket moves to Done after the receipt is validated.

## Protected Behaviors

- Ticket stage reflects the workflow folder. Board navigation and other chat actions retain their behavior.
