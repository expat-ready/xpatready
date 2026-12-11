# PL-19 NUMBERS-AGREE: break report (head 67f96a4f69)

Breaker, 8 Dec. Isolated copy `brk_pl19` on :4498, live AI off, US$0. While I was testing, the shared checkout moved on to
198d5a37f6 (fix round 7518d273ac) and its `web/dist` was rebuilt under my copy. So the final runs used a separate git
worktree at exactly 67f96a4f69 (API and web bundle built from that commit, stamp checked). Every finding below was seen
again on that build unless it says otherwise. The worktree has been removed.

Scope: the claim in the hand-off. The problems that block release show one number (`counts.blocking`) in four places: the Review and
release tab badge, step 5 of the setup strip, the Overview's Rules and checks tile and Review and release's first card.
The header's next step never names an item with no control, and its link lands on that place.

## Findings

**M1 (Major): after a rule is saved on the Questionnaires tab, the count does not change until reload, and the card
contradicts the list under it.** I loaded `{sample:"configured"}` and opened Outside canada (Live, 0 problems) as user-A.
On Questionnaires I chose Add a rule and saved "age at least 21" with Edit as JSON. That number has no source, so it is a
release blocker. The API now said `counts.blocking` 1 and 3 changes.
Expected: the badge, step 5, the tile and the card all say 1.
Actual (same page, no reload): no badge; step 5 "Released as Release 6"; the tile "1 rule · 0 checks · 30 warnings" (the
rule count did update, the problem count did not). The Review card said "0 draft changes; no problem blocks release"
while the list directly below showed the "has no source entry" error. A reload put everything right ("1 to fix").
Cause: the rule save invalidates `["combination", id]` but not `["combination-summary", id]`
(`web/src/pages/configuration.tsx:154`; the section toggle at :174 has the same gap). PL-19 moved the badge
(`combination.tsx:89`), the tile (`overview.tsx:23`) and the card (`review.tsx:82`) from `d.draft.problems`, which this save
does refresh, onto the summary, which it does not. So this is a regression for the badge and the tile.
Screenshot: /tmp/claude-0/s/797782446183/scratchpad/stale-after-add.png

**M2 (Major): after a rule is removed, every place keeps showing the old count, even after reload.** On the same
combination I chose Edit on that rule, then Remove.
Expected: 0 everywhere, as the Review list shows.
Actual, after reload: badge "1 to fix"; step 5 "3 changes since Release 6 · 1 problem blocks release"; tile "0 rules · 0
checks · 1 problem blocks release"; card "0 draft changes; 1 problem blocks release". To review's row said "1 problem to
fix before release of its next version (first: R-01-…: Age years)". `GET /combinations/:id` lists 0 errors. Submit
answers 400 "Nothing has changed since the released version" while the header says "3 draft changes".
Cause: the retire branch of `saveRule` writes no audit row (`api/src/studio.ts:924`), so the key of the rows cache
(`api/src/programs.ts:126`) stays the same and `counts.blocking` stays stale until some unrelated audited action. The
root cause was there before PL-19, but PL-19 now puts all four numbers (and To review) on this one cache, so they agree
on a wrong number.

**M3 (Major): the next step leads nowhere on all six pathways.** After Reset to the six, as each person:
- The expert (user-C) sees "Who can be in this application: Confirm who can apply", which links to
  `/forms?focus=people:card`. The card lands, but the only control there is "Show", and after Show it has no button at
  all (no Edit, no Confirm).
- The author (user-A) is told "Waiting for the immigration expert: Confirm who can apply (Not confirmed yet)", yet the
  author is the only person with "Show and edit", and saving the list is how it gets confirmed.

Expected: no header next step names something no page lets that person do.
Cause: the header skips only `NO_CONTROL_YET` (`engine/setup-checklist.ts:221`; `contracts/setup-checklist.ts:32`). To
review also skips `confirm_people` (`NO_SCREEN_YET`, `contracts/setup-checklist.ts:35`, used at `review-queue.ts:315`).
So the header and To review now disagree about the same step. Before PL-19 the header named the checklist page, so this
dead end did not show. Passing over step 1 now brings it to the top on every started pathway.
Screenshots: /tmp/claude-0/s/797782446183/scratchpad/people-user-C.png,
/tmp/claude-0/s/797782446183/scratchpad/people-user-A.png

**m1 (Minor): a retired pathway shows two different counts.** I retired High-wage position (DB stand-in for a release
retire, with an audit row).
Actual: no badge (`combination.tsx:128` hides it when retired), but the tile and the Review card still say "1 problem blocks
release". This was seen on the newer build; that code is the same at 67f96a4f69.
Screenshots: /tmp/claude-0/s/797782446183/scratchpad/retired-overview.png and retired-review.png in the same folder.

**m2 (Minor): when the summary request fails, two places wait forever.** I made `page.route` abort the summary.
Actual at 67f96a4f69 (read from the source; my browser run was on the newer build): the tile stays "…"
(`overview.tsx:48`) and the card stays "counting problems" (`review.tsx:82`), with no failure words. The strip does offer
Retry. The fix round 7518d273ac adds "count not loaded" and "could not be loaded" words.

## What held
- Reset to the six, all three people: 18 of 18 pathway and person pairs show the same number in all four places, equal
  to `counts.blocking` (7, 1, 1, 1, 1, 1). Forms with no field map are left out ("7 problems block release · 7 forms to
  map").
- `counts.blocking` is the same for user-A, user-B and user-C, and equals the view's errors minus `no_field_map` in the default,
  six, configured and reset-to-six states.
- Not ready: I retired the `person.date_of_birth` field, which every release reads, so all five Live pathways became Not
  ready. The four places show 24, 52, 10, 22 and 31, the same as the header's "Fix n problems: firms cannot open cases…", for
  user-A and user-B.
- Live with draft changes (configured state, plus a rule added through the API): the API and all four places say 1 after
  reload.
- To review rows say the same number ("7 problems to fix before release"). Programs cards show progress only and no
  count, so nothing there can disagree.
- No header next step names the checklist page (no "No page matches"). Every link from a next step landed on its
  `data-focus`. No page errors.
- While the summary loads slowly (6 s through `page.route`), the badge is absent, the tile shows "…", the strip says
  "Loading the setup steps…" and the card says "counting problems". No wrong number ever shows.

## Not tested
375 px and keyboard only. The cloud session restarted and the shared database server (:54329) was down afterwards. I did
not start it, because it is shared infrastructure.
