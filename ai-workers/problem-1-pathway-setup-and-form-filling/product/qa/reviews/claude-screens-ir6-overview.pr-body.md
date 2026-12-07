Title: records: IR-6 concept — the case page, Overview first (title in words, readiness ring, next step and deadline; a sticky in-page index)

**IR-6 concept (investor-ready fix 6, audit screens 8 and 10), screens lane, second track: records only.** Asked by Lead 44 through the founder desk, 7 Dec. Live AI off, US$0, no app code, no migration. This PR stays unlabelled until the Lead labels it.

## Explainer
What changed: `screens/IR-6/concept.md` designs the case page with an Overview first (the case's title in words with its number small, a readiness ring from the server's figure, the next step with one button, the nearest deadline), then a sticky in-page index (Overview · People · Documents · Forms · Review · Submission · Fees · Tasks · Notes · Agent view), with notes moved off the top. `screens/IR-6/design/board.html` draws it on Sample data. `screens/IR-6/challenge.md` is a fresh challenger's verdict.
Why: the case page is about 17,500 px tall at 1440 px and starts with an empty note box (`design/investor-ready-audit-2026-12-07.md` §2 cross-app 6, screen 8 item 4).
What could break: nothing: records only.

## Duplicate check
Duplicate check: searched BACKLOG*.md (no IR- row), open PRs (34, file lists via gh api, 7 Dec 06:5x IST), origin/main 4c63099bf67eb26fbdacd53d887d2563356cdb1b's `web/src/runtime/`; none. Draft #5518 (QA-896) edits `cases.tsx` in `CaseList` only; the build PR asks for the baton or waits (concept §8).

## Done when
* `screens/IR-6/concept.md` and `challenge.md` (a challenger's verdict) are on this branch and merge as records: the merge is the check.
* concept §8 names the build PR's touch list (case page files only) and shows no overlap with IR-5 (`filing-changes.tsx`, person rows under People and filings).
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
Docs read: none (no new library API)
