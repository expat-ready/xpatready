# PL-8 part 1 (CR-352): fresh review (P-303) of the public /status page

Commit 471c552f8cb234de8aa0d8f264be2cd3b7203469 (`claude/runtime-pl8-status`), round 1 for this reviewer, full head.
Rules: root `REVIEW.md`, `screen-review` and `journey-test` skills. Spec: `task-spec.py PL-8` "Done when". Journey report:
`journey-test-reviewer-2026-12-11.md` (9/10, pass). Paths below are under `prototype/studio/`.

**1 Important, 3 Nit, 0 Pre-existing.** Verdict: **Ship after fixes (Changes)**.

## Evidence run (isolated copy `pl8r` :4709, never :4400; US$0)
* `check_pl8_public_status.ts`: 16/16, exit 0. `check_pl8_public_status_browser.ts 4709 xr_studio_pl8r`: 16/16, exit 0 (maintenance on seen in 58 s, off in 58 s; axe 0 in every state at 1440/1024/375).
* My walk: keyboard path Pricing footer → /status; 1024 px at 200 % has no sideways scroll; a **fresh** load of /status during maintenance is not covered by PF-113's (maintenance mode) firm-app cover (only `/api/health/status` is called, 200); 300 parallel reads all 200 in 529 ms; `/API/HEALTH/STATUS` open, `/api/health/status/../../platform/me` still 503; other verbs 404.
* `graph.mjs --check`: exit 0.

## Done when, line by line
| Line | Met | Proof |
|---|---|---|
| Signed out, 200, five parts | Yes | P1 |
| Maintenance on → "Under maintenance" EN + FR within 2 min; off removes it | Yes | P2 (58 s each); S3, S4 |
| A failing health check shows that part Not working (fake) | Yes | S2 (each source), P3 |
| Footer and Trust link to it | Yes | P4; IR-13 L4 line updated |
| axe clean | Yes | P5 |
| No firm data (scan of the response) | Yes | S5 (planted facts and error words never leave), P6 |

Security points asked for: no firm data, error words, internals or secrets leave (answer keys fixed to `asOf, maintenance, on, parts, id, state`; the log line keeps only `e.name`); it cannot load the database (one shared reading per 30 s, single-flight, each source 5 s; maintenance from PF-113's 5 s cache); open during maintenance (`/api/health` prefix, `guard.ts:25`, S6) and not hidden by the cover (P2, my J3/J4).

## Findings
1. **Important: App reads Working while firm sign-in is down.** `web/src/modules/platform/status/contract.ts:119` tells the public App covers "Signing in, cases and the firm's pages", but `api/src/platform/status/public-status.ts:51` sets App from readiness only (database and job queue). PF-119 (Integrations status) already keeps a `firm-sign-in` check row (`api/src/platform/integrations/adapters.ts:80`: Cognito keys, Not set up when no pool). On a hosted server with Cognito failing, the public page says App Working while no firm can sign in. Bug class: **part mapping ignores an existing check** (wrong data on a public page). Fix: fold the row into App, for example `app = ready ok && rowState(firm-sign-in) !== "NOT_WORKING" ? "WORKING" : "NOT_WORKING"` (a stand-in reads Working, as for email), with a failing-first S2 case "firm-sign-in Not working → App and Client links Not working". The other fix, dropping "Signing in" from the hint, would leave a sign-in outage off the page.
2. **Nit: two full stops.** `web/src/modules/platform/status/public-status-page.tsx:208` with `contract.ts:129`: "Checked at Dec 11, 2026, 1:13 p.m.." (en-CA ends the time with "p.m."). Bug class: string join. Fix: drop the trailing "." when the time already ends in one, or write "Checked: {time}".
3. **Nit: no summary while parts are "Not checked yet".** `public-status-page.tsx:193` renders an empty live region when no part is Not working but one is "Not checked yet" (the first 5 minutes after a start, seen on :4709). Bug class: missing state words. Fix: a third summary, for example "{n} parts not checked yet."
4. **Nit: form fill fails open.** `public-status.ts:53`: when the database answers but `fill_queue_probe()` throws, `api/src/health.ts` sets `fill = null` → `ok: null` → IRCC form fill reads Working. Bug class: fail-open default. Fix: treat `ok === null` as Working only when `health.checks.database.ok` is true and the probe ran, or accept it as known and say so in the header comment.

## D1–D20 (one line each)
D1 requirement fit 4/5: every Done-when line met; finding 1 · D2 data integrity n/a (read-only, no writes) · D3 reuse 5: reuses Readiness, HealthService, Integrations, MaintenanceCache · D4 rules n/a · D5 stability 5: late or throwing sources read Not working, the page retries each minute and says when it cannot read · D6 freshness 4: "Checked at" shown (finding 2) · D7 AI n/a · D8 orientation 5: Frame breadcrumb "Status", title "Status · ExpatReady" · D9 flow 5: footer, Trust, and back to Trust · D10 language 4: plain words, both languages for maintenance (finding 3) · D11 feedback 4: finding 3 · D12 visual 5: team tokens, sizes 12/14/16/24 px (P-994) · D13 accessibility 5: axe 0, keyboard, 200 % zoom, 375 px · D14 team look 5: `Frame`, `Notice`, `Pill`, `PublicFooter` · D15 speed 5: 300 reads in 529 ms · D16 testability 4: each rule has a pass and fail; finding 1 untested because unmapped · D17 and D20: simulated only · D18 provenance 4: time shown, no source per part (by design) · D19 closure 5: footer and Trust reach it, maintenance reaches it.

## BIC scorecard (EXPERIENCE.md §6)
BIC-01 to BIC-20 are case-side checks; this is a public page with no case, person or form: all **N/A**.

## Questions for the tech lead (left out, P-582)
1. During maintenance App and Client links read "Working" under the "Under maintenance" banner (health, not availability). Should they read "Under maintenance" while it is on? Not a finding: the row says "from the existing health checks".
2. Public pages that read a closed route (`/pricing` reads `/api/public/plans`) show PF-113's cover, which does not link to /status. A link from the cover would be a new row, not this PR.
3. The builder's three questions (part 2 hosted page gate; client links' own check; "Not checked yet") stand; on question 2 I agree.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20); a hosted copy with real Cognito, SES and S3.

Reviewer: Changes 471c552f8cb234de8aa0d8f264be2cd3b7203469
