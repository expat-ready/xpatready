# ADOPT-13: Settings hub, fresh challenge (skill screen-concept, part B)

Challenger: a fresh agent that did not write `concept.md`. I read the concept, the ADOPT-13 row and the common ADOPT conditions (`BACKLOG.md` 1506-1516), skill screen-concept §B, `EXPERIENCE.md` §1 and §3, and the ADOPT-05 challenge and review. I then checked the concept against the code on this copy: `account-sections.ts`, `nav-config.ts`, `frame.tsx`, `routes.tsx`, `components/frame.tsx`, `components/where.ts`, `components/workspace.tsx` and `workspace-tabs.ts`, the section pages' `PlatformFrame` calls, and every check under `tests/` that finds a menu entry (grep for `data-account-section`, `data-staff-menu`, `Firm settings`, `ACCOUNT_SECTIONS`, and link names). Web paths below are relative to `prototype/studio/web/src/modules/platform/`, and test paths to `prototype/studio/tests/`, unless a path says otherwise.

## Verdict
**Build after these changes.** The concept's counts are right. ACCOUNT_SECTIONS has 27 entries, 16 of them in group `firm`, and the hub lists those 16 plus Notifications and Help & support, so 18. Every hub path is a real route. Keys stay with `visibleSections`, no API is touched, and Q2 and Q4 are well judged. Five things must change first:
* Q1's list of affected checks is about ten files short, and ADOPT-05's own check breaks in three more places than the concept says.
* A second menu column at 1024 px squeezes four pages that already lay out two columns.
* BR-6 (workspace tabs) contradicts where the concept puts the menu.
* The trail and the marking give three names for one place.
* The rules are placed where the Node check cannot reach them, and two tests confirm themselves.

## Objections
**Blocker:** none.

**M1: Q1's list of checks is incomplete, which is the same miss ADOPT-05's review caught (Needed for the proof).**
Evidence (grep on this copy):
* **Hard failures the concept does not list.** Each finds a firm entry on a page that is not a settings page, or asserts the old menu:
  * `check_pf31_multitab_browser.ts:84,203`: Ctrl-clicks `[data-staff-menu] a[href="/platform/team"]` and `…"/platform/security"`. This is the PF-31 tabs check.
  * `check_pf6a_frame_browser.ts:92-97` (DW6): the side menu's `[data-account-section]` items must equal `visibleSections(ACCOUNT_SECTIONS)`.
  * `check_bk384_names_browser.ts:130-132` (N3): the nav named "Firm settings" must hold Team, Licences, Security and Terms.
  * `journeys/j_21.ts:75` (Plan and billing), `journeys/j_52.ts:63` and `qa/check_qa_r152_walk.ts:64` (Connections), `journeys/j_97.ts:87` (Trust): each clicks a link by name from `/account`.
  * `journeys/j_92.ts:78-83`: looks for Firm profile in the side menu and reports "no Firm profile page" when it is missing.
* **Silent loss.** These fall back to `goto` and keep passing, but stop walking the menu: `journeys/j_45.ts:123`, `journeys/j_87.ts:129`, `journeys/j_88.ts:142`.
* **ADOPT-05's check breaks in three more places than BR-1:**
  * N0 (`check_adopt05_nav_shell_browser.ts:39-40`): the new `/platform/settings` entry is not in its table.
  * Q2 (`:61-62`): asserts `placeCrumb("/platform/team").to === undefined`, but the firm group's `home` becomes `/platform/settings`.
  * The keyboard step (`:150-154`): tabs from the side menu to `/platform/team`.
* **One false entry.** `journeys/j_6.ts` finds no firm entry; its only menu click is `/account` (line 271). Line 257 only names `/platform/team` in its message.

*Fix:* in concept §7, replace the hand list with the grep's output: about 27 files, j_6 out, the rest in. Rewrite the soft-fallback journeys too, so each still walks the menu (now the hub). Put the grep command in the PR body, so the reviewer can rerun it.

**M2: Two menu columns at 1024 px squeeze pages that already split into two columns (Needed for the proof; EXPERIENCE §2.12, "1024 px … work").**
At 1024 px the main column today is about 1024 − 208 (side column `w-52`, `frame.tsx:99`) − 48 (padding) ≈ 768 px. A 13 rem hub column leaves about 540 px. Tailwind's `lg:` reads the viewport, not the space left, so these pages still split their reduced width in two:
* `branding/branding-page.tsx:186` (`lg:grid-cols-2`, editor and preview)
* `messages/templates/templates-page.tsx:173` (`lg:grid-cols-2`)
* `trust/trust-page.tsx:96` (`lg:grid-cols-2`)
* `audit/activity-log-page.tsx:187` (`lg:grid-cols-[10rem_10rem_minmax(0,1fr)_minmax(0,1fr)_auto]`, 20 rem fixed before the flexible columns)

That gives columns of about 260 px.

*Fix:* draw the hub column from 1280 px (`xl`), and use the narrow form below that. Done when 3 already runs at 1440. Add a 1024 px assertion: no `[data-settings-menu]`, and `main`'s width equals today's. Add screenshots of Branding and the template editor at 1024 and 1440 px.

For the Lead only: the frame already has an `Area` mechanism, where a scoped side menu replaces the staff menu (`frame.tsx:110-115`, used by `client-money`). It is the other way to get one column, but it is a larger change, and I do not recommend it for this S row.

**M3: BR-6 contradicts where the menu is drawn, and taken as written it would fight BR-5 (Needed for the proof).**
A link opens or focuses a workspace tab only inside `[data-workspace-open]` (`components/workspace.tsx:221`). The frame wraps only the menu column in it (`components/frame.tsx:137`). `SettingsMenu`, drawn inside `main` (§2), would therefore *move* the current tab, not open one "as the side menu's links do".

If the hub's links were made to open tabs, walking the sections would hit `TAB_CAP = 12` (`components/workspace-tabs.ts:5`) and its "12 items are open" notice. Done when 4's Back walk would also cross three tabs.

*Fix:* restate BR-6:
* A hub item moves the current tab (navigation within one place).
* The side menu's "Settings" entry opens or focuses a tab.
* Ctrl-click or middle-click on a hub item opens a background tab, as on any link already (`workspace.tsx:219-220`).

Add to Done when 4: after hub → Team → Offices there is still one tab (no `[data-workspace-strip]`). Replace `check_pf31_multitab_browser.ts:84,203`'s Team and Security links with entries that stay in the side menu (for example `/platform/reports`), or with a Ctrl-click on a hub item.

**M4: "Where am I" gives one place three names and marks the wrong item (Needed for the proof; EXPERIENCE §2.1).**
* **Names.** The side entry says "Settings", its group heading says "Firm settings", and on Team the trail's first crumb says "Firm settings" and links to a page whose h1 is "Settings". On the hub page the trail "Firm settings › Settings" starts with a link to the page itself.
* **Side menu marking.** The side menu's links use `end` (`frame.tsx:83`). On `/platform/team` the side menu therefore marks nothing, while on `/account/notifications` it marks My account › Notifications.
* **Sub-addresses.** On `/platform/offices/<id>` the concept gives the Offices item `aria-current="page"`, but that item's address is not the page. ARIA's value for "inside this section" is `aria-current="true"`, and the item still gets the current style.
* **Activity log.** `/platform/activity-log` marks Security & your data in the hub. `groupOf` has no entry for it (`nav-config.ts:80-83`), so its trail still starts "My account".

*Fix (Q3, a different answer from the concept's):*
* For a hub address in group `firm`, its sub-addresses and the Activity log, the trail's first crumb is **"Settings"**, linking to `/platform/settings`. The hub page's trail is one crumb, "Settings". The side menu's group heading stays "Firm settings", so ADOPT-05's label table is unchanged, and Web form keeps "Firm settings › Web form". Take the lookup from the same sub-address table that `SettingsMenu` uses (one source).
* The side "Settings" entry gets the current style on every such address, with `aria-current="true"`.
* `aria-current="page"` only where the item's own address is the page, otherwise `"true"`.
* Change Done when 3 to match. BR-3's "one marked item at most" applies to each nav (Q4 makes two navs mark Notifications, which is correct).

**M5: The rules sit where the Node check cannot reach them, and two tests confirm themselves (Needed for the proof).**
* Done when 1's fail case is "a planted hub list … (Node)". §2, however, gives `hub-sections.ts` only lists, and leaves the grouping to `hub-page.tsx`, a React file.
* The longest-prefix rule for sub-addresses has no test at all.
* Done when 2 compares the hub with `visibleSections(…, officer.keys)`, which is the hub's own source. The ADOPT-05 challenge's M6 is the same case.
* Done when 3's "fail" (the side menu holds only Settings and Web form) is BR-4's rule, not a failure of BR-3.

*Fix:*
* `hub-sections.ts` exports two pure functions: `hubGroups(keys, groups = HUB_GROUPS, sections = ACCOUNT_SECTIONS)`, and `hubSectionOf(pathname)`, which returns a hub path or null.
* Node cases for `hubSectionOf`: `/platform/import/new` → Import; `/platform/advanced/timings` → Advanced; `/account/notifications/all` → Notifications; `/platform/activity-log` → Security & your data; `/platform/reports` and `/platform/teamx` → null.
* Done when 2 also holds the Case officer's expected hub paths as a literal list.
* Done when 3's fail cases: `/home` and `/account/licence` have no `[data-settings-menu]`, and on `/platform/offices/<id>` no item but Offices is marked.

**Minor**
* **m1: the "‹ All settings" line is extra scope.** It is not in the row, and once M4 is done the trail's first crumb "Settings" links to the same page at every width. Drop the line and test the crumb (*Not built*).
* **m2: the hub page draws its 18 links twice at wide widths** (the column, with nothing marked, and the body list), so a keyboard walk passes 36 links. On `/platform/settings` draw the body list only, with no column.
* **m3: Q1 (A) puts `data-account-section` on hub items as well, so selectors without a container prefix match two or three elements** (side, the narrow row, the hub), and `.first()` then picks whichever comes first in the page. Hub items carry only `data-settings-section`. The listed checks are edited anyway, so give them `[data-settings-menu] [data-settings-section=…]`.
* **m4: placement of the new entry.** Insert the "Settings" entry anywhere except between Security & your data and Trust. `check_ir8_trust_browser.ts:67` asserts that Trust's index is Security & your data's index + 1.
* **m5: the pattern citation is wrong.** EXPERIENCE §3 has no "side menu" pattern; the scoped left menu is §1 (line 13). Cite §1.
* **m6: size and touch list.** With `frame.tsx`, `nav-config.ts`, `settings/hub-sections.ts` and about 27 test files, "S (0.5)" is optimistic. Name the added files and the re-size in the PR body; nothing is hidden.

## What is sound
* **Counts are exact.** ACCOUNT_SECTIONS has 27 entries (`account-sections.ts:9-35`), 16 in `firm`, and the hub holds 18 = 16 + Notifications + Help & support. All 18 paths and the named sub-addresses are routes (`routes.tsx:53-94`).
* **Keys keep one source.** The hub holds paths only and reads labels and keys from ACCOUNT_SECTIONS. A `key: null` Settings entry is safe: Advanced and Trust are keyless (`:26,34`), so no role gets an empty hub.
* **Q2 is right.** Each section page draws its own `PlatformFrame` (grep: 18 call sites), so drawing the menu in the frame leaves them untouched. The `/`-bounded prefix rule (as `groupOf`) has no collisions among today's routes. `/platform/settings` is new: the only "settings" path in the web code is the API call `/platform/settings/two-step` (`account/security-page.tsx:14`), which is not a page.
* **Q4 is right.** Own preferences and tickets stay in My account and also appear in the hub, as the row lists.
* Q3's call to keep Web form out of the hub is right. I disagree only on the trail's name (M4).
* No API, no schema, no new package, no `tokens.css` edit. The expected groups are a fixed table in the check (ADOPT-05 M6 learned).
* Q1 (A) over (B) is right, since (B) fails the row's "in place of". A one-PR sweep was the ADOPT-05 precedent. It is acceptable here only with M1's complete, grep-made list.

## Back-end plan
None. UI only:
* Settings entry → `ACCOUNT_SECTIONS` (no record) → no API → BR-4 → ADOPT-05 N0 and the new check.
* Hub groups → `hub-sections.ts` → no API → BR-1 and BR-2 (keys from `visibleSections`; the server still refuses by key) → Node `hubGroups` cases and Done when 1 and 2.
* Marking → `hubSectionOf` → no API → BR-3 → Node cases and Done when 3.

No migration.

## Questions for the founder
None. Q1–Q4 are for the tech lead, who approves under P-223 (4). My answers: Q1 (A), with M1's full list. Q2 as recommended. Q3 changed to the root "Settings" for hub sections (M4). Q4 as recommended.

## Lead response

## Agreement

## Build discoveries
* **The hub page lists the groups at every width (13 Dec, builder; review N6, break B5).** §8 m2 said "below 1280 px the body list; at 1280 px and wider the column alone". Built as the challenge's own m2 instead: the hub page shows the body list at every width and never the column. At 1440 px a 13 rem column beside an empty page would be a narrow list in a wide space, and the body list gives each group its own card (`hub-page.tsx`). Section pages are as §8 M2 says (the column from 1280 px). The tech lead may overrule this; the change would be about 3 lines.
* **Addresses as the router reads them (break B3, B4).** React Router matches any case, decoded, with or without a trailing slash, so `hubSectionOf` does the same (`normPath`): `/platform/TEAM` and `/platform/team/` mark Team like `/platform/team`.
* **Two landmarks named "Settings" (review I3, break B1).** The side group is "Settings" (§9 Q3), so the hub's menu is named "Settings sections"; its group names are plain labels, not headings, as in the side menu (review N5, break B2).
