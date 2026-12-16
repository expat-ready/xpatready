# RQ-03 fresh review: whole head (REVIEW.md §6, after the round limit)

**0 Important, 2 Nit, 0 Pre-existing (new)**

* PR #6635, branch `claude/runtime-rq03`. Reviewed head: **b06e0ce1450be184a9df3f2a13d1420235704f2f**, the whole diff `origin/main...b06e0ce1`. The brief named 4195308c. The coordinator then reported one more commit, b06e0ce1, which splits the audit line into two calls with literal entities (`fo_company` or `fo_person`) for CI `fast`'s `check_case_feed.ts`. I read that commit too: the behaviour is the same, the record is the same, and only the `entity` literal is chosen by the party's kind.
* Read: BACKLOG row RQ-03, `design/rq-rows-shape-2026-11-24.md` §3 "RQ-03", the PR body and comments file, root `REVIEW.md` and `rules/review-judgement-rules.md`. The earlier `review.md` and `break-report.md` were context only.
* Risky PR (permissions and the conflict-of-interest gate, `agent/case:create`). No Important is open, so §5 is met.

## What I ran (isolated copies on :4699, never :4400, live AI off, US$0)
* `check_case_rq03_second_case.ts` at 4195308c on copy `fr_rq03`: **38/38, exit 0**.
* The same test after fast-forwarding to b06e0ce1, on a fresh copy `fr_rq03b`: **38/38, exit 0**. The copy was stopped afterwards (its database and files removed).
* ESLint on `web/src/runtime/clients.tsx` and `api/src/case-clients/open-for-client.ts`: exit 0, so the gates check's `react-hooks/refs` error is gone.
* Screenshots read: `screens/RQ-03/screenshots/rq03-panel-error.png` (1440) and `rq03-panel-375.png`.

## What the row asks, against the head
| Done when / design point | Where | Held? |
|---|---|---|
| `POST clients/:id/cases`, staff, `agent/case:create`, through `createCase` with `by = staff:<id>` | `runtime.ts` (controller line, `openCaseForClient`) | Yes. P1's sweep and the QA-621 sweep pin it. |
| Firm checks as `openCaseFromOffer`, another firm's client 404 | `open-for-client.ts` firm/key check plus a client read by `firmKey`. `Clients.newCaseOptions` uses `clientOfFirm` | Yes (A3, both routes) |
| Conflict check kept: the latest clearing check, unchanged (Lead 6, Q2) | `gate.ts clearanceOfParty`, called before the opening and again in the opening's transaction under `lockParty` | Yes (A2 REQUIRED, STALE, then 201). The mutation is in the PR body. |
| POTENTIAL_CONFLICT refused (the tech lead's ruling) | `cleared()`: 409 `CONFLICT_CONSENT_NEEDED` | Yes (A2 break M3 line) |
| Plan limit, create-request key | `createCase`'s own lock, limit and replay. The door's own replay is checked first (break m1) | Yes (A4, A5 including two at once and a reused key) |
| `case.opened` with `prospect_id: null` in the transaction | `inTx` | Yes (A1) |
| New case button on the client page; keyboard; axe at 375/1024/1440 | `clients.tsx` `NewCasePanel` | Yes (B1) |
| CS-W3 census | `check_csw3_firm_scope.ts` 70 / 58 PROVEN | Listed. The builder ran it at 165/165; I did not run it again. |

Points I checked and found sound:
* **Lock order:** `case-open:<firm>` (createCase), then `fo-conflict:<firm>:<party>` (inTx). No other path takes the party lock and then the firm's opening lock. The conflict service and retainers take only the party lock, and `prospect-won.ts:88` takes only the opening lock, in its own transaction.
* **Stale read (A622):** the offer state, the company contact and the clearance are all read again inside the opening's transaction, after the locks. The client's kind and name are compared again (`CLIENT_CHANGED`).
* **Replay:** the door's replay looks only at this client's case with that key. A key from another client's case falls through to `createCase`, whose fingerprint (which includes `clientId`) refuses it with 409.
* **`party!`** in the audit line is reached only after `cleared(clearanceOfParty(...))`, which refuses a null party (REQUIRED).
* **Last commit (refs):** the three refs are read only in effects and event handlers, never during render.
* **b06e0ce1:** both branches give the same detail, before and after values. Only `entity` differs, and it matches the earlier ternary.

## Findings
1. **Nit: test gap (company path).** `open-for-client.ts:76-82` (contact checks), `:100` (contact checked again in the transaction) and `clients.tsx` (contact select) have no line in `check_case_rq03_second_case.ts`. A company client's New case is proved only by reading the code and by the breaker's run on 77d454ca. It is not a "Done when" line, so it does not block. Fix: one A-line with a won company client (pick a contact, get 201, and the principal is that contact), plus one 422 `PRINCIPAL_NOT_A_CONTACT`.
2. **Nit: cleaner form.** `clients.tsx` `NewCasePanel`: `React.useRef(crypto.randomUUID())` makes and throws away a UUID on every render. Fix: `const [key] = React.useState(() => crypto.randomUUID())`.

Earlier findings, referred to and not raised again: round-1 I1 (an undone Convert) is fixed and proved by A7 and B1. N2/m3 (a conflict refusal is a dead end for a client from no prospect) and N3 ("Other change" on the Timeline, still visible in `rq03-panel-error.png`) are follow-ups named in the PR body. Pre-existing P1 and P2 are already listed for the tech lead to row.

## Questions (left-out work, REVIEW.md §1)
* Nothing new. The follow-ups in the PR body (N2/m3, N3, N4, P1, P2) cover what the row leaves out. A signed-in opening in a real production setup still needs a Cognito pool. As with QA-621, it is proved here by the local A1 plus the `staff:` sweep.

## Journey score (reviewer role, the one score for this check): 8.5/10, pass
Journeys: the case officer opens a second case for Rhea Sample from her client page (main path, keyboard only). Alternate and error paths: Open with no program; a client whose offer is still open (no button); an undone Convert (no button); Cancel; another firm's client by URL (404). The data underneath is checked by the test (one case, the key, `case.opened`, the audit line naming the check).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | B1 opens the case and moves to it |
| Next step obvious | 1 | Button beside "Cases"; the panel says it needs a conflict check |
| Plain words | 1 | Panel and refusals in plain sentences |
| Feedback and state | 1 | Busy state, a toast with the case number, focus on the alert |
| Correct data | 1 | A1/A5 read underneath |
| Error recovery | ½ | Field errors recover. A conflict refusal gives no link to where a check is recorded (N2, follow-up) |
| Accessibility and screen sizes | 1 | axe clean at 375/1024/1440, keyboard only, focus returns on Cancel |
| Speed | ½ | Not timed against the `STANDARDS.md` §9 budgets; no `JOURNEY_STRICT` run |
| Visual quality | 1 | The panel fits at 375 and matches the page |
| Trust and sources | 1 | The simulated login is marked "Simulated" and labelled as demo chrome |

Not tested: a real screen reader, an intended user's unaided walk (D17/D20, with the founder), a company client's walk (Nit 1), and the `STANDARDS.md` §9 timings.

Fresh reviewer: Approve b06e0ce1450be184a9df3f2a13d1420235704f2f

Verdict: Approve b06e0ce1450be184a9df3f2a13d1420235704f2f
