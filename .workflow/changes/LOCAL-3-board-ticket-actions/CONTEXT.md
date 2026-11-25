---
created: 2026-11-25
updated: 2026-11-25
---

# Board ticket actions

## Problem Statement

Developers can see ticket stages and read workflow documents in the local board. To advance a ticket or prepare it for implementation, they need to know which workflow command to run and what the ticket is missing. Detailed plans also take time to read before a developer can judge the design or identify the code worth reviewing.

## Goal

A developer can move a ticket from the board, act on missing prerequisites, and generate, read, comment on, review, and explain its spec and plan from ticket details. The board follows the workflow lifecycle and gives the developer enough context to inspect the real code when needed.

## Current State

- Both ticket boards derive a ticket's stage from its folder. The Changes view derives a change's stage from its tickets. The board watches the workflow folders, and an existing browser test shows that a directory move preserves the open ticket panel and expanded plan.
- Ticket details already display `SPEC.md`, `PLAN-BRIEF.md`, `PLAN.md`, and `REVIEWS.md` when present. The existing Codex integration can read repository files and preview approved workflow actions. The board exposes `wf status` and `wf to-pr` through that integration today.
- `wf plan` writes the plan and brief, and promotes a Draft ticket to To Do. `wf specify` requires confirmation of the proposed specification before writing it. `wf plan-review` runs on To Do tickets and can revise both plan files as well as recording a verdict.
- References include the [board behavior](../../../wf-agent/docs/kanban-board-prd.md), [live move browser test](../../../wf-agent/tests/browser.test.mjs), [Codex integration](../../../wf-agent/server/codex.ts), and [workflow rules](../../../skills/wf/SKILL.md).

## Desired State

### Moving tickets

- The proposed first scope is cross-column moves for ticket cards in the all-tickets and change-scoped views. A parent change follows the stages of its tickets.
- A drop requests a valid workflow transition. When a prerequisite is missing, the ticket stays where it is and the board explains the blocker and offers a relevant action. Canceling the prompt leaves the ticket where it was.
- Dropping into **To Do** without a complete plan offers **Generate plan**. On success, a Draft ticket moves to To Do through the existing planning workflow, which saves `PLAN.md` and `PLAN-BRIEF.md` and updates `STATUS.md`.
- Moving into **In Progress** checks plan readiness, dependencies, and blocked plan reviews under the existing workflow rules. Moving into **Done** checks completion evidence and uses `wf complete` when the ticket is ready. Reopening a Done ticket asks for a reason and records it in the progress log.
- A successful transition is visible in both views and survives a refresh. The board uses the current workflow state when applying the requested move, including when another process has moved the ticket in the meantime.

### Specification and plan actions

- Offer **Generate spec** and **Generate plan** directly from ticket details. Render the complete spec draft and accept feedback before asking for confirmation to save it. A specification remains optional under the existing workflow rules.
- Let the developer read the full spec and plan and comment on a specific section. The location and persistence of comments are open product decisions.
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

- Workflow-aware cross-column drag for ticket cards, with prerequisite prompts.
- Specification and plan generation, viewing, and commenting from ticket details.
- Plan review and downloadable HTML plan explanations from eligible tickets.

### Out of Scope

- The proposed scope excludes reordering within a column and dragging a parent change card directly.
- A terminal `wf explain-plan` command is a possible follow-up. It would call the same generator and use the same prompt and schema as the board.

## Constraints

- Ticket stage folders remain the source of truth. Update `STATUS.md` when a ticket moves. Preserve the workflow's planning, review, completion, and reopening checks.
- A fresh `wf to-pr` run starts from To Do. Resuming from In Progress requires an existing delivery journal. Design the In Progress interaction with that distinction in mind.
- Treat model output and repository file contents as data. The app controls HTML rendering and checks the model's output before saving it.

## Open Questions

- Does a valid drop into In Progress only move the ticket, or offer to start implementation or PR delivery? Which backward drops should the board support beyond reopening Done?
- Should comments live in Codex chat, persist on the document, or persist on the document with an option to send them to Codex?
- Confirm the proposed drag scope of ticket cards moving across columns in both ticket views.

## Raw Context

- The developer wants a missing plan to trigger a prompt when dropping a ticket into To Do, and equivalent prompts when other transitions have unmet prerequisites.
- The developer wants easy spec and plan generation, a plan-review button, and a way to view and comment on both documents.
- The developer wants a To Do **Explain plan** action that generates HTML, visualizes the current and new design, and includes some proposed code so readers have enough context to decide when to inspect the actual implementation.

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
