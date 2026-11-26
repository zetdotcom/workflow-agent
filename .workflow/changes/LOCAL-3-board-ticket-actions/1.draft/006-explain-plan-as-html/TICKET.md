---
created: 2026-11-26
updated: 2026-11-26
---

# 006 — Explain a plan as standalone HTML

## Summary

**Goal:** Give developers a visual, code-grounded explanation of a To Do ticket's implementation plan.

**User-Visible / Operational Behavior:** **Explain plan** generates a local HTML file that the developer can open from the ticket or download for offline reading.

**Scope:** Generate the explanation from the plan, brief, and relevant code using a versioned prompt and response schema. Render and track the resulting HTML.

**Acceptance Criteria:**
- [ ] A To Do ticket can generate a standalone HTML file with paired current and proposed diagrams and a concise summary of the planned change.
- [ ] The explanation uses repository source for current code excerpts, labels illustrative proposed code, and identifies what to inspect in the implementation diff when it becomes available.
- [ ] The generated file records its plan revision and prompt version. A change to either marks it outdated and offers regeneration.

**Verification Required:**
- [ ] Verify the structured reply, repository source references, diagram edges, and stale state through the generation and download interface.
- [ ] From a running board, generate and open the HTML offline, inspect the diagrams and code excerpts, and verify that revising the plan marks it outdated.

**Risk:** medium

**Dependencies:** None.

## Technical Deep-Dive

> ⚠️ VERIFY: Assumptions below are directional. Validate against actual code before implementing.

**Context:** The Codex app server accepts a turn output schema, and the existing read-only board integration exposes repository file lookup and reading.

**Known Interfaces / Constraints:** Use a read-only turn. Keep the prompt and schema together in the application source. Render validated data using the application's HTML template.

**Suggested Direction:** Store the report against a stable ticket identity with its inputs. Resolve actual source excerpts from the validated references used in the output.

**Codebase Anchors To Validate:**
- `wf-agent/server/codex.ts` (`turn/start`) and `wf-agent/server/chat-files.ts` (repository file access)
- `wf-agent/web/main.tsx` (To Do ticket documents)
- `skills/wf/references/plan-brief-template.md` and `.workflow/changes/LOCAL-3-board-ticket-actions/CONTEXT.md` (proposed prompt and report contents)

**Edge Cases / Gotchas:**
- Handle an invalid structured response, a plan that changes during generation, and source references that can no longer be resolved.
