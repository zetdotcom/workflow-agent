# LOCAL-3 Browser and Workflow Evidence

The Playwright scenarios use Chromium against the built board launched in disposable repositories. The repository's Codex protocol peer uses deterministic planning and publication responses so the runs can verify the application, local Git state, and workflow receipts without creating remote PRs.

| Ticket | Screenshots | Video |
| --- | --- | --- |
| 001 Generate plan | [To Do card](evidence/001/001-plan-generated.png), [plan documents](evidence/001/001-plan-documents.png), [blocked run](evidence/001/001-plan-blocked.png) | [Planning](evidence/001/001-generate-plan.webm) |
| 002 Confirm behavior spec | [Draft confirmation](evidence/002-004/002-spec-confirmation.png), [saved spec](evidence/002-004/002-saved-spec.png) | [Draft, revise, and confirm](evidence/002-004/002-confirm-spec.webm) |
| 003 Reconcile plan automatically | [Plan update](evidence/003/003-plan-updated.png), [material behavior revision](evidence/003/003-plan-updated-after-revision.png), [retry](evidence/003/003-plan-retry-available.png) | [Automatic update and retry](evidence/003/003-spec-plan-reconciliation.webm) |
| 004 Review plan | [Verdict and edits](evidence/002-004/004-plan-review.png), [blocked review](evidence/002-004/004-review-blocked.png) | [Plan review](evidence/002-004/004-plan-review.webm) |
| 005 Persistent comments | [Current revision](evidence/005/005-plan-comment.png), [earlier revision](evidence/005/005-comment-earlier-revision.png) | [Save, revise, and reload](evidence/005/005-persistent-comments.webm) |
| 006 Explain plan | [Offline diagrams](evidence/006/006-explanation-offline.png), [current and proposed code](evidence/006/006-explanation-code.png), [outdated status](evidence/006/006-explanation-outdated.png) | [Generate, download, and read offline](evidence/006/006-explain-plan.webm) |
| 007–008 Reviewed checkpoint | [Resume implementation](evidence/007-010/008-resume-implementation.png), [Ready for PR](evidence/007-010/008-ready-for-pr.png), [workflow and sandbox verification](evidence/007-010/007-checkpoint-verification.txt) | [Preparation and resume](evidence/007-010/008-009-prepare-and-publish.webm) |
| 009 Separate PR approval | [Card preview](evidence/007-010/009-publication-preview.png), [chat preview](evidence/007-010/009-chat-publication-preview.png), [retry](evidence/007-010/009-publication-retry.png), [Done](evidence/007-010/009-published-ticket.png) | [Card publication and retry](evidence/007-010/008-009-prepare-and-publish.webm), [chat approval](evidence/007-010/009-chat-approval.webm) |
| 010 Local completion and reopening | [Local Done](evidence/007-010/010-local-completed.png), [reopening reason](evidence/007-010/010-reopen-reason.png), [In Progress](evidence/007-010/010-ticket-reopened.png) | [Complete and reopen](evidence/007-010/010-local-completion-and-reopen.webm) |

## Reproduce

From the repository root:

```sh
bash scripts/verify.sh
bash ~/.agents/skills/wf/scripts/validate-workflow.sh "$PWD"
WF_EVIDENCE_DIR="/path/to/evidence" npm test --prefix wf-agent
```

The native macOS Codex sandbox probe used a disposable local Git repository, an explicit writable Git metadata root, and disabled direct network access. The probe verified local commit capability for preparation.
