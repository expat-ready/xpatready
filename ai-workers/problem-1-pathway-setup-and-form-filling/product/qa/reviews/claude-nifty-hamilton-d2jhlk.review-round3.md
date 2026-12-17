# NAV-HOME-FIX (#7525) review round 3 — moved here from screens/NAV-HOME-FIX/review.md (tech lead, 11:23 IST) so the records tail after the Approve of e686b336fc stays in qa/reviews


# Round 3 (diff only, fresh reviewer)

Lead allows round 3: since 7e90bf2f94ed86dc94136e254814e71f5f58878d. Head e686b336fc7a166580b16293d9f5610cfabc89f4, read as `git diff 7e90bf2f94..e686b336fc` only (P-277, P-293). The diff has one code line, `tests/check_pf30s_find_box_browser.ts:87-90`. The rest is the round 2 review, the break report and the PR body. Isolated copies: rev3 :4505 on this head, and rev3m :4506 on the PR base 43eeac77e8 (main) in a scratch worktree. Both used `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400. US$0.

**0 Important, 0 Nit, 1 Pre-existing.** Verdict: **Approve**. Fix PR: finding 5 is fixed at the root cause. The wait now keys on the frame's own name, not on the logo's name, which this PR changes on purpose.

## Round 2 finding
* 5 (Important, test locator keyed on a changed name): **fixed.** `check_pf30s_find_box_browser.ts:90` now waits for `header[data-app-name$=" · Sales"]`. I verified the selector:
  * `components/frame.tsx:136` sets `data-app-name={appName(title)}`, and `appName` (`:24`) gives "ExpatReady · <title>".
  * Of the 20 `<Frame` call sites in `web/src`, only `sales-frame.tsx:88` passes `title="Sales"`. The other titles are fixed words (Help, Status, Sign up …), `legal-page.tsx:26` `doc.title`, `invited-page.tsx:141` `view.gone.title`, and the firm frame's `firmWords(firm name)` (`modules/platform/frame.tsx:207`; it falls back to "Your firm").
  * A firm frame would need a firm name ending in " · Sales" (with the middle dot). A grep of `studio/` for "· Sales" finds only this check, so no Sample data or seed has such a name.
  * The comment's reasoning still holds. The page being replaced is PlatformFrame on /home, whose header is "ExpatReady · <firm name>", so the new wait cannot match the old page. The race that PF-30s-fix closed stays closed.
  * Live: PF-30s F10 "the Sales frame has the same box, with the same answer" and every row after an `onSales` wait pass. There is no timeout.

## Runs
| Check | This head (rev3 :4505) | Main base 43eeac77e8 (rev3m :4506) |
|---|---|---|
| `check_pf30s_find_box_browser.ts` | 95/98, exit 1 | 95/98, exit 1 |
| `check_nav_home_fix_browser.ts` | 0 misses, exit 0 | not run (the file is new in this PR) |
| `check_demo_ready_nav.ts` (this head's copy) | 0 misses, exit 0 | 9 misses, exit 1 |

The builder's claim is confirmed. The same three PF-30s rows fail on both, with the same measured clip: F12 r5-2 "the placeholder is not cut off" at 768 px (30), 850 px (30) and 1024 px (6). This PR does not cause them.

## Findings
6. **Pre-existing**: the find box's placeholder is cut off at 768, 850 and 1024 px (bug class: layout, text clipped at middle widths). The check row is `tests/check_pf30s_find_box_browser.ts:356`, the placeholder is set at `modules/platform/find/find-box.tsx:143`, and the failure is the same on main 43eeac77e8. Fix (its own item, not this PR): at those widths, use a shorter placeholder or give the box the width the placeholder needs. This finding does not block.

## Journey test (reviewer, round 3)
Same journey as rounds 1 and 2 (`journey-test-reviewer-2026-12-17.md`), re-checked on this head only through `check_nav_home_fix_browser.ts` and `check_demo_ready_nav.ts`, both with 0 misses. The Owner starts on Leads at 390 px. Elsewhere › Cases opens /cases, and the logo "ExpatReady home" opens /home, where "Work" is the one /home link and is marked current. The Studio logo opens /home with a firm sign-in and stays on /content without one. **10 / 10: pass.** The one point held back in round 2 (finding 5) is fixed. I did not do a fresh manual walk this round.

## Could not check
A real screen reader. Staging itself. The case-page row (a fresh copy has no case link). ADOPT-05 and axe were not re-run, because the web code has not changed since round 2.

Reviewer: Approve e686b336fc7a166580b16293d9f5610cfabc89f4

# Round 4 (diff only, `git diff 4d19f20f88..7c8bf3bbd0`; Lead allows round 3: since 4d19f20f88b96b922194e309b4887acb0f721c7c)
0 Important, 0 Nit, 0 Pre-existing.

The diff has two files: `studio/tests/check_film_firm_pages_browser.cjs:110-112` (QA-1315 skips `a[data-nav-group-home]`) and one PR body line. It is a fix PR for the merge-queue failure (run 50010121207, shard 18), and it fixes the **root cause**. The check counted every `<a>` in `nav[data-nav-group]` as an entry, and since this PR the Work group's heading is itself an `<a>` (to /home). The web code was right and the check was reading it wrong.

## Does QA-1315 keep its purpose?
Yes. In `web/src/modules/platform/frame.tsx:111`, `headLink` is the only element with `data-nav-group-home` (grep over `web/src` finds no other). Its text is always `s.group.label`, and it is drawn only for the group whose `homeOf(s)` is set (Work only, `frame.tsx:110`). So the skipped link is by definition the heading, never an entry.

Could a real duplicate slip through? No. `body(s)` (`frame.tsx:115`) removes only the one home entry (`e !== h`). Any other entry with the group's name, such as a second "Work" entry, or "Settings" under a "Settings" group, is drawn by `link()` with no `data-nav-group-home`, so QA-1315 still counts it and fails. Groups with no home link still have a `<p>`/`<span>` heading that the check never read. The rule "never Settings › Settings" is unchanged.

## Run
Isolated copy rev4 on :4509 (golden demo copy, AI_LIVE=off, local identity, US$0), not :4400. `node studio/tests/check_film_firm_pages_browser.cjs 4509`: **24 passed, 0 failed**. QA-1315 passes at 1440 and 390 px, reading "Work: Tasks, Leads, Prospects, Bookings, Reports, Complaints / Clients and cases: Clients, Cases, Unmatched / Corporate: Employers / Firm: Settings, Web form / My account: Profile, Licence, Availabili…". The Q4 heading check and the Security / Notifications / Help-once check also pass at both widths.

The PR body line (merge-queue bullet) is accurate and matches the run.

## Journey test
The web code did not change in this diff, so the round 3 journey score stands: **10 / 10**.

Reviewer: Approve 7c8bf3bbd0ed6aede15f133333dc0579b3257a15
