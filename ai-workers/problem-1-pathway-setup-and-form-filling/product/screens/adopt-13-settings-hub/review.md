# ADOPT-13 review: settings hub (R1.92 firm profile and settings), round 1

Head reviewed: `ef9bf12faa3bd26d7b90adc3c52b9f0b4043cf72` (branch `claude/gallant-thompson-s1nli2`, diff `origin/main...ef9bf12faa`). While this review ran, `e671e886af` (the PR body only, records) landed on top. I did not review it beyond `--stat`.
Reviewer: a fresh context that did not build the screen (skill screen-review, root `REVIEW.md`). I used the builder's isolated copy on :4443 (`xr_studio_adopt13`), never :4400. Sources: the row ADOPT-13 and the common ADOPT conditions (`BACKLOG.md` 1509, 1517), `concept.md` §8 and §9 (they win over the earlier sections), `challenge.md`, the PR body draft. Not a risky PR (REVIEW §5): no keys, schema, money or CI changed.

**4 Important, 3 Nit, 1 Pre-existing.** Verdict: **Block**. Per REVIEW §4 that is **Changes**: open Important findings, each with a clear fix.

## Findings
1. **Important. The re-pointed PF-31 check now fails at T7** (bug class: a re-pointed step collides with an earlier step, so a named check no longer passes).
   * Where: `tests/check_pf31_multitab_browser.ts:204`. T7 now Ctrl-clicks Reports. T1 already opened Reports as a tab (`:84`, also re-pointed), so no 13th item is tried and the "12 items are open" notice never shows.
   * Run on :4443: `FAIL T7 at 12 open items a 13th is refused with a clear message`, and the tab list includes `/platform/reports`. On main, T1 used Team and T7 used Security, so the two never met.
   * Fix: at `:204`, Ctrl-click an item that is not open yet. Best is `[data-settings-menu] [data-settings-section="/platform/security"]`: the Offices page shows the hub's menu at 1440. That keeps the original target and also proves challenge M3's third point (Ctrl-click on a hub item opens a background tab).
2. **Important. DW4's "no second workspace tab" proves nothing** (bug class: the test proves nothing, a selector that matches no element).
   * Where: `tests/check_adopt13_settings_hub_browser.ts:196,202`. The check counts `[data-workspace-strip] [role=tab], [data-workspace-strip] [data-workspace-tab]`. The strip's tabs are `button[data-ws-tab]` (`web/src/components/workspace.tsx:385-386`) and carry neither, so `tabsAfter <= 1` holds whatever the hub links do.
   * The behaviour itself is right. In my walk the tabs were `[/account, /platform/settings*]` after the side "Settings" entry. Hub → Team → Offices moved that same tab. A Ctrl-click on a hub item added a background tab.
   * Fix: count `[data-ws-tab]` and assert 0 (the strip is drawn only from 2 tabs). Add a fail case: a Ctrl-click on a hub item draws the strip with 2 tabs.
3. **Important. Two nav landmarks are named "Settings" on every hub section page from 1280 px** (bug class: duplicate landmark name).
   * Cause: `nav-config.ts:18` renames the side group to "Settings", and `frame.tsx:108` names each side group's `nav` after its label. `settings/settings-menu.tsx:17` adds a second `nav aria-label="Settings"` with different content.
   * axe (full page, my run): `landmark-unique` on Team at 1280 and 1440. The check's axe is limited to `main` and to serious or critical, so it cannot see this.
   * ADOPT-05's review recorded "four uniquely named navs". A screen-reader user's landmark list now shows two "Settings" navigation regions and cannot tell them apart.
   * Fix: give the hub column a distinct name, for example `aria-label="Settings sections"` (the narrow rows' "… sections" pattern) or "All settings". Assert in the check that the `nav` names are unique at 1440.
4. **Important. The hub page has no one-line description** (bug class: a missing [M] standard element; EXPERIENCE §1 [M] "page title + one-line description").
   * Where: `settings/hub-page.tsx:14` draws `<PageScaffold title="Settings" />` with no `intro`. Every section it lists has one (`firm-profile-page.tsx:75`, `team-page.tsx:44`).
   * Fix: pass `intro`, for example "How your firm works: profile, people, messages, data and billing. You see the settings your roles allow."
5. **Nit. Heading order on the 18 section pages** (bug class: heading order). `settings-menu.tsx:20` draws the group labels as `h2`, and the column comes before the page's `h1`. At 1440 Team reads h2 Firm, People, Messages, Data, Billing, Help, then h1 Team. The side menu draws the same kind of label as a `<p>` (`frame.tsx:95`). Fix: use `<p>` there, as the side menu does.
6. **Nit. The hub page silently differs from concept §8 m2** (bug class: an unrecorded deviation). §8 m2 says "at 1280 px and wider the column alone". The build draws the body list at every width and no column (`hub-page.tsx:2`, citing challenge m2). Arguably better, and DW1 tests it, but the PR body does not say so. Fix: record it in the PR body (or in `challenge.md` "Build discoveries").
7. **Nit. `sectionMenuHas` returns 0 when no hub menu is drawn at all** (bug class: a negative assertion that can pass vacuously).
   * Where: `tests/lib/settings-hub.ts:35`. Every negative re-point passes if the menu disappears. Most have a positive twin in the same file, except `check_aud4s…:154` (`refusedPage`), `check_pf11s…:182` and `journeys/j_20.ts:430`.
   * Fix: the helper first asserts `[data-settings-menu]` count is 1.
8. **Pre-existing. axe `region` (moderate)**, content outside a landmark, on Team at 375, 1024, 1280 and 1440. It does not come from this diff; log it for a later row.

## Re-pointed checks (Q1 (A)): is each one's intent kept?
* Kept: a person with the key reaches the section by screens, and one without does not.
  * Walks now go Settings, then the hub item: `openHub`, `openFromHub`, `goSection`, and the aud4s and pf11s keyboard steps.
  * Key checks read the hub's list (`hubHas`) or the hub's menu beside a refused section page (`sectionMenuHas`). I checked each negative call site: every one runs on a hub section or the Activity log, where the menu is drawn.
  * `pf10s` BR-5 now asserts Data and Messages. `j_45`, `j_87` and `j_88` still walk a menu (the hub), with no silent `goto` fallback.
  * `bk384` N3 now asserts the box's four entries are not in the side menu. Their place is proved by the new check's DW1.
* Lost: `pf31` T7 (finding 1).
* My grep of `tests/`, `acceptance/` and `product/tools` for hub paths in `data-account-section` or link names found no other file that still needs the old side menu. The hits outside the edited files are j_6 (a message only), j_119, j_120 and pf120 (the Console menu), as the PR body says.
* `pf20s` on :4443 passed every J1 line (the re-pointed ones included), then stopped at `runs().find is not a function` (`:185`), outside the diff. That copy is not fresh, so I could not settle this. It needs the fresh-copy run the common conditions ask for.

## Concept fit, key rules, chrome (checked on :4443)
* BR-1: the Owner sees six groups and 18 sections in the row's order at 375, 1024, 1280 and 1440, with no sideways scroll.
* BR-2: the Case officer sees 7 sections (Firm profile, Terms, Advanced, Templates, Notifications, Trust, Help & support). Team by its address shows the server's refusal ("…agent/staff:manage") beside a menu with no Team item. `visibleSections` is unchanged.
* BR-3: `aria-current="page"` on the exact address and `"true"` under it (Timings, New import, All notifications, the Activity log). The side "Settings" entry is `"true"` on firm hub pages. Notifications and Help & support keep My account (Q4).
* BR-4: the side menu holds Settings and Web form only (Q3). BR-5: Back and Forward work. M2: the column shows only from 1280 px, and `main` keeps its width at 1024.
* Trail: "Settings › Team", and the hub's own trail is "Settings" alone. The Activity log reads "Settings › Security & your data › Activity log".
* No API, no schema, no new package, no `tokens.css` edit. Scope matches the row plus §9 (frame, nav-config, the module card row).

## Scores (D1-D20)
D1 Requirement fit 4/5: all four Done-when lines hold live; finding 4 is open. D2 Data integrity: N/A (no writes). D3 Reuse 5: the hub holds paths only and reads labels and keys from `ACCOUNT_SECTIONS`. D4 Rule integrity 5: `hubSectionOf` Node cases include the null cases. D5 Recovery 5: reload and Back are fine. D6, D7, D18: N/A (no content, no AI). D8 Orientation 4: the trail and marking are right; the "Settings" heading over a "Settings" entry is the Lead's Q3 choice. D9 Flow 5. D10 Language 5. D11 State 5. D12 Visual 4: the hub cards are clean, and finding 4 is open. D13 Accessibility 3: findings 3 and 5 (keyboard and focus ring fine; 200 % zoom (720 px) shows no sideways scroll). D14 Team look 5: the side menu's own classes. D15 Speed 5: pages about 0.8-1.4 s including waits. D16 Testability 3: findings 1, 2 and 7. D17 and D20: simulated only. D19 Closure 5: every section opens from the hub.

## Scorecard (EXPERIENCE §6, BIC-01 to BIC-20)
N/A: this is staff settings chrome, not a case screen. BIC-20's "headings in order" would be Partly (finding 5).

## Journey test
`journey-test-reviewer-2026-12-13.md`: **9/10, pass** (no criterion at 0).

## What I could not check
* A real screen reader.
* An intended user's unaided walk (D17, D20).
* The ~27 re-pointed checks on a fresh copy: the PR body says `RESULTS_PENDING`; `pr-suites` runs the changed suites. I ran only pf31 (75/76, finding 1) and pf20s (above).
* `/platform/offices/<id>`: the Sample firm has one implicit office with no id. The Node case covers it.

## Questions (left-out work, P-582)
None beyond the open findings. Web form staying outside the hub is §9 Q3, not a gap.

**Verdict: Block.** Fix before Approve: findings 1, 2, 3 and 4. Then round 2, diff only.

Reviewer: Changes ef9bf12faa3bd26d7b90adc3c52b9f0b4043cf72

## Round 2 (diff only: `git diff ef9bf12faa..972cdb6a`, REVIEW §6)
Reviewed: round 1 at `ef9bf12faa3bd26d7b90adc3c52b9f0b4043cf72`, now `972cdb6a543f949298abc62adde7f982f2f23bae`. The diff covers `e671e886af` (the PR body), `a868eb8c53` (the fixes) and `972cdb6a54` (the build discoveries). `e46fb397e4`, which came after it, only commits this review's own files and was not reviewed. Live checks were on :4443, which runs the working tree.

**0 Important, 1 Nit, 0 Pre-existing (new in this round).**

How the round 1 findings were answered:
* **1 (Important): fixed.**
  * `check_pf31_multitab_browser.ts:204` now Ctrl-clicks `[data-settings-menu] [data-settings-section="/platform/security"]`, which T1 never opened. That restores T7's original target and also proves the Ctrl-click on a hub item.
  * The builder reports a fresh-copy run of 76/76.
* **2 (Important): fixed.**
  * DW4 now counts `[data-ws-tab]` and asserts 0.
  * A new fail case Ctrl-clicks Licences on the hub's menu and waits for its `[data-ws-tab]`, so the count can see a second tab.
* **3 (Important): fixed.** `settings-menu.tsx` names the hub's menu "Settings sections".
  * Live at 1440 on Team, the visible landmarks are Work, Clients and cases, Settings, My account, Demo, Path and Settings sections. axe shows no `landmark-unique` at 375, 1024 or 1440.
  * The narrow rows' "Settings sections" never shows at the same time: the rows hide from 768 px, the column shows only from 1280 px.
  * The check now asserts unique names at 1440.
* **4 (Important): fixed.** `hub-page.tsx:14` adds the intro "Your firm's settings in one place. You see the ones your role can open." It shows at every width, and the check asserts `[data-settings-intro]`.
* **Nit 5: fixed.** The group labels are now `<p>`. Live, Team's first heading is its h1, and the check asserts it.
* **Nit 6: recorded with a reason** in `challenge.md` "Build discoveries". The tech lead may overrule it.
* **Nit 7: fixed.** `sectionMenuHas` now throws when no hub menu is drawn. The PF-6 DW7 owner line moved to it.
* **Pre-existing 8:** unchanged, as expected (axe `region` is still moderate).

Also in the diff and sound:
* `normPath` (decode, lower case, strip a trailing slash) matches React Router's default case-insensitive matching. Live, `/platform/TEAM/` marks Team "page". Node cases were added for case, encoding and the slash.
* `check_pf10s` opens `/account` before `hubHas`, so `p.url()` has a base for the address.

New in this round:
* **Nit. The PR body still says `## Checks RESULTS_PENDING`** (in `qa/reviews/claude-gallant-thompson-s1nli2.pr-body.md` at 972cdb6a). The builder's fresh-copy results (adopt13 45/45, adopt05 43/43, pf31 76/76, pf6 93/93, pf10s 21/21, aud4s 63/63, pf20s 52/52) and the 9 suites and 13 journeys still running belong there before merge. `pr-suites` reruns the changed suites in any case. PF-20s at 52/52 on a fresh copy confirms its round 1 stop came from the reused copy.

Journey score: unchanged at 9/10. Accessibility and visual quality would now score 1 each. The round 1 report stands as written.

**Verdict: Approve.** No Important finding is open.

Reviewer: Approve 972cdb6a543f949298abc62adde7f982f2f23bae
