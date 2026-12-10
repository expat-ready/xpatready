# PR comments for branch claude/busy-maxwell-91l9xj (PL-16-RELAND, PR #6041)

The gate reads only `claude-busy-maxwell-91l9xj.approve` (one line, naming the code head d5f70765a8cb02469ee9beb3db166efc3ce8ebfd; this staging-only commit is its child). This file is the reviewer's prose for people.

Fresh reviewer 3 (Opus): whole head 9ae7d5a3e5 (code e55759f470, after CI's red on the ready PR), Approve, 0 Important, 1 Nit (fixed in 668d305dbe); review `screens/PL-16-client-words/review-reland-3.md`. Then, as the tech lead asked (comment 7564038378), a diff-only round on 9ae7d5a3e5..83153fbce45089a6062f384cf07bccb09bb04e9f (j_77 test-only fix), as the reviewer wrote it:


## Round 4 (diff only, `git diff 9ae7d5a3e5..83153fbce4`; asked by the tech lead, Lead 91 on #6041, comment 7564038378)
**0 Important, 1 Nit, 0 Pre-existing.** I read only the diff. It has two commits: `668d305dbe` (records) and `83153fbce4` (test-only, `tests/journeys/j_77.ts`).
* **Records.** The PR body's N1 is fixed: line 14 now names the four suites that relied on the release's own list. My two review files are committed as written.
* **W3 (`j_77.ts:206-207`) still proves what it claims.** `/^Refused · decided /` anchors Refused at the top of the history, so it is the latest.
  `/\nApproved · decided /` requires Approved on a later line, so it is the earlier decision in the history. The database count of 2 DECISION rows is
  kept. These match the screen's IR-2a wording on CI: "Refused · decided 9 Dec 2026 · recorded by Representative (Sample) on 9 Dec 2026\nApproved ·
  decided 8 Dec 2026 · …". `web/src/runtime/case-decision.tsx` is unchanged from origin/main, so this follows main's `fbaaa22830`. The PR's own code
  is not changed. The new anchors are stricter than the old ones on order: the old suffix regexes did not check order at all.
* **DW1 (`j_77.ts:141`) is safe to silence.** Only Playwright's "Route is already handled" (the page dropped a request that was already answered) is
  left out of `routeErrs`, and every other error is still recorded. A stand-in that never ran is still caught on `:145`. There, `tabPanel.locator("[data-act='close']").waitFor({ timeout: 30_000 })`
  throws when the server's real `can` (close false) reaches the page. The DW1 NR check on `:147` also needs the stand-in's buttons to differ from the
  server's `can`. So silencing that one message cannot hide a stand-in that did not run.
* **Run on my own isolated copy** (`rv6041j77`, :4478, AI_LIVE=off, by j_77's usage line; stopped after): **77/77, exit 0**.
* **N2, Nit (the test proves less than its name says), `j_77.ts:207`.** The name says "with who recorded each", but `/recorded by Representative \(Sample\)/` is
  satisfied by one line. Fix if wanted: `(hist.match(/recorded by Representative \(Sample\)/g) ?? []).length === 2`. The line was already like this before the commit; it is not blocking.

Round count: this is the fresh reviewer's second round, a diff-only review of a push after Approve (REVIEW.md §6). The tech lead asked for it in comment 7564038378.

Reviewer: Approve 83153fbce45089a6062f384cf07bccb09bb04e9f

Builder's answer to N2 (Nit): not taken in this PR; the line predates the commit, and a further push would need another review round. Left for PL-16b or a j_77 follow-up.

Earlier rounds: fresh reviewer 1 approved 4dc4b10; fresh reviewer 2 approved 9c226e7 after Changes on 1f60321689 (`review-reland.md`, `review-reland-2.md`).


Merge queue's red (draft #6202, C3.16-5), fixed in d5f70765a8cb02469ee9beb3db166efc3ce8ebfd; fresh reviewer 3's diff-only round on 83153fbce4..d5f70765a8cb02469ee9beb3db166efc3ce8ebfd, asked by the tech lead (comment 7568003836), as the reviewer wrote it:


## Round 5 (diff only, `git diff 83153fbce4..d5f70765a8`; asked by the tech lead, Lead 91 on #6041, comment 7568003836)
**0 Important, 0 Nit, 0 Pre-existing.** I read only the diff. It has two commits: `1d2a2567cb` (records: the `.approve` line for 83153fb and PR comments)
and `d5f70765a8` (one change in `engine/runtime/case.ts:458-461`, plus the PR body's line about the merge queue's red).
* **Client words are right for this list.** `from_documents` is built only when `skipDocumentFacts` is passed. Its only caller is
  `engine/runtime/preview.ts:116`, on the client's view (`"sqr"`); the Agent view at `:118` gets no such list. So this list belongs to the same view
  whose questions now read in client words. Naming a fact the way its question reads in that view is consistent. It is also what the pack states
  (`acceptance/C3.16.test.ts:144`: "from_documents names each fact by the question's label …, as the client reads it"). The pack was not changed to fit
  the code, so this fixes the root cause in this PR (PL-16 changed the view's labels but not this list's), not just the symptom.
* **No staff view depends on form words here.** In the web app, `from_documents` is shown nowhere (`web/src` reads only `sets.sqr.fromDocuments`,
  which `preview.ts:179-186` builds separately from the Agent view; unchanged). The `mode === "sqr"` guard keeps every other mode on `q.label`.
* **`youAre(subjectOf(q.about))` and `authored: q.asked` are correct.** They use the same expression and arguments as the question's own label at
  `case.ts:467` and `:488` (`subjectId = subjectOf(q.about)`). `youAre` (`:446`) is defined before `skipped` (`:454`) runs. The household's case
  subject (role "case") reads "you", as its question does. So the C3.16-5 check (`facts.includes(qsM[0].label)`) compares like with like.
* **Run on my own isolated copy** (`GATE_B_PORT=4476 GATE_B_NAME=rv6041gb node tools/works-set.mjs --run C3.16`, the six, live AI off, US$0):
  **C3.16.test.ts 59/59, exit 0**. No copy was left running.
* Questions (outside this diff, not findings; for a later row): the two document lists now use different words. The Preview information line,
  `sets.sqr.fromDocuments` (form words, from the Agent view), differs from `questionnaire.from_documents` (client words). So
  `tests/check_c41_questionnaire_roles.ts:39-41`, which checks form words against the client's labels, is weaker than it reads. This could go with PL-16c.

**Round count (REVIEW.md §6, review-rounds.py): this is my third round as the fresh reviewer** (9ae7d5a, 83153fb, now d5f7076). I found no
`Lead allows round 3:` line on #6041 (comment 7568003836 asks for "a diff-only re-review" but has no such line). The tech lead needs to post that line,
or have a new fresh reviewer post a `Fresh reviewer:` line, or the round-limit check will refuse this round.

Reviewer: Approve d5f70765a8cb02469ee9beb3db166efc3ce8ebfd
