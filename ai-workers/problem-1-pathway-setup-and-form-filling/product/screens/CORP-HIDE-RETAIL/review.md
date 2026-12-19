# CORP-HIDE-RETAIL review, round 1 (R1.80, founder decision P-1121: a retail-only firm sees no corporate items)

Commit reviewed: a6b5472c9afb342e34b5885aa83311df0c8495cb (branch `claude/runtime-corp-hide-retail`, PR #7871). Independent reviewer: a fresh context that did not build the row.
Contract: the brief `night/briefs/2026-12-19-4.md` on `lead/2026-12-18-l21b`. There is no `concept.md`, so the brief is the spec. Not a risky PR under REVIEW.md §5: no new permission key, no schema, no migration, no CI change.

**2 Important, 3 Nit, 0 Pre-existing**

Verdict: Ship after fixes (Changes). Both Important findings have small, clear fixes.

## What I ran (isolated copy `rev_corphide` on :4462, PLATFORM_IDENTITY=local, AI_LIVE=off, stopped and dropped after each run)
* `check_corp_hide_retail.ts`: **21/21, exit 0**. CORP-NAV `check_corp_nav_browser.ts`: **44/44**. CORP-FILTERS `check_corp_filters_browser.ts`: **46/46**. From prototype/ it needs `--tsconfig studio/api/tsconfig.json`, otherwise tsx stops on decorators before any check runs.
* `npm run typecheck`: no new type errors (15 known). `eslint` on the 9 changed code files: clean.
* My own reviewer walk (`journey-test-reviewer-2026-12-19.md` beside this file): Owner using only the keyboard, 1024 px and 200 % zoom, the Sales / Intake role, a Case Officer, the refusal shown on screen, two changes at once, and old addresses.
* CI on the head: `pr-rules`, `guard` and `walk` pass. `ci`, `pr-suites` and `gates` were skipped when I looked, so "CI green" is not proven yet.

## Brief checklist
| Brief line | Result |
|---|---|
| One setting, on by default, so no firm changes by itself | Met. `case-kind.ts:19-23` `corporate.work`, default true. Test H1 and H5 confirm no stored row is needed. |
| `corporateOffered` and `GET /api/runtime/corporate` = plan AND switch | Met. `case-kind.ts:32-38`, and `employers.ts:59` calls it. |
| `frame.tsx` untouched, places 1 and 2 follow with no edit | Met. Not in the diff. The test shows the menu and both list filters at 1440 and 390 px. |
| Places 3-5 hidden | Met. `pipeline-page.tsx:211`, `lead-page.tsx:238`, `reports-page.tsx:157`. |
| Off refused, in words, with a company client / corporate prospect / open corporate case | Met at the moment of the change (`corporate-work.ts:49-55`). See Important 1 for what can happen after it. |
| Owner/Admin only, one audit line | Met. `@PermissionKeys(agent/firm-capability:manage)` plus a check inside the service. Test H4 gives 403. My walk: two PUTs at once give one `changed:true` and one audit line. |
| Not a permission | Partly. `employers.ts:88,101,130` now answer 404 / null when the switch is off. See Important 1. |
| At most one data-only migration | None. Accepted: `readSetting` needs only the code registry, `writeSetting` upserts the definition row on every write (`settings.ts:169`), and the sample seed syncs definitions when stale. |
| Other firm unaffected | Met (H5). |
| Deviation (`useCorporateChoices`) | The reason is sound. Pure `useCorporateOn` would hide Pipeline's switch and "Engage as Corporate" from Sales / Intake in every corporate firm, which breaks "no firm changes by itself". I walked it and it works (off: 0 switches, on: 1). No test covers it: Important 2. |

## Findings
| # | Tag | Where | Bug class | Finding and fix |
|---|---|---|---|---|
| 1 | Important | `api/src/features/corporate-work.ts:47-54`, `api/src/case-kind.ts:38` (and the gates it now drives, `employers.ts:88,101,130`) | check-then-act invariant (stale read, A622) | The brief's rule "nothing that exists is ever hidden" is checked only when the switch changes. After it is off, the server still creates corporate records: `POST /front-office/leads/:id/engage/corporate` (`sales/corporate/routes.ts:35`) never reads the switch. So a Sales tab with the Engage panel already open on Corporate, a prospect type change, or the race below adds a corporate prospect or company client that is then hidden. The Pipeline has no Corporate switch, Reports has no client type, and the employer list and page answer 404. That also contradicts the PR body's "no route is refused because of it". The advisory lock serialises only switch changes, and the prospect insert does not take it. The breaker's report beside this file reproduced the race in 1 of 6 parallel runs (stored `false` with 1 prospect). **Failing scenario:** turn the switch off (200), then engage a lead as Corporate through the API (201). `/runtime/corporate` still says `on:false` and the prospect is reachable only by typing `?type=CORPORATE`. **Fix (smallest, no new permission):** make the answer `plan AND (switch on OR anything corporate on file)`. `corporateOffered` reuses `corporateOnFile` plus the prospect count, as cheap `exists` reads. Then any record that arrives brings the menu, the choices and the employer routes back by itself. Add a test line: off, engage Corporate through the API, and all five places plus the employer list come back. |
| 2 | Important | `web/src/modules/platform/corporate-choices.ts:14-17`; `tests/check_corp_hide_retail.ts` (no line) | untested branch (claim the tests do not prove) | The stated deviation adds a second read for people without `agent/case:show`. No test signs in as such a person, and no existing browser suite checks what Sales / Intake sees on Pipeline or a lead. **Failing scenario:** replace line 17 with `return viaCases;`. `check_corp_hide_retail.ts` still passes 21/21, yet Sales / Intake in every corporate firm loses Pipeline's Corporate switch and "Engage as Corporate". That is the very change for unchanged firms the deviation exists to prevent. **Fix:** add H6. Grant SALES_INTAKE to a Sample staff member, as `check_sales_role.ts:85` does, and restore the grant at the end. Check the Pipeline switch and the Engage Corporate radio: shown when on, absent when off. |
| 3 | Nit | `web/src/modules/front-office/sales/pipeline-page.tsx:201`; `web/src/modules/platform/reports/reports-page.tsx:157` | hidden filter still applied | With the switch off, `?type=CORPORATE` still opens the Corporate board ("Employers you are working, by stage.") with no switch to go back. `?clientType=CORPORATE`, from an old address or a saved view, still filters every Reports card with no visible control. Cases and Clients already ignore `kind` when it is not offered (`runtime.ts:1246`). Fix: when `!corporate`, read the type as INDIVIDUAL and drop `clientType`. |
| 4 | Nit | `web/src/modules/platform/settings/advanced-page.tsx:64` | stale wording (rule 99) | The page header still says "Escalation and At-risk marks are on unless an Owner or Admin turns one off", although there is now a third switch. Fix: mention "We also work for employers" in it. |
| 5 | Nit | `api/src/features/corporate-work.ts:52-54` | refusal words incomplete | A Lost corporate prospect counts as "on file", which is right, but the default Pipeline view hides Lost, so the Owner cannot find what blocks them. Fix: add where to look, e.g. "(Pipeline › List, Stage: Lost)", when a prospect is counted. |

## D1-D20 (one line each)
D1 fit: the five places and the refusal are met. Important 1 leaves "nothing that exists is hidden" open · D2 data integrity: one audit line, two changes at once give one line. The race (Important 1) can store off with a record on file · D3 reuse: PF-3 settings, the existing SwitchRow and existing permission key, no new table · D4 rule integrity: one answer (`corporateOffered`) for all five places · D5 stability: double PUT gives one change, a reload keeps the state, a refusal shows the stored value · D6 governance: audit line carries the actor, from and to · D7 AI trust: N/A (no AI) · D8 orientation: Settings › Advanced crumb · D9 flow: the menu disappears at once without a reload (my walk) · D10 words: plain, see Nits 4 and 5 · D11 feedback: toast "We also work for employers: turned off", and the refusal shows at the row with role=alert · D12 visual: the same card as the other switches (screenshots 1440, 1024, 200 %) · D13 accessibility: axe shows 0 serious or critical issues, on and off, refusal included. The switch is reached by Tab and turned with Space, focus is kept, nothing scrolls sideways at 1024 px or 200 % · D14 team look: the existing switch pattern · D15 speed: the switch answers in 94 ms · D16 testability: each Done-when line has a pass and a fail. The mutation in the PR body is credible. The deviation is untested (Important 2) · D17 and D20: simulated only · D18 provenance: N/A · D19 closure: Film 1's firm can be made retail-only from a screen with no SQL.

## BIC-01-BIC-20 (EXPERIENCE.md §6)
N/A: §6 scores case-side screens. This row changes Settings › Advanced and hides choices in Sales, Reports and the list filters. No case workspace screen is added or changed.

## Graph and scaffolding
The new route `GET|PUT /api/platform/corporate-work` is named by `check_corp_hide_retail.ts` (H1-H5). No demo step depends on scaffolding: the switch is changed on the product's own screen. I did not regenerate `GRAPH.md`.

## Questions for the tech lead (left-out work, P-582)
* Q1: Should a retail-only firm's server also refuse new corporate records with the switch off (a 409 in words), on top of or instead of Important 1's "comes back by itself"? The brief rules out a permission, not a business refusal. Either one closes Important 1. I suggest the smaller fix.
* Q2: Film 1 (Mon 21 Dec) needs only Maple & Harbour switched off on staging. This PR deliberately changes no real firm, so who flips it, and when, is a staging step to list.

## What I could not check
A real screen reader. An intended user walking it unaided (D17, D20 stay with the founder). CI `ci`, `pr-suites` and `gates` on this head (skipped when I looked). Staging.

Reviewer: Changes a6b5472c9afb342e34b5885aa83311df0c8495cb

---

# Round 2 (diff only, P-277: `git diff a6b5472c9a 8b2defb34f`)

Commit reviewed: 8b2defb34fbbe19680803bc58dab89bbeea66704. Judged against Lead 21's round-2 rule: show = plan allows AND (switch on OR any corporate record: a company client, a corporate prospect in any state, a corporate case in any state), computed in one place on the server; refusal kept, a Lost prospect named as lost; employer routes never read the switch; breaker Minor 1 and the failed-read part of Minor 3 fixed; "other firm unaffected" compares before and after; one pass and one fail line each.

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran
Isolated copy `rev2_corphide` on :4464 (PLATFORM_IDENTITY=local, live AI off, US$0), one command with the stop on exit: `check_corp_hide_retail.ts` **37/37, exit 0**, copy stopped and its database dropped. I did not rerun CORP-NAV or CORP-FILTERS: the diff does not touch `frame.tsx` or the list filters, and they run in `pr-suites`.

## Round-1 findings
| Round 1 | Status | Evidence in the diff |
|---|---|---|
| Reviewer I1 / breaker M1 (records added after off stay hidden) | Fixed (root cause) | `employers.ts:52-56` `corporateShown` = switch on OR `corporateOnFile` > 0. `case-kind.ts:24-28` `corporateOffered` and `employers.ts:110` `module` both use it. A record that arrives after off brings everything back. H6 pass (prospect via the Engage API brings `/runtime/corporate`, `corporate_offered` and `offered` back) and H6 fail (all five places at 1440 px). |
| Breaker M2 (race between the refusal and a new prospect) | Fixed (made harmless) | The stored `false` with a prospect on file can still happen, but `corporateShown` shows the items anyway, so nothing is hidden. The Lead's rule says no lock is needed. |
| Breaker M3 (employer routes 404 when off) | Fixed | `employers.ts:82-85` `on()` is the plan only again. The gates at `:114`, `:127` and `:156` therefore never read the switch. H6 pass (no permission): list 200 when off. H6 fail: a company client arriving while off is listed and opens (200). |
| Reviewer I2 (deviation untested) | Fixed | H7 makes user-O SALES_INTAKE (no `agent/case:show`, asserted), checks the Pipeline switch and Engage Corporate while on (pass) and while off (fail), and restores the grant in `finally`. The PR body's mutation (Sales read answers `false`) gives 36/37, failing H7 pass. That is credible: H7 is the only line that walks a person without `agent/case:show`. |
| Reviewer Nit 3 / breaker m1 (old address applies a hidden view) | Fixed | `pipeline-page.tsx:202-204` drops `type` when `corporate === false`. `reports-page.tsx:101-102` never sends `clientType` while hidden. `useCorporateChoices` now returns `null` while it is not known, so nothing is dropped early. H8 pass and fail for each. |
| Reviewer Nit 4 / breaker m3 words | Fixed | `advanced-page.tsx:64`: the header covers every switch. The missed-deadline note now names its two switches and sits below the new row. |
| Breaker m3 failed read | Fixed | `advanced-page.tsx:89`: a Notice in words. H9 pass (forced 500) and H9 fail (the other switches still show). |
| Reviewer Nit 5 / breaker m2 (Lost prospect not findable) | Fixed | `corporate-work.ts:52-56` counts lost and not-lost prospects separately and says where to look. H3b pass and fail. Closed corporate cases now count (Lead 21), H3b closed-case pass and fail. |
| Breaker note (H5 needed a fresh database) | Fixed | H5 fail compares the other firm's audit lines before (`soloStart`) and after, and checks its value is not off. |

All Lead-21 points have a pass and a fail line. The "switch or record" half is computed once (`corporateShown`). See Nit R2-2 for the plan half.

## Findings (round 2, only in the diff)
| # | Tag | Where | Bug class | Finding and fix |
|---|---|---|---|---|
| R2-1 | Nit | `web/src/modules/platform/settings/advanced-page.tsx:106`; `api/src/features/corporate-work.ts:25` (WORDS) and `:34` (comment "plan AND switch") | state shown contradicts the words | The new state "switch stored off, items shown because a record arrived" (H6) shows the row as Off with the words "Off hides the Corporate menu…", while the menu is visible. The GET already returns `offered: true`, but the row does not use it. Fix: when `!on && offered`, add one line under the row: "Shown anyway: your firm has a corporate record on file." Also update the comment at `:34`. |
| R2-2 | Nit | `api/src/case-delivery/corporate/employers.ts:110` vs `api/src/case-kind.ts:24-28` | duplicated rule (two readers of one answer) | "plan AND shown" is written twice. `module` reads the plan with the clock port (`on()`), while `corporateOffered` now uses `Date.now`, because its `now` parameter was dropped. Under a moved platform clock, the menu and the list filters could disagree. Fix: `module` returns `corporateOffered(this.db, ctx.firmId, () => this.clock.now())` (keep the `now` parameter), so the whole answer lives in one function. |
| R2-3 | Nit | `product/qa/reviews/claude-runtime-corp-hide-retail.pr-body.md:54` | stale wording | The Explainer still says off is allowed only while there is no "open case". Since round 2, any corporate case counts, closed ones too. Fix: "…no company client, corporate prospect (lost ones too) or corporate case." |

No Important. Not a risky PR (REVIEW.md §5: no permission key, schema, migration or CI change), so LR-133 (each Important on a risky PR is fixed or resolved first) does not apply.

## Journey score
Rescored in `journey-test-reviewer-2026-12-19.md` (round 2 section): **9.5 / 10**. It is based on the diff and the browser lines of this run (H6-H9), not a new hand walk.

## What I could not check
CI on this head (I did not query GitHub, as instructed), a real screen reader, an intended user unaided (D17, D20), staging. Q2 from round 1 (who switches Maple & Harbour off on staging) is still open for the tech lead. The PR body lists it.

Verdict: Approve 8b2defb34fbbe19680803bc58dab89bbeea66704
