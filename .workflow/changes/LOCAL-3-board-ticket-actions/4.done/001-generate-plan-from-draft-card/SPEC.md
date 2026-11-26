---
created: 2026-11-26
updated: 2026-11-26
---

# Draft card planning

## User Stories

- A developer can take a draft ticket through planning without leaving either ticket view.

## Scenarios

### Generate a plan from a Draft card
A Draft card in either ticket view offers **Generate plan**. Approving the action runs the planning workflow for the selected ticket. When it succeeds the ticket moves to To Do, the status summary reflects the move, and the developer can open the plan and brief from ticket details.

### Planning failure stays in Draft
When planning cannot proceed, the board shows the planning error and the ticket remains in Draft.

## Protected Behaviors

- Ticket links continue to open ticket details and folder changes still update both views.
- Chat authorization applies to the selected ticket and its current inputs.
