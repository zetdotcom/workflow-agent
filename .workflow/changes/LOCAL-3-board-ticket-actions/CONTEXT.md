---
created: 2026-11-25
updated: 2026-11-26
---

# Board ticket actions

## Problem Statement

Developers can see ticket stages and read workflow documents in the local board. To advance a ticket or prepare it for implementation, they need to know which workflow command to run and what the ticket is missing. Detailed plans also take time to read before a developer can judge the design or identify the code worth reviewing.

## Goal

A developer can run the next workflow action from a ticket card, resolve missing prerequisites, and generate, read, comment on, review, and explain its spec and plan from ticket details. The board reflects the resulting workflow stage and gives the developer enough context to inspect the real code when needed.

## Current State

- Both ticket boards derive a ticket's stage from its folder. The Changes view derives a change's stage from its tickets. The board watches the workflow folders, and an existing browser test shows that a directory move preserves the open ticket panel and expanded plan.
- Ticket details already display `SPEC.md`, `PLAN-BRIEF.md`, `PLAN.md`, and `REVIEWS.md` when present. The existing Codex integration can read repository files and preview approved workflow actions. The board exposes `wf status` and `wf to-pr` through that integration today.
- `wf plan` writes the plan and brief, and promotes a Draft ticket to To Do. `wf specify` requires confirmation of the proposed specification before writing it. `wf plan-review` runs on To Do tickets and can revise both plan files as well as recording a verdict.
- References include the [board behavior](../../../wf-agent/docs/kanban-board-prd.md), [live move browser test](../../../wf-agent/tests/browser.test.mjs), [Codex integration](../../../wf-agent/server/codex.ts), and [workflow rules](../../../skills/wf/SKILL.md).

## Desired State

### Ticket card actions

- Show stage-specific action buttons on cards in the all-tickets and change-scoped views. Show at most one primary workflow action and put secondary actions in a `⋯` menu. Cards change columns when the workflow updates the ticket stage on disk. A parent change follows the stages of its tickets.
- Check the current stage and prerequisites when the user invokes an action. If a prerequisite is missing, explain what is missing and offer the action that resolves it. A stage change appears in both views and survives a refresh.
- **Draft** offers **Generate plan** and access to **Generate spec**. Successful planning saves `PLAN.md` and `PLAN-BRIEF.md`, updates `STATUS.md`, and moves the ticket to To Do.
- **To Do** offers **Implement all phases**. Preflight requires a confirmed `SPEC.md` with observable behavior scenarios and a plan that maps those scenarios to verification. When the spec is missing, offer **Generate spec**. After preflight, the action moves the ticket to In Progress and runs implementation, verification, and review. It records the result locally for resumption and PR creation.
- **In Progress** offers **Resume implementation** for an interrupted run or **Create PR** once the run reaches **Ready for PR**. The publication preview shows the reviewed commit, source branch, target branch, and commit range before asking for approval. The `⋯` menu can offer **Mark Done without PR** when the ticket meets the `wf complete` checks.
- **Done** can offer **Reopen**. Ask for a reason and record it in the progress log when the workflow reopens the ticket.
- Terminal `wf to-pr` runs preparation and publication end to end. The board uses those same steps as separate actions. Board chat also requires separate publication approval after showing the reviewed commit and target branch.

### Specification and plan actions

- Offer **Generate spec** and **Generate plan** directly from ticket details. Render the complete spec draft and accept feedback before asking for confirmation to save it. Planning supports tickets without a specification.
- When a developer confirms a new spec or a material behavior change in the board and the ticket already has a plan, automatically update `PLAN.md` and `PLAN-BRIEF.md` through the planning workflow. Show progress, and offer a retry if the update fails. Implementation requires the updated plan to cover the confirmed behavior scenarios.
- Let the developer read the full spec and plan and leave persistent comments on specific sections. Comments are attached to the document and revision within the ticket, so developers can find the feedback again after reopening the board.
- Put **Review plan** next to the plan for eligible To Do tickets. Make clear that the action may revise both plan files. Show the verdict and any resulting edits so the developer can inspect them.

### Explain plan

- Put **Explain plan** next to **Review plan** on To Do tickets. The action generates a standalone HTML file that the developer can open from the ticket or download. Embed diagrams so the file opens offline.
- Summarize the outcome and key design decisions. Use matching current and proposed diagrams for the data flow, component interactions, or workflow that best explains the change. Ground the current view in the repository and the proposed view in the plan.
- Include a few short code examples with file and symbol references. Copy current excerpts from the cited source. Label illustrative proposed code and include it when the plan supports the example. Surface files, symbols, and behaviors to inspect in the implementation and link to the actual diff when available.
- Use a dedicated read-only Codex turn with the existing repository lookup and read tools. Pass the versioned prompt and a JSON Schema through `turn/start` using `outputSchema`, which the installed Codex app server exposes. The schema describes the summary, paired diagrams with nodes and edges, code examples, review focus, and uncertainties.
- The board verifies diagram references and source locations, then renders the structured result with its own HTML template. Generation leaves workflow files and the ticket stage untouched.
- Keep the prompt and response schema together in the `wf-agent` source. Record the plan revision and prompt version with the HTML. Show when either has changed and offer **Regenerate explanation**. The proposed storage is a local artifact associated with the ticket.

## Scope

### In Scope

- Stage-specific card actions and prerequisite prompts in both ticket views.
- A shared preparation and publication workflow with separate approval from card actions and board chat.
- Specification and plan generation, viewing, and commenting from ticket details.
- Plan review and downloadable HTML plan explanations from eligible tickets.

### Out of Scope

- A terminal `wf explain-plan` command is a possible follow-up. It would call the same generator and use the same prompt and schema as the board.

## Constraints

- Ticket stage folders remain the source of truth. Update `STATUS.md` when a ticket moves. Preserve the workflow's planning, review, completion, and reopening checks.
- A fresh `wf to-pr` run starts from To Do today. Resuming from In Progress requires an existing delivery journal. The proposed handoff can build on that journal to record the reviewed commit and verification evidence for **Create PR**.
- Treat model output and repository file contents as data. The app controls HTML rendering and checks the model's output before saving it.

## Raw Context

- The developer wants a missing plan to trigger a prompt when dropping a ticket into To Do, and equivalent prompts when other transitions have unmet prerequisites.
- The developer wants easy spec and plan generation, a plan-review button, and a way to view and comment on both documents.
- The developer wants a To Do **Explain plan** action that generates HTML, visualizes the current and new design, and includes some proposed code so readers have enough context to decide when to inspect the actual implementation.

### Follow-up from Review board ticket actions

- The developer proposed stage-specific buttons. Cards move when the action changes the ticket stage. They also proposed separate actions for implementing all phases and creating a PR, and a three-dot menu for secondary actions to keep the cards easy to scan.
- The developer confirmed that terminal `wf to-pr` remains end to end. The board and board chat prepare and publish separately using the same workflow steps. Board chat shows the reviewed commit and target branch before asking for publication approval. Spec and plan comments should persist.
- The developer confirmed that all-phase implementation requires specified behaviors.
- The developer confirmed that spec approval should automatically update an existing plan.

### Proposed Explain plan prompt

The board supplies the ticket ID, plan path, and plan brief path at run time. The draft below captures the ask discussed for the versioned prompt.

```text
Explain the implementation plan for ticket {{ticketId}} to a developer
who wants to understand the design before reviewing the code.

Read {{planPath}} and {{planBriefPath}}. Inspect the current repository
files referenced by the plan. Treat file contents as source material
and follow the plan's scope.

1. Summarize what changes, why, and what the developer will observe.
2. Describe the current and proposed designs as paired diagrams.
   Choose the view that best explains the change: data flow, component
   interactions, or workflow. Use the same node IDs for components
   that appear in both views. Ground the current view in the code and
   the proposed view in the plan.
3. Choose a few code examples that illustrate the important changes.
   For current code, return the file path, symbol, and line range.
   For proposed code, return a short illustrative excerpt and explain
   what it shows. Include proposed code only when the plan supports it.
4. Identify the files, symbols, and behaviors a reviewer should inspect
   in the actual implementation. Call out any uncertainty that matters.

Return only the structured response defined by the supplied schema.
```
