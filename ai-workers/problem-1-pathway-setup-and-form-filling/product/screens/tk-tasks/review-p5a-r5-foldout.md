# Review: PR #4815 (R1.75 p5a), push after Approve: closed-tasks fold-out

Diff only (P-293, a push after Approve is a diff-only round): `git diff c4fa674e7550cfd01e7ffb61fbf8a6d3756f0f2c..969cb283326b9bf54e0e73fbbff64fedbfc56c1f`, one file:
`prototype/studio/web/src/modules/platform/tasks/tasks-panel.tsx`. No browser suite run, no code edited, US$0.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## The FoldOut use (BK-2, the one shared fold-out)
- `tasks-panel.tsx:88` `<FoldOut className="mt-1 border-t border-border py-2" data-record-tasks-closed summaryClassName="text-sm text-text-muted" summary={`Done and cancelled (${closed.length})`}>`.
- Same classes: the outer `details` keeps `mt-1 border-t border-border py-2`; the summary keeps `text-sm text-text-muted`, and `cursor-pointer` comes from FoldOut (`fold-out.tsx`, `cn("cursor-pointer", summaryClassName)`).
- `data-record-tasks-closed` still reaches the `<details>` through `...rest`. FoldOut also adds `data-fold`, which hides the native marker and turns the arrow (`styles/index.css:31-33`).
- The summary text is unchanged. The arrow is an `aria-hidden` SVG with no text, so the summary's text content and accessible name stay "Done and cancelled (n)".
- The arrow is added as BK-2 wants: it points right when closed and down when open, in the summary's muted colour.
- Accessible: it is still a native `<details>/<summary>`, so it is reached by Tab, opened by Enter or Space, and read out as expanded or collapsed. The inner list keeps `aria-label="Done and cancelled tasks"`.
- No test or acceptance script selects on `data-record-tasks-closed` or on the summary text (grep over `tests/` and `acceptance/`), so no selector broke.

## The one-off TK7-1 failure (`tests/check_tk7_record_tasks_browser.ts:101-123`)
This change is not a plausible cause. TK7-1 runs on a fresh lead `L1` that has no done or cancelled tasks, so `closed.length` is 0 and the fold-out never renders during TK7-1.
- `inPanel` counts `[data-record-task]` rows by title. The new task is open, so it sits in the open list and not in the fold-out.
- `focusOnNew`, `inMine` and the DB row do not touch this markup.

TK7-1 is the first browser step on a freshly started copy. It has the tightest cold-start waits: 300 ms and 1200 ms fixed sleeps, a 5 s focus wait, a 15 s My Tasks wait, and a 60 s first `/tasks` load. A cold-start timing flake fits a failure on the first run that passed twice on re-runs. The run kept no detail object, so this is inferred and not proved. If it comes back, the `{ inPanel, focusOnNew, inMine, … }` detail line will name the step. That is out of this diff's scope.

## Journey score
No journey run for this push: it is a one-element markup swap with no change in behaviour, and the brief says to spend nothing. The p5a journey score from the earlier round still stands.

**Verdict: Approve**

Reviewer: Approve 969cb283326b9bf54e0e73fbbff64fedbfc56c1f
