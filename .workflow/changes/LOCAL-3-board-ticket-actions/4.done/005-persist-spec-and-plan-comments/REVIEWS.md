---
created: 2026-11-26
updated: 2026-11-26
---

# Reviews

### Implementation Review — 2026-11-26

**Verdict:** approved

**Files reviewed:** `wf-agent/{server/{model,repository,chat-store,chat,server}.ts,web/{main,ticket-comments}.tsx,web/style.css}` and the browser test.

**Findings:** Selected line anchors are checked against the exact revision visible to the user. Ticket identities survive a move and repeated section headings remain distinct. Comments leave the workflow files untouched.

**Acceptance And Specification Check:**
- [x] Comment on a spec and plan. Add comments to a selected section in both files, with the current revision visible.
- [x] Read older feedback after a revision. Update the plan, then observe the existing comment under its earlier revision and original section.
- [x] Read feedback after moving or restarting. Move the ticket to In Progress, reload, and restart the board. Existing spec and plan comments remain visible.
- [x] Existing navigation, board refresh, and chat tests passed.

**Action items:** None.
