Changed shared contract: none (web only, no API, no schema). Shared web piece added: `web/src/components/new-tab-link.tsx` (`NewTabLink`), card row `web/src/components/MODULE.rows/PL-20.md`.

## Explainer
What changed: links inside the app now open in the same tab. Two in-app links that used to open a new tab (Configuration › Documents' "Open To review › Proposals" and Settings › Terms' version links) now move the page in place, so Back works and no stray tabs pile up. Links that leave the app (canada.ca and other official pages, the payment provider's invoice, the signing page, a video join link) and files opened beside the app (a held PDF, a stored document, a client copy, the terms read beside the sign-up form or the terms gate) still open a new tab, and now all say so the same way: the brand's link colour, a small outside-link icon, and words for a screen reader.
Why: the founder's ask P-993 (1) (10 Dec): the app must feel production-grade and in-app links must stop opening new browser tabs; P-994 makes the brand binding.
What could break: (1) Configuration's waiting-type link now leaves the page: the dialog's unsaved details are lost if the person follows it (the notice now says so). (2) Any new `target="_blank"` or `window.open(` without a `// new-tab: <reason>` comment fails the new guard check. (3) Kept links changed markup (one component, `rel="noopener noreferrer"` everywhere, an icon added): suites that read a link's exact words were run (below).

## What and why
PL-20 (BACKLOG row, P-993 (1)), part of R1.80 (production-grade look). Duplicate check: searched `BACKLOG*.md` (and `history/BACKLOG-done-*`) for "new tab", "_blank", "window.open", "same tab"; open PRs (titles and branches) for PL-20, "new tab", "target"; `main`'s code; `qa/BUGS.md`; none.

Every `_blank` / `window.open(` in `web/src` at origin/main 607c0038 (24 lines in 17 files; the row's count of 16 in 12 files was from an earlier main):
* **Removed: same tab (2 in-app routes)**
  * `pages/configuration.tsx`: "Open To review › Proposals" is a React Router `Link` with no target; the waiting notice adds "the link leaves this page without saving them".
  * `modules/platform/terms/acceptances-page.tsx`: a version recorded at an app path (`/legal/terms`, `/legal/privacy`, `/legal/data-processing`) is a `Link`; a version published at an outside https address still opens beside (outside site).
* **Kept: new tab, each through `NewTabLink` with its reason in code** (18 outside sites or files; 2 in-app pages beside an unfinished task, a third kind the row does not name: Questions) (`reason`, also `data-new-tab` on the element), `rel="noopener noreferrer"`, and the visible hint (WCAG G201): a 14 px outside-link icon in the link's colour, plus "(opens in a new tab)" for a screen reader unless the link's own words already say it.

| File | Link | Reason | Hint |
|---|---|---|---|
| `modules/platform/signup/signup-page.tsx` | each terms document (`/legal/*`, an app page) | **in-app page beside an unfinished task** (review I1; see Questions): read beside the unfinished sign-up form, which a same-tab move would lose | icon + screen-reader words |
| `modules/platform/terms/terms-gate.tsx` | "Read the … (opens in a new tab)" (`/legal/*`, an app page) | **in-app page beside an unfinished task** (review I1; see Questions): the gate covers every page until accepted | icon + its own words |
| `modules/platform/terms/acceptances-page.tsx` | a version at an outside address only | outside site | icon + screen-reader words |
| `modules/platform/saas/billing-page.tsx` | invoice "View" | outside site: the payment provider's hosted invoice (or its stand-in file) | icon + screen-reader words |
| `modules/front-office/assessment/share/share-dialog.tsx` | "Open the preview in a new tab" | file beside the app: the client copy's PDF beside the open dialog | icon + its own words |
| `modules/front-office/assessment/assessment-panel.tsx` (2) | a rule's source address | outside site: the official source | icon + screen-reader words |
| `modules/front-office/retainers/firm-sign.tsx` | "Open the signing page in a new tab" | outside site: the e-signature provider | icon + its own words |
| `modules/front-office/public-sign/sign-page.tsx` | "Open the signing page in a new tab" | outside site: the e-signature provider | icon + its own words |
| `modules/front-office/booking-public/type-page.tsx` | the video join link | outside site: the meeting's join page | icon + screen-reader words |
| `components/source-panel.tsx` | a cited value's host | outside site: the official source | icon + screen-reader words |
| `runtime/earlier-facts.tsx` | "canada.ca" | outside site | icon + screen-reader words |
| `runtime/fees.tsx` | each fee source | outside site: the official fee page | icon + screen-reader words |
| `pages/review-items.tsx` (4) | the form's canada.ca page; IRCC's page; "form page"; "Open the held PDF" | outside site ×3; file beside the app (the held PDF beside the review item) | icon + screen-reader words |
| `pages/library-forms.tsx` (2) | "PDF link"; the form's page or file | outside site | icon + screen-reader words |
| `pages/workspace/finder.tsx` | "Download from this link" | outside site: the form's download on canada.ca | icon + "(canada.ca, opens in a new tab)" |
| `modules/front-office/assessment/share/documents.tsx` | `window.open` (Open a client copy) | `// new-tab:` file beside the app: the stored copy beside the person's record | icon added to the button + "(opens in a new tab)" in its name |
| `runtime/documents-drawer.tsx` (2 lines) | `window.open` (Open the passport / document) | `// new-tab:` file beside the app: checked against the values beside it (and its blocked-pop-up fallback) | icon + "(new tab)" in its name (unchanged) |

## Plan
1. One shared `NewTabLink` (brand tokens only: `text-text-link`, lucide `ExternalLink` as `documents-drawer.tsx` already uses) (done). 2. Each use removed or moved onto it with its reason (done). 3. The guard `tests/check_pl20_new_tab_guard.ts` (done). 4. The journey `tests/check_pl20_same_tab_browser.ts` (done, 48/48). 5. The suites that read the touched links (below). 6. Reviewer on the exact head.

## Done when; stop after 3 tries on any step
* `tsx --tsconfig api/tsconfig.json tests/check_pl20_new_tab_guard.ts` exits 0 on this branch, and fails on a planted unmarked `target="_blank"` (mutation line below).
* `tests/check_pl20_same_tab_browser.ts` exits 0: each changed link, clicked and by Tab + Enter, keeps `context.pages().length === 1` and changes the URL in place; one kept link opens beside with target, rel, reason and visible icon; keyboard and axe-core (no serious or critical WCAG 2.2 A/AA) pass at 375/1024/1440.
* Every kept new-tab link is listed above with its reason and hint.
* A fresh reviewer approves the head.

Mutation: web/src/runtime/fees.tsx a planted `<a href="/x" target="_blank">` with no `// new-tab:` comment -> check_pl20_new_tab_guard.ts "every _blank and window.open( in web/src names its reason" fails (exit 1); file restored
Mutation: the guard's own planted lines (unmarked target="_blank", unmarked window.open(, a target from a "_blank" string, a reason on another line, an empty reason, window["open"](, window.open?.(, globalThis.open(, target="_new", a marker inside a string, code after /* */) -> each caught (7 fail checks inside the guard, all PASS = caught); re-run at the round-2 head: the planted fees.tsx line -> exit 1

## Checks and results
* `tsx tests/check_pl20_new_tab_guard.ts`: 13/13, exit 0 (after review round 1: also catches `window["open"](`, `window.open?.(`, `globalThis.open(`, a named target such as `"_new"`, code after a closed `/* */`, and a marker inside a string; a reason passed as a variable fails). A test file changed for the new words: `tests/check_c612_fees_browser.ts` (BR-7 expects the hint), `tests/check_forms_c36_requirement_type_browser.cjs` (the link's name without "(new tab)").
* `tests/check_pl20_same_tab_browser.ts` on an isolated copy (`isolated.sh screens_pl20 4447 start PLATFORM_IDENTITY=local`): 48/48, exit 0 (first try); after review round 1 (console errors now counted, the gate's new reason) 48/48, exit 0 at the round-2 head.
* `tsc -p web/tsconfig.json --noEmit`: exit 0. `eslint` on the changed files: exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects 328 suites (a shared component changed), so by the skill's rule I ran the suites that read the touched links by their usage lines (`run-suites.sh --only`): 13 suites, each on its own isolated copy, at 0bafaa46: check_pl20_new_tab_guard 10/10, check_pl20_same_tab_browser 48/48, check_as2cs_share_browser 50/50, check_c612_fees_browser 58/58, check_fo6cs_signing_page_browser 86/86, check_fo6ds_r154_browser 43/43, check_ir13_legal_browser 43/43, check_pf5s1_signup_browser 54/54, check_pf5s2_billing_browser 55/55, check_pf5t_terms_browser 35/35, check_qa182_no_box_words 8/8, check_forms_c1115_download_link 16/16, check_forms_c36_requirement_type_browser 13/13; all exit 0. On the first run C6.12 failed one check (its BR-7 compared a source link's words with the page name alone; the link now also says "(opens in a new tab)" to a screen reader, as G201 asks): the check now expects those words (0bafaa46), and passes. C11.15's check reads "(canada.ca, opens in a new tab)": the finder link keeps those exact words.
* Walk like a person at 1440 px: the journey walks Configuration › Documents › Add a document (new type waits) › Open To review › Proposals, and Settings › Terms › a version › Back.

## Brand and UX rules applied (P-994)
* `design/TEAM-PATTERNS.md` (brand kit): team tokens only (`text-text-link`, the existing link colour; no new colour, no Electric Blue or Orange as text); type sizes untouched (no new text size; the icon is 14 px, a scale size); "never re-create one that exists": the icon is lucide's `ExternalLink`, already used for the same job in `runtime/documents-drawer.tsx`.
* `product/EXPERIENCE.md` UXL-04 "Same look means same job: one link style": every new-tab link now looks and reads the same (one `NewTabLink`), and in-app links keep the plain link style. Item 12 and BIC-20 (accessible, keyboard-complete, visible focus): real links, keyboard path checked (Tab + Enter on each changed link), axe at 375/1024/1440; WCAG 2.2 AA per EXPERIENCE's references (technique G201 for the new-tab warning).
* `design/ux-2026-11-11/04-ux-standard-skill.md` rule 2 (type sizes from the scale, no arbitrary text sizes): kept; no text size added.
* `product/STANDARDS.md` §1: no new technology (React Router `Link` and lucide-react are already pinned and used).
* `screens/W1-visual-system/`, `design/master-plan-2026-11-11/06-ux-framework.md` ("Branding stays (colours, fonts)"), `design/ux-2026-11-11/01-rubric.md`, `design/dd-product-experience-audit-2026-12-07.md`: read; no rule there names new tabs; nothing in this change alters colour, font or layout.

Docs read: none (no new library API: React Router `Link` and lucide icons are used as elsewhere in `web/src`).

## On the demo
At :4400 after merge: Configuration › a Work permit combination › Documents › Add a document, name a new type, Save: "Open To review › Proposals" now opens in the same tab. Settings › Terms: a version's link opens its /legal page in place; Back returns. Any canada.ca source link still opens beside, with the small icon.

Cost: US$0 (no model call). Live AI off.

## Review rounds
Round 1 (screen-reviewer on 979f56db, `product/screens/PL-20/review.md`): Changes.
* I1 (Important): sign-up's and the terms gate's links open `/legal/*`, app pages, not files; labelled "file beside the app". Fixed in the round-2 commit: their reason is now "in-app page beside an unfinished task: …", the guard accepts that third kind by name, the table above says so, and the Question below raises it.
* N1 (Nit): guard bypasses. Fixed: the cases listed under Checks are caught; a `reason={variable}` fails the reason check. A bare `open(` and a call split across lines stay outside it (a bare `open(` is a common local name; noted, not caught).
* N2 (Nit): console errors and the port. Fixed: console errors fail the journey (except the browser's log of the gate's designed 428 TERMS_PENDING, named in the code); port 4447 (screens lane). LCP/CLS: not measured (the row does not ask for it).

Round 2 (diff 979f56db..ddd2d9c8): Approve; I1, N1, N2 fixed; the reviewer re-ran the guard (13/13), tsc and its own planted line (exit 1). `Reviewer: Approve ddd2d9c82cd8321ec2b632a30243147028dd8cc1`. The commit after it adds only this body line and `product/screens/PL-20/review.md`.

## Questions
Question for the tech lead: the row allows a new tab for an outside site or a file beside the app. Two in-app pages stay in a new tab: the terms text read from the unfinished sign-up form, and from the terms gate (which covers every page until accepted). A same-tab move there loses the typed sign-up form or leaves the gate. My recommendation: keep them in a new tab, with the reason "in-app page beside an unfinished task" (common practice: a link from inside a form opens beside it). The other way: same tab, with sign-up's typed values kept across the move. Configuration's waiting-type link went same-tab as the row says; its notice now says the link leaves without saving the dialog's other details.

Note for the tech lead: lane setup checked out the screens lane's older branch `claude/screens-pl3b-names` (PR #6103 open); this row was built on this session's branch from origin/main as the brief asked.
