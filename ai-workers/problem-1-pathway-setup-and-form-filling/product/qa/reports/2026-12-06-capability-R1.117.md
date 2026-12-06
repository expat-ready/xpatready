# qa capability R1.117 — 6 Dec 2026 (after #5260, PF-117 part 2)

Run: cloud qa for Lead 36 (Opus 5.5 medium, P-788) · main `fb0f945a2` (holds #5260's merge `115e88aed`, 6 Dec 02:53 UTC) · no isolated copy started, no walk · live AI off, US$0, no priced button.

## Verdict
**Partial — parts missing: PF-117 part 3. No verdict (P-606: not all parts merged).** Clauses unchanged from 5 Dec (1 of 4 confirmed); none re-scored, since the walk the brief asks for ends on screens that are not on main.

## Parts read (BACKLOG PF-117, 3 PRs)
| Part | What | On main? |
|---|---|---|
| 1 schema + runtime: invites | [#4951](https://github.com/expat-ready/xpatready/pull/4951) | yes (walked 5 Dec, `2026-12-05-capability-R1.117.md`) |
| 2 schema + runtime: deactivation destroys factors, sign-in domain check, account managers and handover | [#5260](https://github.com/expat-ready/xpatready/pull/5260) | yes (`115e88aed`; `tests/check_pf117_deactivate_handover.ts` on main) |
| 3 screens: Staff page, Invite form, row actions with step-up, handover prompt, firm page's account manager, accept-invite page | [#5281](https://github.com/expat-ready/xpatready/pull/5281) | **no** — open, draft, no label (read 6 Dec) |

Evidence on main `fb0f945a2`: `web/src/modules/system/staff-page.tsx` is still the placeholder (`<ComingSoon path="/system/staff" />`); there is no `accept-invite-page.tsx` and no `tests/check_pf117_staff_browser.ts`. QA-875 (the emailed link opens the firm Studio) stays open: part 3 fixes it.

## Why no walk
The brief: "If one is missing, record it and give no verdict (P-606)". Every R1.117 clause (invite on approved domains, deactivate, reactivate, reset two-step, account-manager handover) is walked by screen first; with the Staff page a placeholder, a by-screen walk cannot reach any clause. The API-only half of part 2 is re-walked with part 3 in one round, so the clauses are scored once, on the whole.

## Next
When #5281 merges: a fresh isolated copy, every clause by screen (Staff page, step-up, accept-invite, handover prompt, firm page) and by API (domain refusal at invite and at sign-in, factors gone after deactivation, reactivation as a new hire, reset two-step forcing a new set-up, handover audited and refused to Support, "account manager inactive" never on a firm route, storage alert to the team inbox), then the clause-by-clause verdict here and in `qa/clauses.tsv`.

## Questions for the Lead
None.

## Suggestions
None new.
