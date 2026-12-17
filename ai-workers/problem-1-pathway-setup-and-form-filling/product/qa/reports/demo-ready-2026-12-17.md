# DEMO-READY: the six guided tours, as the firm Owner, 17 Dec 2026

Founder ask (via desk 3, 07:4x IST): walk the six tours on staging, list every broken link or screen, Critical first.
Walked by the evidence lane, 17 Dec, from main 48fb92ade1. Look and click only: nothing submitted, sent, saved or changed.

## What could and could not be walked (read this first)
* **Staging, signed out:** walked from this lane's browser (Playwright, 1440 x 900): `/`, `/pricing`, `/trust`, every same-site link on those three pages (13 addresses), and the signed-out view of `/home`, `/front-office/pipeline`, `/clients`, `/content`, `/platform/settings`, `/system`.
* **Staging, signed in as the Owner: NOT walked.** The only staging staff sign-in a machine can use is the smoke staff user's, read from `xr/staging/SMOKE_STAFF_TOTP` inside `staging-walk.yml`, and that workflow (like `staging-wall-user.yml`) runs from main only with main's own script (staging's AWS role trusts main alone). A lane branch cannot run its own walk there without a founder-merged pipeline change, and no Owner password is asked for. So tours 2–6's data steps (a prospect card, a retainer, the family client's case, a filled IRCC form, readiness, submission, a program) are **not checked on staging** here.
* **Main, signed in as the Sample firm's Owner (user-R), on an isolated local copy** (`isolated.sh demoready 4461`, local sign-in): every tour's addresses and the navigation. This copy starts with no prospects and no cases, so it proves the navigation, not the tours' data.
* Screenshots (git-ignored, on the lane's copy): `product/qa/reports/demo-ready-2026-12-17/` (`nav-*.png` from the check, `local-t<tour>-*.png` local walk, `staging-*.png` staging).

## Counts
Critical 2 · Major 3 · Minor 3 · not walked: tours 2–6's signed-in staging steps (above).

## Findings (Critical first)

| # | Sev | Tour / step | Address | What I did | What I saw | Screenshot |
|---|---|---|---|---|---|---|
| 1 | Critical | Tour 2, Pipeline → back to Home / Tour 3 | `/front-office/pipeline` (and `/front-office/leads`), main local and staging | Clicked the ExpatReady logo; looked for Home, Work, Clients | The logo opens `/front-office/leads`, not `/home`. The Sales frame's side menu (Leads, Pipeline, People to merge, Message many, Web form, Retainer templates, Lead assignment) has **no link to `/home` and none to Clients or Cases**: 0 links to `/home` on the page. From the Pipeline a presenter cannot reach Home or the case workspace except by the browser's Back or typing an address. This is the founder's report. | `nav-prospects-work.png`, `nav-leads-sales-work.png`, `local-t2-front-office-pipeline.png`, `staging-front-office-pipeline.png` (logo href `/front-office/leads`) |
| 2 | Critical | Tour 5, set-up → back to Home | `/content` (Studio / Pathway Configurator), main local and staging | Clicked the ExpatReady logo | The logo opens `/content` (the Studio's own list), not `/home`. The page has one `/home` link ("Staff home" under "Elsewhere" in the Studio menu), so the step can be left, but the logo, the one thing a person clicks, does not go home. Rated Critical with #1 because the founder named it for the demo; Major by the strict definition (Studio is shown). | `nav-studio-set-up.png`, `staging-content.png` |
| 3 | Major | Every staff page with the side menu (Tours 1, 3, 6) | `/home`, `/clients`, `/cases`, `/platform/settings` | Clicked the side menu's group heading "Work" | "Work" is plain words (`<p>`, `frame.tsx` `head()`), not a link: the click opens nothing. Home is the entry right below it. The crumb "Work" on `/home` does link to `/home` (right). | `nav-home.png`, `nav-clients.png`, `nav-cases-list.png`, `nav-settings.png` |
| 4 | Major | Tour 5, set-up signed out | `/content` on staging, signed out | Opened it with no session | The Studio page draws ("Immigration programs") with three 401s in the console (`/api/runs`, `/api/draft`, `/api/session`) instead of the firm sign-in every other staff address shows. Signed in, not checked on staging (above). | `staging-content.png` |
| 5 | Major | Tour 6, client money | `/money/invoices`, `/money/payments`, `/money/trust` (main local) | Opened each | Each page shows, but the console logs a 404 for `GET /api/front-office/money/trust/shortfall` on every money page (trust off on this copy). Covered by row **L-60-s** (BACKLOG: "answers 200 'trust off' instead of 404"). On staging: not walked signed in. | `local-t6-money-invoices.png`, `local-t6-money-payments.png`, `local-t6-money-trust.png` |
| 6 | Minor | Every staging page | all, staging | Opened each with the console open | Console error on every page: `404 /api/demo/status` (staging has no demo route; the web asks anyway). Not seen on the local copy (demo on). | `staging-root.png` |
| 7 | Minor | Tour 1 and Tour 6, public pages | `/`, `/pricing`, `/trust` on staging | Read the pages | "Sample data · The people, firms, cases and prices here are made up…" band, "Plan names and prices are Sample", "Legal wording is Sample. Unconfirmed: no counsel." Required by AGENTS rule 4 (recording mode may hide the label on film; founder, 16 Dec). Not a leak; noted so the presenter expects it live. | `staging-root.png`, `staging-pricing.png`, `staging-trust.png` |
| 8 | Minor | Tour 6, /trust | `/trust` | Looked for a way back | The ExpatReady logo on /trust is not a link (QA-1130, row QA-1130-FRAME, after [#7355](https://github.com/expat-ready/xpatready/pull/7355)). Still present on staging (no logo link found). | `staging-trust.png` |

No dead link: the 13 same-site links from `/`, `/pricing`, `/trust` on staging all answered 200 with no "Page not found" (`/pricing`, `/home`, `/sign-up`, `/legal/terms`, `/legal/privacy`, `/legal/data-processing`, `/status`, `/accessibility`, `/trust`, `/account`, `/coverage`, `/.well-known/security.txt`, `/trust/security`). On main local, every tour address opened with its heading and no error page: `/home` Home, `/front-office/pipeline` Pipeline, `/front-office/bookings` Bookings, `/clients` Clients, `/cases` Cases, `/content` Immigration programs, `/structure` Program structure, `/review` To review, `/ai` AI work, `/library/forms` Forms, `/library/rules` Rules, `/platform/settings` Settings, `/platform/team` Team, `/settings/billing` Plan and billing, `/platform/trust` Trust, `/money/*` (above).

## The founder's report: Work and the logo (item 2 of the brief)
Reproduced by `studio/tests/check_demo_ready_nav.ts` (exit 1 on main 48fb92ade1, 9 misses; the same 9 in pr-suites part 1, run 49961023502). The file is at commit 436b0797f8 of this branch; by the tech lead's answer (Lead 8, option (a), on #7520) it lands, unchanged, with row NAV-HOME-FIX's fix, so it is green on arrival. What each click opens:

| Area | Logo opens | "Work" | Right? |
|---|---|---|---|
| Home `/home` | `/home` | crumb → `/home`; side heading not a link | logo yes; heading no (#3) |
| Prospects `/front-office/pipeline`, Leads `/front-office/leads` (Sales frame) | `/front-office/leads` | none; no `/home` link at all | **no (#1)** |
| Bookings `/front-office/bookings` | `/home` | none (Bookings area menu); one `/home` link | yes |
| Clients `/clients`, Cases `/cases` | `/home` | side heading not a link | logo yes; heading no |
| Studio / set-up `/content` | `/content` | none; "Staff home" link present | **no (#2)** |
| Settings `/platform/settings` | `/home` | side heading not a link | logo yes; heading no |
| Console `/system` | `/system/firms` | none | right: our own staff's console, not the Owner's |

Signed out on staging, `/clients` draws the case frame whose logo is `/cases` (`runtime/clients.tsx:90`); signed in on main it is `/home`.

**Smallest fix (screens lane; files only, no app code in this PR):**
1. `web/src/modules/front-office/sales/sales-frame.tsx:81`: `home="/front-office/leads"` → `home="/home"`, and add "Home" (`/home`) to the Sales side menu (or draw the Sales pages inside `PlatformFrame` with an `Area`, as Bookings does, so the staff menu's Work and Clients groups are there).
2. `web/src/App.tsx:155` (Studio frame): `home="/content"` → `home="/home"` for a firm staff member (keep `/content` only for our own content staff, if that is wanted).
3. `web/src/modules/platform/frame.tsx:106` `head()`: draw a group heading as a link to its `NAV_GROUPS[].home` (Work → `/home`; `nav-config.ts:16` already holds it).
4. `runtime/clients.tsx:90` and `runtime/cases.tsx:117,134`: `home="/cases"` → `/home` for staff (signed-out and fallback frames).
The check turns green when 1–3 land (row NAV-HOME-FIX).

## Known rough spots (item 4 of the brief)
| Spot | Still present? | Covered by |
|---|---|---|
| Conflict wording (conflict panel's status before the first check) | Not checked on staging (needs a prospect, signed in) | open PR [#7473](https://github.com/expat-ready/xpatready/pull/7473) (QA-1363, Major, Film 1 scene 3) |
| Retainer step wording | Not checked on staging; no retainer on the local copy | open PR [#7007](https://github.com/expat-ready/xpatready/pull/7007) (WORDING-RUNTIME-FORMS: retainers) |
| Case first-screen gap | Not checked (no case on the local copy, none reachable signed in on staging) | no open PR or row found by "first screen" in BACKLOG, BUGS or open PR titles: **Question for the tech lead: which row holds it?** |
| Questionnaire link | Not checked signed in | row IR-7 (questionnaire link page, branding); QA-1351 (case page, client questions); QA-1084 (demo scene 7, Conflict) |
| Logo on /trust | Present (#8) | QA-1130-FRAME after #7355 |

## How to finish the walk (for the tech lead)
Tours 2–6 signed in on staging need either (a) a founder-merged mode in `staging-walk.yml` that runs a read-only tour script as the smoke user (if that user is the firm Owner), or (b) a person signed in. This lane stopped there (brief step 1).
