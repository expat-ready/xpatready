screens: IR-4 — "Get your firm ready" checklist on the staff Home

**IR-4 (Lead 44 via the founder desk; second track, investor-ready rows; brief `product/design/second-track-IR-rows-2026-12-07.md`), screens lane.** No migration, no schema change, no shared contract changed. Live AI off, US$0, no Stripe call, no priced button pressed. Nothing on the 13's touch lists is touched: the new code only reads identity's `staffOf`/`AnyStaff` and the billing table, and changes no file under `api/src/platform/identity/**`, `api/src/platform/billing/**`, `prisma/**` or `deploy/**`.

## Explainer
What changed: a new firm's Home now opens with "Get your firm ready": "0 of 6 done" and six steps, each a link to the page where it is done: Add your logo and colour (R1.23), Invite your team (R1.20), Set your hours (R1.41), Turn on your web enquiry form (R1.26), Upload your retainer template, Set up billing. Each step ticks itself from what is stored, so nobody ticks anything by hand. A person sees only the steps they may do; "Set your hours" is everyone's own. The list goes away once all of a person's steps are done.
Why: the investor-ready audit (#5503, section 5, fix 4): a new firm landed on an empty Home with no next step.
What could break: Home's first section moves down by one card for firms not yet set up; nothing else reads the new route. A held firm (402) shows no checklist (the hold banner already says why).

## Concept (small, P-352; the brief asked for it inside the PR)
* **Job:** a new firm's Owner (or Admin) knows the six things to do before the first client, and where each is done, from the first page after sign-in.
* **Masters and links:** no new table and no flag of its own. Each step reads the same stored state its own page writes:

| Step | Done when (stored) | Shown to (the key its page's write route asks) | Opens |
|---|---|---|---|
| Add your logo and colour | `platform.branding.logo` AND `platform.branding.colour` set (not null) | `agent/settings:edit` (Owner, Admin) | `/platform/branding` |
| Invite your team | a second staff member, or an invitation not revoked | `agent/staff:manage` (Owner, Admin) | `/platform/team` |
| Set your hours | one of MY availability sets saved (version past 1) or a second set; the page's first read makes "Normal hours", which does not count | everyone (own hours need no key, FO-3st2) | `/account/availability` |
| Turn on your web enquiry form | an enabled web form | `agent/prospect:configure-form` (Owner, Admin) | `/front-office/settings/web-form` |
| Upload your retainer template | an active RETAINER template | `agent/retainer:configure-template` (Owner, Admin) | `/front-office/settings/retainer-templates` |
| Set up billing | the subscription has a Stripe subscription id (the card checkout's result) or is ACTIVE; read from the row, never a Stripe call | `agent/subscription:pay` (Owner, Admin) | `/settings/billing` |

* **Rules:** BR-1 a step is done only from stored state; BR-2 a person sees a step only with the key its page's write needs (Owner holds them all); BR-3 hours are each person's own; BR-4 "n of N done" in words, done also said in words ("Done") and an icon, never colour alone; BR-5 the section is drawn above "Needs you" while any of my steps is left, and not at all once all are done or the firm is held.
* **Layout:** one card in the Home column, the same card style as "Needs you"; heading, count, a thin decorative bar (aria-hidden), then one row per step: an open circle and the step as a link, or a tick, the step struck through and "Done"; one muted line under each says why.
* **Walk by screens (1440 px):** new firm's Owner signs in → Home "0 of 6 done" → Set your hours → Availability → Save hours → back on Home the step reads Done. A Case Officer of the same firm sees "0 of 1 done" with Set your hours only; after saving their hours their Home has no checklist. The next capability's first step (Branding, Team, Web form, Retainer templates, Plan and billing) opens from each link.
* **Best in class (P-352):** the shape of the "setup guide" in Stripe's and Shopify's dashboards (a short counted list, each step linking to the place it is done, ticked by the product, gone when finished); unlike them, no step is ticked by a click on the checklist itself.
* **Not here (no invention, A73):** no "Dismiss" control and no per-step "Skip": not in the brief; question 1 below.

## Plan
1. `api/src/platform/home/firm-ready.ts`: `GET /api/platform/me/firm-ready` (`@AnyStaff`, read-only), `itemsFor(keys)` filters, `FirmReadiness.check` reads only the steps asked, each through `firmScope`; registered in `api/src/features/platform-firm-ready.ts`.
2. `web/src/modules/platform/home/firm-ready.tsx`, placed first in `home-page.tsx`.
3. `tests/check_ir4_firm_ready_browser.ts` on an isolated copy.

## Done when; stop after 3 tries on any step
* A new firm sees 0 of N → `tests/check_ir4_firm_ready_browser.ts` FR1 pass lines (API and page: "0 of 6 done", six steps in order, none done).
* Doing one item ticks it → FR2 pass (the Case Officer saves hours on Availability by screens; their step reads done and Home drops the list) and FR3 pass (colour then logo through Branding's routes; the step ticks only when both are set: "2 of 6 done").
* A non-Owner sees only their own items → FR1 fail line (the Case Officer gets only "hours", 0 of 1, on the API and the page) and FR2 fail line (the Owner's own hours stay not done).
Mutation: the key filter in `itemsFor` removed (`keys.includes(i.needs)` → always true) -> `tests/check_ir4_firm_ready_browser.ts` fails (run here: 12/15, FR1 fail line and both FR2 lines red; restored: 15/15).

## Checks and results
* `tsx studio/tests/check_ir4_firm_ready_browser.ts 4741 xr_studio_ir4` on an isolated copy (`isolated.sh ir4 4741 start AI_LIVE=off PLATFORM_IDENTITY=local`): 15/15, exit 0 (includes axe WCAG 2.2 A/AA clean and no sideways scroll at 1440 and 375 px, keyboard Tab and Enter to a step's page, no page error).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a new feature file); per `/next` §4 I ran the suites that read the files I touched, on the same copy (restarted with `PLATFORM_SYSTEM_IDENTITY=local`): `check_pf18h_home_browser.ts` 25/25, `check_pf16_banner_browser.ts` 29/29, `check_pf114_banner_browser.ts` 24/24, `check_bk384_names_browser.ts` 33/33, `check_pf18ns_bell_browser.ts` 28/28, `check_pf113_maintenance_browser.ts` 31/31, each exit 0. The PR's GitHub check runs the rest.
* `node product/tools/typecheck.mjs`: web 0 errors; api no new error after the fix (the 16 known ones unchanged).
* `npx eslint` on the changed files: clean. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413, exit 0.
* Module cards: rows in `api/src/platform/MODULE.rows/IR-4.md` and `web/src/MODULE.rows/IR-4.md`. Card unchanged: api-features (`api/src/features/MODULE.md`): the new feature file only registers the new controller and provider, the card's rule for feature files covers it. `module-cards.py tree` failures are pre-existing (FO-15s and PF-113 row files naming files on main; `MODULE.cases.md` 41 lines), not this PR's.
* Screenshots (git-ignored, on this copy for the reviewer): `product/screens/IR-4/screenshots/ir4-new-firm-owner-1440.png`, `ir4-new-firm-officer-1440.png`, `ir4-owner-375.png`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("firm ready", "getting started", "onboarding checklist", "setup checklist"), open PRs (#5590 IR-9 and #5142 are other rows), main's code (the W1 "setup checklist" is the combination setup, a different thing) and qa/BUGS.md; none.
Docs read: none (no new library API; react-query, lucide-react and zod used as elsewhere in Home)

On the demo: http://localhost:4400/home signed in as a staff member of a firm not yet set up shows "Get your firm ready"; sample-firm's Owner sees the steps it has not done yet (its billing and team are done).
Cost: US$0 (no model call, no Stripe call).

## Reviews
Reviewer: pending (screen-reviewer on Opus at the pushed head).

## Questions (also as 'Question for the tech lead' PR comments)
1. **Question for the tech lead: should the checklist have a "Hide this list" for a firm that will never use some step (for example no web form)?** Recommendation: not now; the brief lists none, and a hidden step would need a stored choice (a setting, no migration). A later row if the founder wants it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxU1YdMUie1ym9KhCD
