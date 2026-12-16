Title: screens: R1.80 CONFLICT-PLAIN-WORDS — the conflict check says "Other parties on cases are not searched." with no build talk (QA-1363)

No migration, no schema, no money or permission change. No shared contract changed (the API's `scope` field keeps its shape; only its words change).

## Explainer
What changed: the conflict-of-interest check's scope line, shown under the matches on a prospect, now reads "Other parties on cases are not searched." instead of "Other parties on cases are not searched yet (the case side's party search is not connected)."
Why: QA-1363 (Major, on Film 1's path): the old line told a firm's user about our build ("not connected"), which an investor must not see. What was not searched is now said as a plain fact true for any firm.
What could break: nothing else reads the sentence; the panel draws the server's words as they come (`conflict-panel.tsx`, not changed here, open drafts https://github.com/expat-ready/xpatready/pull/7005 and https://github.com/expat-ready/xpatready/pull/7369 change it).

## What and why
Lead 3's re-cut (16 Dec 16:47 IST): the wording comes from the API, `api/src/front-office/compliance/conflict/service.ts:39` (`NOT_SEARCHED`), not the panel. This PR changes that constant and its comment, the FO-13c check's line that reads it, and adds the row's own check.

Plan (done):
1. `service.ts`: `NOT_SEARCHED = "Other parties on cases are not searched."`; the file's header comment says the same.
2. `tests/check_fo13c_conflict.ts`: its "without the case side's port" case also pins the new sentence.
3. New `tests/check_conflict_plain_words.ts`: one scratch database with every migration, the Sample firms and the front-office seed; a check (preview) and the list run on a Sample prospect of the Sample firm with the service as the app wires it today (no case-side party search); both scope lines are read: they name other parties on cases, hold none of "connect", "port", "build", "CS-", "not wired" or "yet", and equal the new sentence.

## Done when
`tests/check_conflict_plain_words.ts` runs a check on the Sample firm and reads the scope words: no "connected", "port", "build", "CS-" or "not wired" wording (exit 0), and `check_fo13c_conflict.ts` passes with the new sentence. Met: see Checks.
Stop after 3 tries (used 1).

## Mutation
Restored the old sentence in `service.ts`: `check_conflict_plain_words.ts` failed (2 passed, 3 failed, exit 1: both scope lines hold build talk, and the sentence differs). Restored the new one: exit 0.

## Checks
* `tsx studio/tests/check_conflict_plain_words.ts`: 5 passed, 0 failed, exit 0.
* `tsx studio/tests/check_fo13c_conflict.ts`: 46 passed, 0 failed, exit 0.
* Mutation as above: exit 1.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0.
* `run-suites.sh --changed` selects ALL for this change set, so (per `/next` §4) only the touched files' suites ran here; the PR's GitHub check runs the rest.
* Reviewer round 1 on 10fcfefd5b: Approve, 0 Important; the reviewer also ran `check_fo13s_conflict_browser.ts` on an isolated copy (:4446): 41/41 passed, the sentence reads well under the dialog's "Searches past and current clients…" line and under the page's "Cleared: …" line. Journey score 8.5/10 (scripted journeys only). Record: `screens/CONFLICT-PLAIN-WORDS/review.md`.

## Review answers (round 1)
* Nit, `service.ts:40` "Other parties on cases" could name sponsors, employers and family members: not taken. The brief's own example is this sentence, and naming the kinds of party would add domain words no requirement here gives (AGENTS rule 4).
* Pre-existing, `gate.ts:18` (`REQUIRED`) still shows "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)" in the panel before the first check: outside this row's touch list; put as a question below.

Duplicate check: the brief's read of origin/main 9ffecf842b at 16:47 IST (no open PR touches `service.ts`); searched again on 9ffecf842b: `BACKLOG.md`, `qa/BUGS.md` (QA-1363), `main`'s code (`NOT_SEARCHED` is defined and read only in `service.ts` and `check_fo13c_conflict.ts`; the browser check `check_fo13s_conflict_browser.ts` does not read the sentence); none.

Task spec: `task-spec.py CONFLICT-PLAIN-WORDS` answers "no row CONFLICT-PLAIN-WORDS" on this copy of `BACKLOG.md`, so this PR is built from the Lead's brief (in "Done when" above).

Docs read: none (no new library API).

Cost: US$0. Context share: about 15%.

## On the demo
At :4400, open a prospect's conflict check: under the matches the line reads "Other parties on cases are not searched."

## Questions
* For the tech lead: the reviewer notes QA-1363's other half, the legal tag in `gate.ts:18`'s `REQUIRED` line shown before the first check. Recommendation: a separate small row for it after https://github.com/expat-ready/xpatready/pull/7005 and https://github.com/expat-ready/xpatready/pull/7369, and QA-1363 stays open with this half marked done.
* For the tech lead: the old sentence is still quoted in records (`BACKLOG.md`, `qa/BUGS.md`, `design/lead-b-briefs/FO-13c.md`, `screens/FO-13s2-conflict/concept.md` and `challenge.md`, two qa reports). They are history or records outside this row's touch list, so this PR leaves them. Recommendation: the concept's copy line moves to the new sentence at the Lead's next records pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpZLMAmmzq2dHvfE8m
