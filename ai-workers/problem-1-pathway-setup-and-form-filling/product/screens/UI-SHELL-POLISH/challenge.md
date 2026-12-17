# UI-SHELL-POLISH · fresh challenge (DESIGN stage)

Challenger: a fresh session that did not draft the concept (skill screen-concept, part B). Read 17 Dec 2026 on main `79ec80a4` (the concept's own build): `concept.md`, `copy-audit.md`, `design/before/*.png`, `design/mockups/*.png`, the binding sources (EXPERIENCE §1-§7, TEAM-PATTERNS, production-look-patterns-2026-12 (PL-21), DECISIONS P-926, P-993, P-994, P-997, P-1019) and the app code the concept would change. PL-22c (#7443) state read with `gh api …/pulls/7443`: `open`, not merged. Facts are marked **(fact)** with their evidence; judgement is marked **(judgement)** with a confidence.

## Verdict
**Build after these changes.** The diagnosis is right, and so are most of the facts and the direction: section headers, icons, one shell, the user menu, cards, the page header, the copy audit. No Blocker. Seven Majors must be fixed in `concept.md` and the mockups before the founder's look. Three of them make the mockups show something the build will not produce: Settings, the case header and the billing card. Two make the fast-lane split dishonest. One breaks an [M] brand line (P-926 on phones). One misses the in-app tab strip in the new-tab answer.

## Objections

### Blocker
None.

### Major
**M1 · The Settings mockup shows neither of the two options in the text.** *Needed for the proof.*
* What breaks: the founder would approve a page that will never be built.
* Evidence **(fact)**: §2.1 and Q2 recommend keeping the hub's own menu (ADOPT-13 `HubSection`, `modules/platform/frame.tsx`) beside the page. `design/mockups/billing-1440.png` has no hub menu at all: just the main menu (Firm › Settings) and the page. It has no "← Back to work" either, so it is not Q2's alternative. The real page at 1440 would have three columns (main menu 248 px, hub menu, page), or two with Linear's swap.
* Fix: redraw `billing-1440` with the recommended layout (collapsed main menu plus the hub menu), and add one shot of the alternative, so Q2 is answered from two true pictures.

**M2 · The case header's primary action ("Record the submission") is not what the case's next-step rule gives, so click task 6 is not real.** *Needed for the proof (Film 1 case page).*
* Evidence **(fact)**: the next step is BR-3 `nextStepOf` (`web/src/runtime/case-overview-rules.ts:70-86`). For the case shown (status Open, readiness 100 %, client card "approved") it returns the button **"Ready to file"** with the words "Ready to file, then Record the submission." (`design/before/case-1440.png` shows the same). No branch of BR-3 ever returns "Record the submission". Recording needs the filings at `READY_TO_FILE` first (`api/src/submission.ts:186`; the button is disabled while `notReady.length > 0`, `web/src/runtime/submission.tsx:113`). The mockup also rewrites the Next step card ("File on the IRCC portal, then record the submission here"), which is a business sentence, not a style change.
* What breaks: in the mockup, an Open case offers a primary action the server would refuse. §5 task 6 ("4 → 3") rests on it.
* Fix: the header's primary is BR-3's own button, unchanged (here "Ready to file"). Keep the Next step card's words, or move them into the header and drop the card: one place, not two (EXPERIENCE §2.5 "one next action per status"). Recount task 6 honestly. It probably stays 4, or 3 if "Ready to file" in the header jumps to the submission section once the filings are ready.

**M3 · The fast-lane split marks logic as "style only".** *Needed for the proof (fast-lane honesty is the row's own rule).*
* **(fact)** UI-1 is labelled "fast (style)", but its Done-when is "`PageScaffold` draws crumbs", and §7 itself marks crumbs in the page header plus removing the where-line as *logic*. `WhereLine` also carries Back and the other-area link (`components/frame.tsx:62-93`), and `data-where` is read by 21 test files.
* **(fact)** UI-5 Home and Leads is labelled "fast (style)", but:
  * Home's new header actions "Open a case" and "Add a lead" open a dialog that lives on another page. Open a case is local state in `runtime/cases.tsx:244`; Add a lead is `leads-page.tsx:95`, shown only with `can(me, KEY.create)`. A permission-gated launcher on Home is logic.
  * Leads moves Source and the date range into a "Filters" popover (new state), renames "Unassigned leads" (12 test files) and "Message many" (10), and shows counts on the view switch (new reads, which the mockup draws: "Not taken · 2, Mine · 5, All open · 9").
* **(fact)** UI-7 Plan and billing is labelled "fast (style)", but the mockup shows "CA$ 249 a month" and "Visa ending 4242". The billing read has neither a price nor the card's brand and last digits: `Billing` in `saas/billing-contract.ts:8-16` has only `cardOnFile: boolean` and `currentPeriodEnd`. That is a new Stripe read: logic, with data.
* Fix: relabel UI-1's scaffold change, the Home launchers, the Leads filter and counts, and the billing price and card as *logic*, in separate PRs. Otherwise draw only what exists: a "Card on file" yes/no, no price, and the view switch without counts until Q1. Each fast PR's Done-when then reads "no change outside `className` strings and tokens; no test file changed except screenshots".

**M4 · 20 px stat numbers and the "tokens only" claim break an existing test.** *Needed for the proof.*
* Evidence **(fact)**:
  * The app's type scale has 5 sizes (`styles/tokens.css:109-115`: 12/14/16/18/24).
  * `tests/check_pl10_tokens.ts:57` fails above 5 ("the type scale has at most 5 sizes"), and `tools/type-scale.mjs` flags `text-xl` (20 px) as off-scale (QA-1110, the same test at line 117).
  * `tokens.css` is generated from `tokens.tokens.json` by `tools/tokens.mjs`, and a hand edit fails PL-10.
  * EXPERIENCE §1 [M] lists "12/16/18/24 steps", with no 20. PL-21 K4 left 20 px open as its own Question 2. The concept states it as settled ("already in P-994's list").
  * The tokens §3 credits to "PL-21"/"PL-22c" (`--control-h*`, `--color-selected`, `--font-heading`, `--gutter`, `--page-max`, `--side-w`) exist in no code: PL-21 only proposed them (`production-look-patterns-2026-12.md:138-152`), and #7443 is a colour-and-radius sweep with no token sheet.
* Fix: draw the stat numbers at 24/600 (or 18). If 20 is wanted, it is a founder question that amends EXPERIENCE §1 and changes a test, so *logic*, not fast lane. Say that the new tokens are added to `tokens.tokens.json` and rebuilt with `tools/tokens.mjs` in UI-1, not "PL-22c's sheet".

**M5 · The phone header drops ExpatReady entirely (P-926, EXPERIENCE §1 [M]).** *Needed for the proof.*
* Evidence **(fact)**: `design/mockups/billing-390.png`, `menu-open-390.png` and the other 390 shots show only the menu button, the firm tile and the firm name, with no ExpatReady mark. Today the header always carries the wordmark, or the favicon mark at ≤ 375 px (`components/frame.tsx:130-133`). P-926: "ExpatReady with the area's name beside it … in the header". At 1440 the area name moves under the firm's name rather than beside ExpatReady. That is defensible (the tab title keeps "Page · ExpatReady · Area", `tabName`), but it is a change to an [M] line and needs saying.
* Fix: keep the ExpatReady mark (favicon, 24 px) at the left of the phone header, or at the top of the drawer and the foot of the page if room is short. Show a 375 px shot: EXPERIENCE §7 reviews at 375, and the concept only draws 390. Record in §2.2 how P-926 is still met (tab title plus wordmark first).

**M6 · Item 6 (tabs) misses the in-app tab strip, and one statement is false.** *Needed for the proof.*
* Evidence **(fact)**: §5's last row says every in-app link opens in the same tab, "Ctrl/Cmd-click left to the browser (N6)". In the staff shell (`PlatformFrame` sets `workspace`), the PF-31 workspace strip (founder's choice of 23 Nov; `components/workspace.tsx:1-15`; PL-21 K6 "Keep") behaves differently:
  * A left-menu or record link opens or focuses an **in-app** tab.
  * Ctrl/Cmd-click or middle-click opens an in-app background tab (`workspace.tsx:231`), not a browser tab.
* The concept never mentions the strip. The mockups do not draw it (it shows from two open items). On the case page it would sit above the page's own section row, so EXPERIENCE §2.2 ("one row of tabs at most") needs a word: PL-21 K6 already answers it as navigation, not tabs.
* Fix: add a row to the tabs table for PF-31: what opens an in-app tab, and that Ctrl/Cmd-click stays in-app. Say whether the user-menu entries and the drawer keep `data-workspace-open`. Draw one 1440 shot with two open items, to show the strip under the new header.

**M7 · Moving Sign out and My account into a user menu breaks many tests, and the plan does not name them.** *Needed for the proof.*
* Evidence **(fact)**, from grep over `tests/`: "Sign out" in 25 files, `data-account-section` 25, `data-staff-menu` 30, `data-staff-menu-small` 5 (the phone rows the drawer replaces), `data-where` 21, `data-area-name` 3.
* What breaks: UI-3 and UI-4's Done-when list none of these. A builder will find them in CI and either churn or loosen checks.
* Fix: in §8, list the attribute contract to keep (`data-account-section`, `data-work-link` and `data-nav-group` on the entries, wherever they move). Give tests one helper, "open the user menu, then click", and name the test files each PR updates. Keep UI-3 last, as planned (Film 1 clicks these).

### Minor
* **m1 · Case "record tabs" are an in-page index, not tabs.** *Needed for the proof.* They are IR-6's sticky "On this page" index (`runtime/case-index.tsx:1-7`): anchor links with `aria-current="location"`, sticky under the header. Moving them up is fine. Drawing them as underlined tabs with "Overview" selected suggests the panels switch. Keep the IR-6 behaviour and words, and style it as an index.
* **m2 · The mockups show what is recommended not to be built.** Home draws the three counts and Leads draws the count pill and view counts, while Q1 recommends building without them. Draw the recommended version, or label the counts "if Q1 = yes". The Leads mockup shows a filled table and an empty state at once, captioned "Empty state: no leads waiting" in the picture. Split it into two shots. Next to the header's filled "Add a lead", it also shows a second filled button.
* **m3 · Firm name rule.** "Never cut" and "up to 2 lines" conflict for a longer name, at 375 or 320 px. State the rule: 2 lines, then cut with the full name in `title` and in the drawer, at ≤ 375 px. Check at 320 px (IR-3 kept Find, the bell and the avatar whole at 320).
* **m4 · Click table arithmetic.** Task 10 is two tasks (Profile, Sign out) but is counted once in the total, so today is 20 and not 19. Find is one click plus one pick (2, not 1) on both sides. The delta is unchanged. Say so, so the founder's "fewer clicks" figure is not challenged later.
* **m5 · A heading font with no files.** Adding `--font-heading: 'Proxima Nova', Inter` without `@font-face` files renders Proxima Nova only on machines that have it installed, so the screenshots differ by machine. Land the token only with the team's files (Q4), and confirm the web licence for those files with the team: Unconfirmed.
* **m6 · One name per thing, inside the concept.** The concept and the mockups say "Unmatched email"; `copy-audit.md` row 8 says "Unmatched emails". Pick one.
* **m7 · User menu size and keyboard.** Eight entries plus Sign out is 9 equal choices (UXL-06: about 7). Group them: "Your profile and hours" (Profile, Licence, Availability) and "Connections" (Video, Calendar, Email), with Notifications and Help apart. Name the pattern: an APG menu button (Enter/Space/ArrowDown opens, Esc returns focus) or a disclosure with links. The drawer's footnote "My account, Profile and Sign out are in the menu under your name" is a crutch for a standard pattern (UXL-05). Drop it after the first week, or now.
* **m8 · Fictional firm name.** Check "Northbridge Immigration & Visa Consultants Inc." against a public company register before the founder or a film uses it (P-1019: never a real company). "Northbridge" is a common trade name. Unverified here: there is no web access from this session.
* **m9 · P-1047.** The brief names P-1019 and P-1047 for the Sample band. P-1047 is not in `DECISIONS.md` on main (grep: 0 hits), so the concept cites P-1019 only. The Lead should confirm where P-1047 lives (private records?) and that it adds nothing.

## What is sound (checked)
* **(fact)** The account.ts message is untrue: `api/src/platform/billing/account.ts:110` and `:117`, also `plan-change/service.ts:59`. Only sign-up's verify step calls `startTrial` (`platform/firms/signup.ts:370`), and `signup.ts:371` says "Sign in to finish starting your free trial."
* **(fact)** The Sample band is already hidden in recording mode on any copy, staging included: `components/sample-ribbon.tsx` returns null while `useRecording()`, and `lib/demo-chrome.ts` takes `?recording=on` from the address and keeps it per browser. "Nothing to build; a desk step" is right.
* **(fact)** Proxima Nova is not in the app: `web/public/fonts` holds only `inter/`, and there are 0 hits for "Proxima" in `web/src`, `index.html` or `public`.
* **(fact)** PL-22c (#7443) is open, as the concept says, and it touches `saas/billing-page.tsx`, so UI-7 must wait for it.
* **(fact)** The new-tab count matches: 24 lines (23 uses plus `library-forms.tsx:372`), each through `NewTabLink` or a `// new-tab:` reason under `tests/check_pl20_new_tab_guard.ts`. `billing-page.tsx:116` goes to Stripe in the same tab (`window.location.assign`, BR-14). The classification against P-993 (1) is correct, apart from the PF-31 gap in M6.
* **(fact)** The before-shot measurements hold:
  * menu group label `text-xs font-medium text-text-muted`, width `w-52` (208 px), active `bg-primary/10`;
  * firm name `max-w-28` (112 px) below 1280 and hidden below 640 except on firm pages;
  * Home a 768 px column;
  * Leads switches to the Sales shell with no Cases or Home;
  * the case index at y ≈ 880.
* **(fact)** Copy-audit line references spot-checked are exact: `account-sections.ts:17`, `plan-change-panel.tsx:124` (`/settings/team` has no route; Team is `/platform/team`, `hub-sections.ts:16`), `trust/claims.ts:13` and `:23`, `find-words.ts:16`. The audit's method (sweep, test hits per row, recording-mode table, grep "Done when" per batch) is the right shape for the fast lane.
* **(fact)** The firm-colour monogram is safe for contrast: the brand colour is refused under 4.5:1 on white (`api/src/platform/branding/branding.ts:44`), so white initials on it pass. The colour does need the header read to return it (`GET /platform/branding/header`, `routes.ts:52`): logic, as §7 says.
* **(judgement, high)** The direction:
  * section headers with the current group in primary-700 (about 8:1 on white);
  * icons from lucide-react (already a dependency, no new technology);
  * the W1 VS-6 active bar;
  * one shell for Leads;
  * the user menu with Sign out set apart (UXL-08);
  * one page-header primary;
  * cards and teaching empty states.

  This matches Linear, Stripe and Clio patterns without copying branding. Clio is honestly marked Unverified.
* **(judgement, medium)** Not gold-plated, with one watch: moving Sales' own pages into the hub (UI-3) is the largest change. It is justified by the "Leads changes the whole shell" fact and is correctly last and *logic*.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Firm logo or monogram in the firm's colour | firm branding (`platform.branding.colour`, logo) | `GET /platform/branding/header` adds `colour` (nullable) | colour ≥ 4.5:1 on white (existing); unset means neutral tile | API test: colour returned for own firm only; browser: tile colour, and a firm with no colour gets the neutral tile |
| Full firm name | firm `operatingName` | same read (exists, IR-3) | 2 lines, then cut with `title` at ≤ 375 (m3) | browser at 1440, 390, 375, 320: name whole at 1440 and 390; Find, bell and avatar whole at 320 |
| User menu (profile entries, Sign out) | staff member and keys | `/platform/me` (exists) | entries filtered by keys as `account-sections.ts` does now; Sign out last and apart | port the 25 Sign-out tests through one helper; keyboard open and close; axe |
| Collapsible groups | none (localStorage per browser) | none | the current page's group always open; `aria-expanded` on a real button | browser: toggle by mouse and keyboard, reload keeps it, the current group reopens |
| Case header primary | case, filings, client card | case read (exists) | BR-3 `nextStepOf`, unchanged (M2) | unit test on `case-overview-rules` already covers BR-3; browser: header button = Next step button |
| Home launchers | none | none (opens the existing dialog or panel by route, e.g. `/cases?new=1`) | shown only with the create key (as Leads does) | browser: Owner sees both; a role without the key sees neither |
| Counts (only if Q1 = yes) | tasks, leads, cases | Tasks badge (exists); leads and open-case counts (new reads, firm-scoped) | "counts say what they count" (EXPERIENCE §2.7) | API: firm scope; browser: numbers match the lists |
| Billing price and card (only if kept, M3) | Stripe customer and price | new billing read fields (price, card brand, last 4) via the billing port | not shown when Stripe does not answer | API with the Stripe stand-in; browser: hidden on failure |

## Questions for the founder (≤ 3, recommendation first)
1. **Settings layout** (concept Q2, after M1's redraw): **Recommended: the hub's menu beside the page, with the main menu collapsed to Firm (one shell everywhere)**; or Linear's swap to a settings-only menu with "← Back to work".
2. **Big numbers and titles:** **Recommended: stay inside the five sizes already in the app (titles and stat numbers 24 px, made to look larger by weight, the heading font and space)**; or add 20 px for stat numbers, which changes EXPERIENCE §1 and a test.
3. **Phone header:** **Recommended: keep the small ExpatReady mark at the left, then the firm's tile and name (P-926 kept)**; or the firm alone in the phone header, with ExpatReady only in the drawer and the tab title, which amends P-926 for phones.

## Lead response

Drafting lane's response for the tech lead (Lead 8), 17 Dec; every Major taken:
* **M1** taken: `design/mockups/billing-1440.png` redrawn with the recommended layout (hub menu beside the page, main menu headers only, Firm open); concept §2.1 says so; the alternative stays Q2.
* **M2** taken: the header's primary is the next-step rule's own action ("Ready to file" on the case shown); click task 6 reworded (3 → 3, no saving claimed); totals 18 → 17.
* **M3** taken: §7 re-marks crumbs (UI-1 split into UI-1a style and UI-1b logic), Home's header buttons, the Leads filters and counts as logic; billing shows only what the read has (price and card digits removed from the mockup).
* **M4** taken: stat numbers 18 px; §3 states the five-size check and that every new token is UI-1a's to add (PL-22c adds none).
* **M5** taken: the ExpatReady mark stays at 390 and 375; 375 shots added (`design/mockups/*-375.png`, `menu-open-375.png`); the firm's name is whole on two lines at 375 (search moved into the drawer).
* **M6** taken: §5 names the in-app strip (PF-31) and what Ctrl/Cmd-click does there.
* **M7** taken: UI-3 lists the 65 matching test files (the main ones named), a shared sign-out helper, and may split into UI-3a and UI-3b.
Minors: m2, m3, m4 (totals now 20 → 19), m6, m7, m8 (flagged: the desk checks the name before any film), m9 (flagged to the Lead) taken in concept.md; m1 (in-page index wording) and m5 (no heading-font token without the files, Q4) go to UI-6 and UI-1a.

## Agreement

## Build discoveries

## Gap round (UI-SHELL-GAPS, P-1079), 17 Dec
A fresh challenger: a cloud session that drafted neither the concept nor the first challenge. Read on main `1df4b53f6c` plus §12 from `lead/2026-12-17`. The full table is in concept §13.
**Verdict: build after these changes.** All of them are now in the concept and the mockups.
* **Blocker (1), G1.** At 375 and 320 px the case page's header actions run past the screen, and the page scrolls sideways (WCAG 1.4.10). Fixed: the actions stack on a phone.
* **Majors (7).**
  * G12: two filled buttons in one view.
  * G2: the mockups drew counts that §12 Q1 took out of the build.
  * G16: the case tab sets disagree (8 tabs against 7).
  * G3: sticky chrome can hide focus (WCAG 2.4.11).
  * G4: focus is not specified.
  * G5: the phone tab row has no scroll cue.
  * G6: tab-row targets are under 24 px (WCAG 2.5.8).
* **Minors (12):** G7–G11, G13–G15, G17–G21. Also recorded: the founder's heading-font decision of ~22:0x IST (Inter).
* **Mockups.** Every shot was re-shot at 1440, 390 and 375. A new `leads-empty-*` shot was added, plus two shots for question QG-1. §13 lists what changed on each of the 8 screens for the founder's look (P-1052).
* **Sources.** WCAG, Carbon, Polaris, Material 3 tokens and GOV.UK were read from their official source repositories, because the session's network does not reach the sites themselves. Stripe was read on docs.stripe.com. Clio (help.clio.com answered 403), Linear, Vercel, Notion and Shopify help were not loaded: "No source found".
* **Founder questions (2), recommendation first:**
  * QG-1: open records move into the phone drawer, or the tab row stays on phones (P-1063).
  * QG-2: keep red for errors only, or use a red badge as Material 3 does (BIC-19).
* **Not done.** The stale remote branch name `screens/ui-shell-gaps` (my first push, the same commit as this branch's first) could not be deleted from this session. The Lead may remove it.
