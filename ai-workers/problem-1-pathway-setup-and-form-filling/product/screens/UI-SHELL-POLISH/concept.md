# UI-SHELL-POLISH · the staff shell and page pattern, on our brand (concept, DESIGN stage)

Row UI-SHELL-POLISH (records batch 5) · Item: R1.80 (production look) · stage DESIGN, no app code · P-993 (production look, same-tab rule), P-994 (on our brand), P-997 (UI is in Release 1), P-1019 (no Sample banner on film), P-117 (screen by screen).
Founder, 17 Dec 09:2x IST on staging `/settings/billing`: "headers are not proper … Work should be header and then it should be highlighted … the basic screens are so dull, the headers size is smaller, there's no branding". 08:56 IST: "word by word audit … best in class look … less number of click … what should open in the same tab, and what should open as a new tab".
Built on: ADOPT-05 (one nav config, grouped side menu; the grouping, not the look), ADOPT-13 (settings hub), PL-22a/b (type scale, shared components on tokens; on main), PL-22c (pages on tokens, https://github.com/expat-ready/xpatready/pull/7443, open at 03:3x UTC 17 Dec: this concept's build waits for it). Read on main `79ec80a4`.

**Shots.** *Before* = the local demo copy of the same build (`79ec80a4`, `start.sh` + `tools/demo-golden.sh`, the Sample firm's Owner, recording off), not staging: `design/before/<page>-<1440|390>.png`. *After* = mockups drawn in `design/mockups/shell.html` (self-contained, team tokens only; open `?page=home|billing|leads|case`, `&menu=open` for the phone menu), shot by Playwright: `design/mockups/<page>-<1440|390|375>.png`, `design/mockups/menu-open-<390|375>.png` (375: EXPERIENCE §7's phone width; challenge M5). The mockups show a fictional firm ("Northbridge Immigration & Visa Consultants Inc.", chosen long on purpose) and roles in place of people (Client A…E, Owner). The firm's name is not checked against a company register (challenge m8): before any film, the desk picks a name checked there (P-1019). Home's three counts and Leads' counts are drawn **only if Q1 = yes** (challenge m2). P-1047, named in the brief, is not in `DECISIONS.md` on main (0 hits): this concept cites P-1019 only (challenge m9, for the Lead).

| Page | Before 1440 | Before 390 | After 1440 | After 390 |
|---|---|---|---|---|
| Plan and billing (`/settings/billing`) | design/before/billing-1440.png | design/before/billing-390.png | design/mockups/billing-1440.png | design/mockups/billing-390.png |
| Home (`/home`) | design/before/home-1440.png | design/before/home-390.png | design/mockups/home-1440.png | design/mockups/home-390.png |
| Leads (`/front-office/leads`) | design/before/leads-1440.png | design/before/leads-390.png | design/mockups/leads-1440.png | design/mockups/leads-390.png |
| Case page (`/cases/:id`) | design/before/case-1440.png | design/before/case-390.png | design/mockups/case-1440.png | design/mockups/case-390.png |
| Side menu on a phone | (rows above the page, in each before-390 shot) | | | design/mockups/menu-open-390.png, design/mockups/menu-open-375.png |

## 1. Job and what is wrong today (measured on the before shots)
Job: an Owner or case officer lands, sees where they are and what needs them, and reaches any task in the fewest clicks, on a screen that looks like a product a firm pays for. Persona: firm Owner (Film 1's viewer), then case officer.
* **Side menu:** group names are 12 px, weight 500, muted grey (`frame.tsx` `head()`), so "Work" reads as a caption, not a header; no icons; the active item is a pale tint only; 5 groups and up to ~25 entries always open (My account alone has 8: Profile, Licence, Availability, Video, Calendar, Email, Notifications, Help & support), so Settings and My account fall below the fold at 900 px.
* **Three columns on Settings:** side menu 208 px + the hub's own menu + the page (`design/before/billing-1440.png`): the page starts at x = 464.
* **Leads changes the whole shell:** Leads opens the Sales area with its own short menu, the firm's name replaced by "Sales" and the person's name (`design/before/leads-1440.png`); Cases and Home are no longer in the menu.
* **Header:** the firm's name is 14 px and cut at 112 px below 1280 px (`max-w-28`) and gone below 640 px except on firm pages; no firm logo or colour on the Sample firm; "Sign out" is a bare button; the person's name has no menu.
* **Chrome over content:** Sample band 24 px + header 56 + the "where am I" line 37 px: the page title starts at y = 138-146.
* **Pages:** titles 24 px Inter (Proxima Nova, the brand's heading font, is not in the app: `web/public/fonts` holds only `inter/`); section headings 16-18 px with no card around most sections (billing: address, tax numbers and invoices float on grey); Home is a 768 px column in the middle of a 1232 px space; empty states are one grey sentence; the case page's record tabs sit at y ≈ 880, below the fold at 1440 × 900.

## 2. The proposal, screen by screen (Done-when per PR in §8)
**2.1 Side menu** (`design/mockups/*-1440.png`, `design/mockups/menu-open-390.png`)
* Group names become **section headers**: 14 px / 600, heading font, text colour, a chevron to collapse; the group that holds the current page shows its header in brand blue (primary-700) with a dot: "Work" highlighted when on Home, Tasks or Leads.
* **An icon per item** (16 px, lucide-react, already a dependency: no new technology), muted; blue on the active item.
* **Active item:** primary-50 tint + 3 px primary bar at the left edge + primary-700 text 600 (W1 VS-6, the selection rule already decided).
* **Collapsible groups:** open/closed per group kept in this browser (localStorage); the group of the current page always opens. Default open: Work, Clients and cases, Firm; Reports and Corporate start closed.
* **Fewer entries:** My account's 8 entries move to the **user menu** under the person's name (§2.2); Reports and Complaints form a "Reports" group; "Unmatched" is renamed "Unmatched emails" (copy audit C-1). The menu fits 900 px with no scroll for an Owner.
* **Calmer surface:** 248 px white column, 1 px border, 12 px inner padding, 36 px rows, 12 px between groups; counts as small pills (Tasks 3, Leads 2), from reads that exist (Tasks badge today; a Leads count is a new read: logic).
* **Settings without a crowded third column:** on a settings page the hub's menu (ADOPT-13) stays beside the page, and the main menu shows only its group headers, with Firm open (`design/mockups/billing-1440.png`; below 1280 px the hub menu folds into the page as today) (Linear's settings pattern without leaving the shell). *Alternative, founder's choice (Q2):* the hub menu replaces the main menu with "← Back to work" at its top (Linear exactly).
* **Leads stays in the one shell:** Leads, Prospects and Bookings open inside the staff shell with the same menu; Sales' own extra pages (People to merge, Message many) become actions on the Leads page; its settings (Web form, Retainer templates, Lead assignment) move into the settings hub under "Messages" or a new "Sales" group.
* **Phone (< 768 px):** the rows above the page go; a menu button opens the same menu as a drawer (300 px) with the firm's name in full at its top.

**2.2 Header** (56 px, kept)
* Left: the ExpatReady logo (P-926, unchanged) │ the **firm's logo** from Branding, 32 px; when the firm has none, a monogram tile (its initials) in the **firm's brand colour** from Branding (needs the header read to return `colour`: logic) │ the **full firm name**, 16 px / 600 heading font, never cut at 1440 (up to 2 lines below 1280); under it, the area name in 12 px ("Cases", "Settings").
* Right: Search ("Search people, cases and leads", `/`), Notifications, Help, then the **user menu**: avatar initials + name + role, opening grouped (UXL-06, challenge m7): Your profile and hours (Profile, Licence, Availability) · Connections (Video, Calendar, Email) · Notifications · Help & support, then Sign out set apart (UXL-08).
* Phone (390 and 375): menu button │ the ExpatReady mark (the brand symbol, as today below 640 px: P-926 keeps our brand on every width) │ firm logo │ firm name on 2 lines; a longer name than 2 lines hold is cut only at ≤ 375 px, whole in its tooltip and in the drawer (challenge m3) │ bell, avatar. Search moves to the top of the menu drawer, which also shows the firm's name in full (`design/mockups/menu-open-375.png`).
* **Sample banner:** already gone in recording mode (IR-1c, `components/sample-ribbon.tsx` draws nothing while `useRecording()`); recording mode works on any copy, staging included, with `?recording=on` once per browser (`lib/demo-chrome.ts`). Nothing to build; the desk opens staging that way before the investor (P-1019). With recording off the band stays: the data is Sample (AGENTS rule 4).

**2.3 Page pattern** (`PageScaffold`, ADOPT-05, extended): crumbs in 12 px above the title (the separate "where am I" line and its 37 px go: PL-21 K5, Q3) · title 24 px / 600 heading font, line height 32 · **one line of purpose** in 14 px muted · actions on the right, primary last (phone: full width, 44 px) · **sections as cards** (white, 1 px border, 12 px radius, 24 px padding, 24 px apart), each with an 18 px / 600 heading, an optional muted line and its own one action at the top right · **empty states** (EmptyState, `components/ui/empty-state.tsx`): a 40 px icon in a blue tint, a 16 px / 600 line saying what will appear, one sentence saying when or how, and the first action.
* **Plan and billing:** primary "Manage billing" in the page header (one primary on the page: BIC-11); cards Your plan (status chip, renewal date and price, seats meter, payment card), Business address, Sales tax numbers (the orange note says what to do and by when), Invoices (empty state with the first invoice date). The Stripe sentence becomes "Manage billing opens our payment provider's secure page in this tab. You come back here when you finish." (same tab: §6).
* **Home:** fills the column; header actions "Add a lead" and primary "Open a case"; three counts that say what they count (tasks due this week, leads not yet taken, open cases) from existing reads where they exist (*Not built* for leads and cases counts: logic, optional, Q1); then Needs you and Today on the left (2/3), Get your firm ready on the right (1/3) with "Show 2 more".
* **Leads (a list page):** header with "Message several" and primary "Add a lead"; one card holding a segmented view switch with counts (Not taken · Mine · All open), search and one "Filters" button (Source, Arrived from/to collapse into it: TEAM-PATTERNS FilterLayout "at most two primary filters"), then the 44 px table; the empty state teaches the first action ("Add a lead", "Set up your web form").
* **Case page:** crumbs › title "Client · Program" with the status chip › one line (case number, representative, opened date) › actions: primary = the case's next step, the same action the Next step card offers today ("Ready to file" on the case shown), the rest under "More actions" (New case from this case, …) › **record tabs directly under the header** (above the fold) › Overview's Readiness, Next step, Deadline as three cards, then People and Client questionnaire. The "Details" fold-out moves into the More actions menu.

## 3. Type scale and spacing: before → after (tokens only, on PL-22c)
Sizes stay inside the five sizes EXPERIENCE §1 and `tests/check_pl10_tokens.ts` allow (12/14/16/18/24; 20 is in P-994's list but not in the check, PL-21 K4); no colour, font or size is replaced. Every "new" token below is new: PL-22c adds none, so UI-1 adds them to the studio sheet loaded after `tokens.css` (challenge M4).

| What | Before (main `79ec80a4`) | After | Token change |
|---|---|---|---|
| Menu group header | 12 px / 500, muted, sentence | 14 px / 600, text colour; current group primary-700 | role `--nav-group` (new name, existing size) |
| Menu item | 14 px / 400, 36 px row, no icon | 14 px / 400 (600 when active), 36 px, 16 px icon, 10 px gap | none (`--control-h` 36 from PL-21) |
| Menu width | 208 px (`w-52`) | 248 px | new `--side-w: 248px` |
| Active item | primary/10 tint | primary-50 tint + 3 px primary bar | `--color-selected` (PL-21 §6, W1 VS-6) |
| Header | 56 px; firm name 14 px, max 112-320 px | 56 px; firm name 16 px / 600, full | `--header-h: 56px` (kept, named) |
| Chrome above title | 24 + 56 + 37 = 117 px; title at y ≈ 138 | recording: 56 px; title at y ≈ 104 | where-line removed (frame, logic-free) |
| Page title | 24 px / 600 Inter | 24 px / 600 heading font, −0.01 em, line 32 | `--font-heading` ('Proxima Nova', then Inter; Q4) |
| Section heading | 16-18 px / 600, no card | 18 px / 600 in a card | role `--section-title` |
| Card | mixed: none, or 16-20 px padding, radius 8-12 | white, 1 px border, radius 12, padding 24 (16 on phone) | `--card-pad: 24px`, `--radius-lg` 12 (exists) |
| Page gutter | 24 px (`px-6`), Home capped at 768 px | 32 px at ≥ 1280, 16 px on phone; work pages fill to 1200 px | `--gutter`, `--page-max: 1200px` |
| Section gap | 12-24 px, mixed | 24 px (16 on phone) | `--gap: 24px` |
| Buttons | 32-44 px mixed | 36 default, 32 in cards and tables, 44 on phone primaries | PL-21 `--control-h*` |
| Stat numbers | none | 18 px / 600 heading font | none (18 is on the scale; 20 dropped: `check_pl10_tokens.ts` and EXPERIENCE §1 allow five sizes, challenge M4) |

## 4. Copy audit (item 5) → `copy-audit.md`
Word by word: the shell files and the four pages above in full, and every string in `web/src` plus every user-facing API problem message by pattern sweep (build `79ec80a4`). 112 findings in the main table (34 jargon or internal codes, 24 untrue or unhelpful messages, 8 Sample words + a 20-line recording-mode table, 23 one-thing-several-names, 23 case and button wording), each with file:line, current words, proposed words, rule (C1…C12 from EXPERIENCE §5, PRODUCT §4, TEAM-PATTERNS, GOV.UK, Mailchimp, Stripe, P-1019) and fast-lane mark; a one-name-per-thing table; six copy PRs. The five that matter most:
1. `api/src/platform/billing/account.ts:110`, `:117` (and `plan-change/service.ts:59`, `signup.ts:371`): "Your free trial has not started yet. Sign in again to finish starting it." is untrue (signing in never starts a trial). Proposed in the audit with a real fix.
2. The Trust page shows internal row numbers to firms ("R1.4, Proven", `trust/claims.ts:23` and four more).
3. "Open Team" in the change-plan panel links to `/settings/team`, which does not exist (`plan-change-panel.tsx:124`): a broken link, so *logic*, not copy.
4. One thing, several names: file/case in Find, Prospects/Pipeline, "Trust" for both data protection and the trust account, Title Case role names.
5. "(Sample)" words still on screen while recording (sign-up "days free (Sample)", case page hints, complaints, templates): against P-1019.

## 5. Clicks and tabs (item 6)
**Clicks** for an Owner's top 10 tasks, counted from Home on the local copy (`79ec80a4`): clicks and taps only (typing and the `/` key not counted).

| # | Task | Today | Proposal | Why it changes |
|---|---|---|---|---|
| 1 | Open a case for a new client | 2 (Cases › Open a case) | 1 (Home "Open a case") | primary action on Home (Clio "Create new", Stripe "+ Create") |
| 2 | Add a lead | 2 (Leads › Add a lead) | 1 (Home "Add a lead") or 2 | same |
| 3 | Go from Leads to Cases | 2 (Sales shell has no Cases: Home › Cases) | 1 | one shell (§2.1) |
| 4 | Find one client's case | 2 (Find, type, pick) | 2 | kept; placeholder names what it finds |
| 5 | See what needs me | 0 (Home) | 0 | Needs you first on Home |
| 6 | Act on a case's next step | 3 (Cases › case › the Next step card's button, e.g. "Ready to file") | 3 (Cases › case › the same action as the header's primary) | no saving; the action moves to the header so it is above the fold on every tab (challenge M2: the header's primary is the next-step rule's own action, not a new one) |
| 7 | Change the plan | 3 (Settings › Plan and billing › Change plan) | 3 | kept (Stripe: 3) |
| 8 | Invite a team member | 3 (Settings › Team › Invite) | 3 | kept |
| 9 | Add the firm's logo and colour | 1 (Home checklist) | 1 | kept |
| 10 | Open my Profile / Sign out | 1 / 1 | 2 / 2 (name › Profile, name › Sign out) | **+1 each, on purpose**: 8 personal entries leave the menu; the user menu is where Stripe, Linear and Clio put both |
| | **Total** | **20** (row 10 counts 2) | **19** (best case 18) | the saving is 1-2 clicks, not more: the founder should hear it plainly (challenge m4) |

**New tabs.** 23 uses in `web/src` today (24 lines incl. `library-forms.tsx:372`, read 17 Dec), every one through `NewTabLink` or a `// new-tab:` reason, enforced by `tests/check_pl20_new_tab_guard.ts` (PL-20). Rules N1-N6: `design/production-look-patterns-2026-12.md` §1 (NN/g, GOV.UK, WCAG H83/G201).

| Where (`web/src/…`) | What opens | Rule | P-993 | Industry practice |
|---|---|---|---|---|
| `modules/platform/saas/billing-page.tsx:43` | the payment provider's invoice | N3 outside site | Yes | Stripe Dashboard opens hosted invoices in a new tab: yes |
| `modules/platform/saas/billing-page.tsx:116` (Manage billing, Update card) | the payment provider's secure page | same tab, returns | Yes | Stripe Billing portal: same tab with a return URL: yes |
| `modules/platform/signup/signup-page.tsx:170`, `terms/terms-gate.tsx:110` | our terms, beside a form being filled | T5 keeps typed input | Yes (exception P-993 allows) | GOV.UK's one allowed case: yes |
| `modules/platform/terms/acceptances-page.tsx:33` | an outside terms file (in-app versions open in the same tab) | N3/N4 | Yes | yes |
| `modules/front-office/assessment/share/share-dialog.tsx:117`, `share/documents.tsx:17`, `runtime/documents-drawer.tsx:150`, `:156`, `pages/review-items.tsx:349` | a PDF the person asked to see, read beside the app | N4 file preview | Yes | NN/g "PDF documents in new tabs on desktop": yes on desktop; **phone: should be same tab or download (N4) — check at 390 in the menu PR's walk** |
| `modules/front-office/assessment/assessment-panel.tsx:153`, `:185`, `components/source-panel.tsx:222`, `runtime/earlier-facts.tsx:35`, `runtime/fees.tsx:137`, `modules/front-door/coverage-page.tsx:43`, `pages/review-items.tsx:91`, `:354`, `:400`, `pages/library-forms.tsx:373`, `pages/workspace/finder.tsx:249` | an official canada.ca / IRCC source a value cites | N3 outside site | Yes (P-993 (1) as recorded) | GOV.UK and NN/g prefer the same tab even for outside sites (PL-21 K8, open question 4); Stripe and Linear docs links open new tabs: **acceptable**, provided the link says "(opens in new tab)" (some say it only to screen readers: copy audit row) |
| `modules/front-office/retainers/firm-sign.tsx:121`, `public-sign/sign-page.tsx:294` | the e-signature provider's signing page | N3 | Yes | DocuSign-style hand-off in a new tab, labelled: yes |
| `modules/front-office/booking-public/type-page.tsx:253` | the video meeting | N3 | Yes | Calendly, Clio Grow: new tab: yes |
| Every in-app link and menu entry | the page | N1 same tab (React Router); Ctrl/Cmd-click left to the browser (N6) | Yes | yes |

**In-app tab strip (PF-31, `components/workspace.tsx`):** in a staff work area a menu link opens or focuses a tab in the app's own strip under the header, and a Ctrl/Cmd-click or middle-click opens a background *strip* tab, not a browser tab (N6 as built: the strip is navigation, `nav "Open items"`, PL-21 K6). The concept keeps it unchanged; the founder's "new tab" pain was browser tabs.

Result: no in-app page opens a browser tab; every new tab is an outside site, a file the person asked to see, or keeps typed input. This concept adds none (the user menu, drawer and cards are all same-tab).

## 6. Benchmarks (pattern copied, why; no branding copied)
| Choice | Linear | Stripe Dashboard | Clio Manage (and similar legal practice software) | Taken |
|---|---|---|---|---|
| Side menu: section headers, icons, collapsible groups | sidebar sections ("Workspace", "Your teams") collapse, icon per item | icon per item, grouped "Shortcuts", "Products" | icon per item in a dark rail | Linear's collapsible headers + Stripe's light surface: our brand is light; a dark rail would fight the white cards |
| Active item | tint + bold | tint + colour | colour bar | tint + 3 px bar (our W1 rule) |
| Firm identity | workspace logo + name top-left | account name + icon top-left | firm name in the top bar | firm logo/monogram + full name in the header, after ExpatReady (P-926 keeps our logo first) |
| User menu | avatar menu: profile, settings, log out | account menu: profile, sign out | avatar menu | avatar menu with Sign out set apart |
| Page header | title, actions right | title, one line, primary right | matter name, status, actions right | Stripe's: title + one line of purpose + primary right |
| Sections | grouped settings rows | settings and detail as cards | detail as panels and tabs | Stripe's cards |
| Empty states | icon, one line, action | illustration-free icon, one line, action | short line + "Create" | icon + one line + first action (no illustrations: calmer, no asset work) |
| Settings | separate settings sidebar, "back to app" | Settings page of cards, then a page per area | Settings page with grouped links | ADOPT-13 hub + collapsed main menu (Q2 offers Linear's swap) |
| Quick create | "C" / "+ New issue" | "+ Create" | "+ Create new" | header actions on Home ("Open a case", "Add a lead") |

Sources: Linear and Stripe from their public product and docs pages as known on 17 Dec 2026; Clio's help centre was not reachable from a cloud session (PL-21 S7), so its column is general product knowledge, **Unverified**.

## 7. Fast-lane split
| Change | Kind | Why |
|---|---|---|
| Menu look: header style, icons, active bar, width, spacing | style only | classes in `modules/platform/frame.tsx` + an `icon` field per entry in the nav config (data, no rule) |
| Collapsible groups (remembered per browser) | logic | new state and keyboard behaviour (`aria-expanded`) |
| My account into the user menu; Reports group; Leads in the one shell; Sales pages into the hub | logic | nav config, routes, area frame (`front-office/sales`) |
| Header: full firm name, logo size, area line | style only | `components/frame.tsx` classes |
| Monogram in the firm's colour | logic | `GET /platform/branding/header` adds `colour` |
| User menu (avatar, entries, Sign out) | logic | new component, focus and keyboard |
| Sample band in recording mode | none | already built (IR-1c); a desk step |
| Page scaffold: crumbs in the page header, where-line removed | logic | `Frame` and `useWhere` change; the Back link and "other area" link move; tests read `data-where` |
| Cards, page headers, empty states on the four pages | style only, except below | classes and existing `EmptyState`; no data |
| Home's "Add a lead" and "Open a case" header buttons | logic | open the existing panels from Home (routes or panel state) |
| Leads: one "Filters" button, counts on the view switch | logic | filter state and counts reads |
| Billing: anything not in today's billing read (price, card digits) | Not built | the mockup shows only what the read has: plan, status, trial end, seats, "Update card or pay" |
| Home counts; Leads count pill | logic | new reads (optional, Q1) |
| Case page: next-step primary in the header, tabs up, Details into More actions | logic | which action is primary comes from case status |
| Tokens (§3) | style only | the PL-22c token sheet; guard unchanged |
| Copy batches C-1 to C-5 (`copy-audit.md` §5) | copy only (+ test word updates) | strings only |
| Copy batch L-1 (broken `/settings/team` link, messages that need another state) | logic | code paths |

## 8. PR split (one PR per area; Film 1's screens first: Home, Leads, case page, billing)
| PR | Area | Files (`prototype/studio/web/src/…` unless named) | Lane | Done when |
|---|---|---|---|---|
| UI-1a | Tokens + `PageScaffold` look | a studio token sheet after `tokens.css` (new tokens of §3), `components/frame.tsx` `PageScaffold` classes | fast (style) | title 24/600 heading font, purpose line, actions right; `check_pl10_tokens.ts`, `tests/check_pl22_tokens_guard.ts` exit 0 |
| UI-1b | Crumbs into the page header | `components/frame.tsx` (`WhereLine`, `useWhere`), tests reading `data-where`/`data-where-back` | logic | the where-line is gone, crumbs and Back sit above the title; every test that read it is updated in the same PR |
| UI-2 | Side menu look | `modules/platform/frame.tsx`, `nav-config.ts` (`icon`) | fast (style) | at 1440 the shot matches `design/mockups/home-1440.png`'s menu: 14/600 group headers, current group blue, 16 px icons, 3 px active bar; axe 0 serious; `check_adopt05_nav_shell_browser.ts` passes |
| UI-3 | Menu behaviour | `nav-config.ts`, `account-sections.ts`, `home/release-one-menu.ts`, new user menu, `front-office/sales` frame; **tests**: 65 files under `prototype/studio/tests` match `Sign out`, `data-account-section`, `data-staff-menu` or `data-where` today (`grep -rlE` in the challenge), among them `check_adopt05_nav_shell_browser.ts`, `check_adopt13_settings_hub_browser.ts`, `check_qa1302_firm_frame_browser.ts`, `check_pf6_staff_browser.ts`, `check_pf18h_home_browser.ts`, `check_fo4_sales_browser.ts`, `check_film_staging_signin.ts`, `walks.cjs` | logic | groups collapse by mouse and keyboard (`aria-expanded`) and remember; My account entries and Sign out only in the user menu (keyboard: Enter opens, arrows move, Escape closes and returns focus); Leads keeps the staff menu; Owner menu fits 1440 × 900 with no scroll; every listed test updated (one shared helper `signOutViaUserMenu`), Film 1 walk passes; can split UI-3a user menu, UI-3b Leads in the shell |
| UI-4 | Header | `components/frame.tsx`, `modules/platform/frame.tsx`, branding header read | logic (colour) + style | full firm name at 1440 and on 2 lines at 390 with no "…"; logo or monogram in the firm's colour; same at 390 (`design/mockups/menu-open-390.png`) |
| UI-5 | Home + Leads | `modules/platform/home/home-page.tsx`, `front-office/sales/leads-page.tsx` | fast (style); counts logic, separate | shots match `design/mockups/home-*`, `design/mockups/leads-*` at 1440 and 390; one primary per page; empty states teach the first action |
| UI-6 | Case page header | `runtime/cases.tsx` (case header) | logic | tabs above the fold at 1440 × 900; the header's primary is the status's next step; Film 1 walk passes |
| UI-7 | Plan and billing | `modules/platform/saas/billing-page.tsx` | fast (style) | matches `design/mockups/billing-*`; one primary; invoices empty state |
| C-1 … C-5 | Copy batches | `copy-audit.md` §5 | fast (copy) | each batch's grep returns 0 |
| L-1 | Copy that needs logic | `copy-audit.md` §5 | logic | each row's check |

Order: UI-1a → UI-2 → UI-4 → UI-5 → UI-6 → UI-7 → UI-1b → UI-3 (behaviour last: it moves entries Film 1 clicks), copy batches in parallel from now. Each PR: shots at 1440 and 390 design/before/after, the axe journey (`check_pl11_a11y.ts`) on its pages.

## 9. Questions (recommendation first)
* **Q1, for the tech lead:** Home's three counts and the Leads count pill need new reads. **Recommended: build the look now without them (cards and actions only), counts as a follow-up row**; or include them in UI-5.
* **Q2, for the founder (at the look):** Settings: **Recommended: keep the hub's menu beside the page and collapse the main menu (one shell everywhere)**; or Linear's swap to a settings-only menu with "← Back to work".
* **Q3, for the tech lead:** crumbs move into the page header (12 px above the title), not the app header as TEAM-PATTERNS B1 says, because the app header now carries the firm's full name. **Recommended: amend TEAM-PATTERNS in UI-1's PR**; or crumbs in the app header beside the firm name.
* **Q4, for the founder:** page titles stay 24 px (the brand list's largest, P-994) and look bigger through weight, the heading font and space. Proxima Nova still needs the team's font files on the Mac (PL-21 Q1). **Recommended: bring the files in; keep 24**; or allow one 28 px step for page titles only, which amends P-994's size list.

## 10. Definition of ready
Acceptance per PR: §8 Done when. Row text: §2 and §8. Decisions: P-993, P-994, P-1019 answered here; Q1-Q4 open. Challenge: `challenge.md`. Founder's look per screen: Home, Leads, case page, billing, menu (1440 and 390).

## 11. Founder bar addenda (17 Dec; the tech lead's comment on https://github.com/expat-ready/xpatready/pull/7537, desk 3 relaying)
Not yet in `DECISIONS.md` on main when written (P-1052, P-1059, P-1060, P-1061, P-1063: 0 hits on `origin/main` at 04:1x UTC; recorded by the tech lead in records batch 5). New shots: `design/before/dialog-open-case-<1440|390>.png`, `tab-row-1440.png`, `case-scrolled-1440.png` (the same local demo copy, recording on); new mockups: `design/mockups/<dialog|tabs|casedocs|colours>-<1440|390|375>.png` (`shell.html?page=…`).

**11.1 Dialog pattern** (addendum 1; example: Open a case). *Before* (`dialog-open-case-1440.png`): a centred modal holding 7+ fields (TEAM-PATTERNS: "Any pane that collects a value is a right panel, never a centred modal"); no sections apart from Case team; "Combination (released)", "frozen now", "Demo release", "Sample names only in the prototype" and "Client A (simulated)" on screen **with recording on** (P-1019). *After* (`dialog-1440.png`): a right panel (560 px; full width on a phone) with the same depth as a page: pinned header (title 18/600 + one line of purpose), sections as bordered groups (Program · Client · Case team), each with a one-line purpose; field help under each field; "(optional)" in words; "There is a problem" summary at the top linked to the field, the same words on the field (BIC-13); pinned footer, Cancel left, one primary right named for the act ("Open the case"); empty state inside a select when nothing can be chosen ("No program is set up yet. Ask your firm's Owner to set one up."). Applies to every panel and dialog: Add a lead, Change plan, Business address, Invite, Upload. A centred dialog stays only for a yes/no confirm. Lane: style for the frame of `components/ui/controls.tsx` `Dialog variant="panel"` (it exists); each dialog's sections and words are copy; moving Open a case from centred to panel is logic (its focus and return) — PR **UI-8**.

**11.2 Colour and elevation** (addendum 2, P-1059; `colours-1440.png`). Four surface levels from the brand palette: **1 Page** neutral-50 #F7F7F7 · **2 Card** white + 1 px #D9D9D9, radius 12 · **3 Raised** white + overlay shadow (menus, panels, dialogs, the tab context menu) · **4 Selected** primary-50 #E6F4FF + 3 px primary bar (active menu item, row, tab). Tints, text on tint measured (WCAG 1.4.3, 4.5:1 needed): info/selected #054E9C on #E6F4FF 7.3:1 · done #0F5C2E on #E8F5EC 7.2:1 · needs you #663200 on #FFF3E0 9.5:1 · error #991B1B on #FDECEC 7.3:1 · AI #6D28D9 on #F3EFFE 6.3:1 · muted #595959 on white 7.0:1 (and #737373, the team's own muted, is 4.43:1 on the page grey: why the light sheet overrides it) · white on primary 5.9:1. **Found:** input borders #D9D9D9 are 1.4:1 on white, below WCAG 1.4.11's 3:1 for a control's edge: a new `--color-border-input` #8C8C8C (neutral-500, 3.4:1). What is shaded: the page (level 1); what is highlighted: the selected thing (level 4), a row that needs you (a 3 px orange bar at its left plus "Needs you" in words), new data since your last look (primary-50 for 4 s, then plain); data variations: status by tint + icon + word (never colour alone, EXPERIENCE §1); no zebra rows (Linear, Stripe: hover neutral-50 only). New tokens (`--shadow-raised`, `--shadow-overlay`, `--tint-ok`, `--tint-danger`, `--tint-ai`, `--color-border-input`) go in UI-1a's sheet, never in the team's `tokens.css`; each tint pair is added to the token-contrast test. Benchmarks: Linear (levels by surface, one accent, selection tint), Stripe (white cards on grey, tinted status badges with icon), Clio (status chips with words; Unverified). Lane: style only (tokens), except the "new since your last look" highlight (logic, needs a last-seen read: not built, follow-up).

**11.3 Tabs never switch on scroll** (addendum 3, P-1060). *Before* (`case-scrolled-1440.png`): the case page's sticky "On this page" index (IR-6, `runtime/case-index.tsx`) is drawn like a tab row and its highlight moves from Overview to Documents as the page scrolls: it reads as tabs switching by themselves; it also covers the open-tab strip (the open case's tab label is cut to "C-2026-000"). *After* (`casedocs-1440.png`): the case page's distinct jobs become **one row of real tabs**, each its own address (`/cases/:id/documents`), with its own scroll and filters kept when you come back: Overview · People · Documents · Forms · Review · Submission and fees · Notes (Steps joins Overview: the case's story); a count badge says what needs you (Documents 3 missing, Forms 1); where order matters the tab ends with "**Next: Forms**" and one button. Story content inside a tab (Documents: Missing · Received · Not needed now · How each form is filed) uses **sections with a sticky scroll-spy list on the left** ("On this tab"), drawn as a vertical list, never as tabs. Lane: logic (routes per tab, IR-6's index replaced) — PR **UI-9**, with tests reading the new addresses; IR-6's deep links (`#documents`) redirect to the tab.

**11.4 The tab row: records only** (addendum 4, P-1063, superseding PF-31's "menu links open or focus a tab"; `tabs-1440.png`). *Before* (`tab-row-1440.png`): clicking Leads, Clients, Home and Tasks in the menu turned one strip tab into "Leads" beside four case tabs labelled only by number. *After:* menu clicks replace the page; only clients, cases and leads open as tabs, labelled "Client · case number" or "Lead · name"; close with ×, middle-click or Alt+Shift+W (kept); right-click: Close, Close others, Close to the right, Close all, Pin tab, Copy link; a visible "Close all" at the right end from 3 open tabs; at most 12: opening a 13th closes the least recently used unpinned tab with "Undo" in a message; tabs that do not fit fold into "+N" (opens a list); a pinned tab stays first; a dot marks unsaved changes and closing asks first (as today). The row is level 1 (page grey), the active tab level 2 joined to the page. Lane: logic (`components/workspace.tsx`) — PR **UI-10**, with `tests/check_tab_row.ts` (each rule above, at 1440 and 390, including: every settings and My account page, Calendar and Email among them, replaces the view and makes no tab: F11).

**11.5 Faults seen while designing** (addendum 5, P-1061). Each is either already a copy-audit row or goes to the tech lead as a qa row to log (a lane does not write `qa/BUGS.md`):
| # | Fault (where seen) | Kind | Proposed |
|---|---|---|---|
| F1 | Leads, Prospects, Bookings open a different shell (Sales) that drops Cases, Home and the firm's name (`before/leads-1440.png`) | organisational | qa row; fixed by UI-3b |
| F2 | The side menu scrolls away on a long page: the left column is empty once you scroll (`before/case-scrolled-1440.png`) | functional | qa row; UI-2 makes the menu sticky (already in the mockup) |
| F3 | The case page's index covers the open-tab strip and cuts the tab's label | functional | qa row; UI-9 |
| F4 | Open a case shows "(simulated)", "Demo release" and "Sample names only in the prototype" with recording on | P-1019 | qa row; UI-8 (and copy batch C-4) |
| F5 | "Your free trial has not started yet. Sign in again to finish starting it." is untrue (`api/src/platform/billing/account.ts:110`, `:117`) | functional words | copy-audit row; batch L-1 |
| F6 | "Open Team" in the change-plan panel links to `/settings/team`, which does not exist (`plan-change-panel.tsx:124`) | functional | qa row; batch L-1 |
| F7 | The Trust page shows internal row numbers ("R1.4, Proven") to firms | words | copy-audit row |
| F8 | On a fresh cloud copy `start.sh` loads none of the five provincial streams ("That parent does not exist (it may have been removed by a reset)") and `tools/demo-golden.sh` ends "FAIL golden demo copy" though its own lines all pass | demo data | qa row: for the Lead, before the investor demo if staging or the film copy uses them |
| F9 | Input borders are 1.4:1 on white (WCAG 1.4.11 needs 3:1) | accessibility | qa row; UI-1a token |
| F10 | The cases list shows dates month first ("Dec 17, 2026", `before/dialog-open-case-1440.png` behind the dialog) in a Canadian product; one date format to be chosen | words | copy-audit (one date format) |
| F11 | On staging, My account › Calendar and Email open as workspace tabs ("Calendar ×", "Email ×"); seen by the founder, relayed by the tech lead 11:09 IST | functional (P-1063) | fixed by UI-10: settings and every non-record page replace the view; `tests/check_tab_row.ts` asserts that each settings and My account page (Calendar, Email among them) makes no tab |

**11.6 Before/after per screen for the founder's look-OK (P-1052).** The look covers, in order: Home, Leads, case page (Overview and a tab), Open a case (the dialog pattern), the tab row, Plan and billing, the side menu on a phone, colour and elevation. Each has a before shot of the same build and an after mockup at 1440 and 390 (375 too); the table at the top and §11 list the files. The desk shows them per screen and records "OK" or the change per screen; changes come back to this concept before any build PR.

**PR split additions:** UI-8 dialog pattern (Open a case first, then the other panels; logic), UI-9 case tabs with addresses + sections with scroll-spy (logic), UI-10 tab row records only (logic, `tests/check_tab_row.ts`); colour and elevation tokens join UI-1a (style). Order after UI-7: UI-10 → UI-9 → UI-8 (the tab row is the founder's daily pain; P-1063).

## 12. Founder look-OK and the answers (17 Dec, P-1078)
**Look-OK (P-1052, §11.6):** founder, typed to Desk 4 before 21:59 IST 17 Dec (Desk 4's message said 22:3x; the Lead's clock read 21:59 when it arrived): "Done, all OK". He judged all 8 screens OK with no changes: Home, Leads, case page (Overview and Documents tab), Open a case (right panel), tab row, Plan and billing, phone menu, colour and elevation. He reviewed the before/after page https://claude.ai/artifact/6pRPigtCEkNKvcQUAMiQAg (1440 and 390, built from `design/before` and `design/mockups` on main).
* **Q2 (founder):** keep the settings hub's menu beside the page and collapse the main menu; one shell everywhere. This was the recommendation, and he did not pick against it.
* **Q4 (founder):** keep page titles at 24 px; bring in the team's Proxima Nova files. Held at one step: the files are the team's licensed copies (`code/ERv2-frontend@*/public/fonts`), and expat-ready/xpatready is public, so committing them would publish a commercial font. Unconfirmed: no counsel. Row **UI-FONT** holds the copy until the founder confirms the licence allows a public repository, or chooses another route (a private font host, a licence of our own). Until then `--font-heading` is 'Proxima Nova', then Inter, so UI-1a builds now and shows Inter.
* **Q1 (tech lead):** build the look without the new counts: cards and actions only. Home's three counts and the Leads count pill become follow-up row **UI-COUNTS** (logic, new reads), after UI-5.
* **Q3 (tech lead):** crumbs go into the page header, 12 px above the title. UI-1b amends `design/TEAM-PATTERNS.md` B1 in the same PR.

**Build order (released 17 Dec, P-1078).** There are three lanes, so that no two touch the same files. Each lane works one PR at a time in this order, each PR with its §8 Done-when, shots at 1440 and 390, the axe journey and the Film 1 walk:
1. **Lane UI-SHELL-A, shell** (`components/frame.tsx`, `modules/platform/frame.tsx`, `nav-config.ts`): UI-1a (with P-1059 colour and elevation) → UI-2 → UI-4 → UI-1b → UI-3.
2. **Lane UI-SHELL-B, pages** (`home-page.tsx`, `leads-page.tsx`, `billing-page.tsx`): UI-5 → UI-7. It starts once UI-1a merges, because its shots match the mockups only on the new tokens.
3. **Lane UI-SHELL-C, case and tabs** (`runtime/cases.tsx`, the tab row, panels): UI-6 → UI-10 → UI-9 → UI-8. UI-10 starts after https://github.com/expat-ready/xpatready/pull/7572 (SETTINGS-NO-TAB, UI-10 part 1) merges, and builds on it.
Copy batches C-1b, C-3 and C-5 continue in their own lanes.
