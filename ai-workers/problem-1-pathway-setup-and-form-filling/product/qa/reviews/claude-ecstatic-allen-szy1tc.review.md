# Review: claude/ecstatic-allen-szy1tc, round 1 (j_114, R1.114 gate A walk by screens; tests only)

Reviewed commit: cf0ee285df61054d9946474a7c532c66585b46fe (diff `git diff origin/main...cf0ee285df`: `tests/journeys/j_114.ts` +197, its pr-body +41; no app code). Reviewer context: fresh, did not write it. Not a risky PR (REVIEW.md §5: no money, permissions code, schema, CI or merge rules touched).

**2 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `node studio/tests/journeys/walk.mjs j_114 <empty scratch dir>` from `prototype/`, port 4483 checked free first (nothing answering, no listener), never :4400, live AI off, US$0: **13/13 PASS, exit 0** (5 Dec, about 16:56-17:02 UTC; banner end 17:00:00Z, the walk waited 165 s; 4 traces and 37 step screenshots; the copy stopped, :4483 free after). One local run, not two: the builder's two runs plus mine give three passes; a GitHub-runner run is still to come from walks.yml.
* Header parse: walk.mjs's `copyOf` regex on j_114's header gives `j114`, `4483`, `--ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`: walk.mjs starts and stops the copy correctly.
* Mutation (end time ignored) not re-run: it needs an app-code edit, which this brief forbids. I read the code path instead: with `endAt: { gt: now }` dropped from `FirmBanner.showing()` (`api/src/platform/banner/service.ts:197`), `firmRead` at j_114.ts:197 and :222 returns a banner, so W3 and W4 fail on their API clauses whatever the UI settle; the builder's 11/13 is consistent with that.

## What holds
* Labels match assertions in W1, W2 (scheduled not shown before its start), W4 and W5: each word of those labels is backed by a condition in the same `ok(...)` (menu entry absent, `COPY.notYours` exact, 403 `MISSING_PERMISSION` + detail, one REFUSED line, `plat_banner` count unchanged; End now's one ALLOWED end line and `/tasks` URL).
* W4's "next page shows no bar" is a real test of review I1 on PF-114 part 2 (`platform-banner.tsx` re-reads on a path change): if that re-read were removed, the cached bar would still be drawn on Tasks at once and `nextPage === 0` fails.
* W3's open-page clause is a real test of the component's end timer (`platform-banner.tsx`, read at `endAt + 1 s`): without it the next read is the 5-minute interval, after j_114's `end + 8 s` count.
* Minute time boxes: `box()` floors to the minute; start floors into the past ("a start in the past means now", `COPY.startHint`), end lands 2:00-3:00 after `t0`, checked at :169. Banner 3 (`t3 .. t3+10 min`) cannot overlap banner B (`t0+20 min`) unless W1-W3 take over 6 minutes. Browser zone pinned to UTC (:117), so the boxes mean UTC.
* Same shape as j_113/j_115 (header, `recorder`, `client`, `api`, refuse :4400 and `xr_studio_demo`, `try/finally`), set-up as `check_pf114_banner*` (stand-in sessions, Sample staff seeded, firm token in sessionStorage).
* AGENTS.md: no personal names (roles and `owner.j114@expatready.example.com`); every message labelled Sample; US$0. Judgement rule 12 (every file in the diff belongs to the row): yes, two files.

## Findings
1. **Important: the walk's "Done when" is not the CAPABILITIES row, and the left-out clause is not named.** `j_114.ts:5-6` says "Done when (CAPABILITIES R1.114): ... End now removes it; a non-permitted person is refused in words", but `product/qa/CAPABILITIES.md:243` reads "Our staff publish one EN/FR banner with a start and end; firm users see it only in that window **and can dismiss it**". No step presses Dismiss (the bar carries it: `data-platform-banner-dismiss`, visible in my run's `w2-firm-fr-1440.png`), yet the PR body says `Completes: R1.114` and "Questions: none" (REVIEW.md §1, P-582: left-out work is named under Questions). qa reads this walk for gate A of R1.114, so it would be read as proving a clause it never walks. Bug class: claim exceeds proof (misquoted done-when). Fix: quote the row word for word (as j_113 does); then either walk Dismiss (a firm user presses it, the bar leaves, a reload and the other context keep it gone, one `plat_banner_dismissal` row) or name "dismiss is not walked here; `check_pf114_banner_browser.ts` covers it" under Questions in the PR body so the Lead adds the row.
2. **Important: a swallowed wait before W3's open-page assertion lets it pass without ever seeing the bar.** `j_114.ts:190` reloads `/home` and `.catch(() => {})`s the bar's wait; nothing then records that the bar is on that page or that the end is still ahead. If this reload lands after the end (the end box can be only 2:00 after `t0`, and W1+W2 on a cold GitHub runner open two new contexts with 20 s + 10 s waits each), `openGone === 0` at :194 and the :199 label "the open page has dropped the bar with no reload" pass with no bar ever shown. Bug class: swallowed wait, vacuous pass. Fix: after :190 take `const before = await bar(pEn).count()` and add `before === 1 && endA - Date.now() > 5_000` to the :199 check (or `stop()` the walk when the margin is gone), so a slow run fails loudly instead of passing.
3. **Nit: "in their language" says more than the walk can show.** Header :11 and the PR body's W2 title. The bar ignores the browser's language by design (`platform-banner.tsx` always draws English then French, PF-114 part 2), and `inLang` (:181) is the same check for the `en-GB` and `fr-CA` contexts, so the second user proves nothing the first does not. The :183 label is honest; make the header and PR body say "both languages, each marked with its `lang`, whatever the browser's language". Bug class: overclaiming wording.
4. **Nit: port 4483 is also `check_c1113_near_release_browser.cjs:6`'s.** `isolated.sh start` kills whatever listens on its port, so on the Mac the two cannot run together (on GitHub each walk has its own runner, so no effect there). Pick a port no pack or journey uses. Bug class: shared test port.
5. **Nit: absence after a fixed 3 s settle.** `j_114.ts:195` and `:221` count the bar after `waitForTimeout(3_000)`. In both places the firm-read API clause in the same check backs it, so not a false pass today; waiting for the page's `GET /api/platform/banner` response (`page.waitForResponse`) before counting would make the UI half stand alone. Bug class: fixed sleep for an absence.
6. **Pre-existing: shared isolated-copy ports across journeys and packs** (for example `j_86.ts:34` and `check_csv1_inputs.ts:13` both on 4486, `check_bk21`/`check_c1113_near_release.ts`/`check_bk10` on 4482). Not caused by this diff; a later row could give each file its own port, checked like walk.mjs checks the header.

## Journey score (reviewer, journey-test skill): see `claude-ecstatic-allen-szy1tc.journey-test-reviewer-2026-12-05.md`
**9 / 10, pass** (no criterion at 0). Half points: error recovery (only the wrong role is walked) and accessibility and screen sizes (no axe, widths or keyboard pass in this walk).

## Questions (left out, for the Lead)
* Dismiss (CAPABILITIES R1.114's last clause) is not walked by screens (finding 1).
* No axe, no 400/1024 px widths, no keyboard pass in j_114 (j_115 has them; the builders' `check_pf114_banner_browser.ts` has keyboard and axe at 1024). Not raised as a finding: the brief scoped this walk to the four clauses.

## Verdict
Changes: fix findings 1 and 2 (each a few lines; a failing run first for 2, e.g. delay the reload at :190 past the end and see W3 still pass today). Nits are optional.

Reviewer: Changes cf0ee285df61054d9946474a7c532c66585b46fe

---

# Round 2 (diff only: `git diff cf0ee285df..d240ab1c01`, REVIEW.md §6)

Reviewed commit: d240ab1c0186930d4a5a629d39aad578e78f169b (local, not pushed; it goes as a follow-up PR after #5225). Only the diff was read: `j_114.ts` (+53/-18), the pr-body, and the two round 1 files the builder committed. Those two files are byte-identical to what I wrote.

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff; round 1 findings are referred to by number)

## What I ran
* Port 4499 checked first: nothing answering and no listener. `node studio/tests/journeys/walk.mjs j_114 <empty scratch dir>` on d240ab1c01 gave **14/14 PASS, exit 0**. The banner's end was 17:33:00Z and the walk waited 142 s. The copy stopped and 4499 was free afterwards. That is one run of mine beside the builder's two.
* Mutation not re-run (it needs an app-code edit). The builder reports 12/14 in W3 and W4. That fits the code: `firmRead(tR)` at :161 and :186 still asserts null.
* Port 4499: no other pack, journey, tool or workflow uses it (`grep -rn 4499`).

## Round 1 findings
1. **Fixed.** The header (:5-6) quotes CAPABILITIES R1.114 word for word, and it labels the brief's additions as the Lead's. W2 walks Dismiss through the screen, by the bar's own button (:141). The bar detaches, and the page's own read answers null after a reload. The screen count is 0, there is one `plat_banner_dismissal` row, and the other user still gets the banner. `Completes: R1.114` now stands.
2. **Fixed.** At :152-153, W3 stops (exit 2) unless the open page showed the bar with more than 5 s left before the end. A slow runner now fails loudly instead of passing without ever seeing the bar.
3. Nit, fixed (header W2 and the fr-CA label at :136).
4. Nit, fixed (4499).
5. Nit, fixed. `nextRead()` waits for the page's own `GET /api/platform/banner` response. If no read comes, the wait rejects and the walk fails loudly. The count is taken only after the read answered null and two frames were drawn. W4 now waits for the bar to detach and no longer swallows `waitForURL`.

## New in this diff
7. **Nit: the "for both users" half of W3 is now vacuous.** After the new Dismiss step, user T has dismissed banner A. So `afterEndT === null` (:161, :164) holds whether or not the end time is honoured: the server hides a dismissed banner (`FirmBanner.read`). User R's read and R's open and reloaded page still prove the claim, so nothing is unproven. Fix: drop `afterEndT` and the words "for both users" from the :163 label, or read with a third firm token that never dismissed. Bug class: assertion made vacuous by an earlier step.

## Verdict
No open Important, so Approve. Nit 7 is optional.

Reviewer: Approve d240ab1c0186930d4a5a629d39aad578e78f169b
