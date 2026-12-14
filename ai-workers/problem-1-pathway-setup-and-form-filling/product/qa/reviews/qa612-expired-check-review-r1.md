# QA612-EXPIRED-CHECK: review round 1

Row QA612-EXPIRED-CHECK (QA-612, decision P-1025; the firm's own rule P-735; legal point Unconfirmed: no counsel).
Branch `claude/runtime-expired-check`. Reviewed commit `2b1c047ed1f0348181e94dc1391a3e3280eec45d` (diff
`origin/main...2b1c047ed1`). While I reviewed, the branch moved to `1e36612b1c`, which adds only the PR body file
(`claude-runtime-expired-check.pr-body.md`) and no code. This verdict covers the code at 2b1c047ed1.
Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration or CI change.

**1 Important, 0 Nit, 0 Pre-existing**

## What I ran (my own copies, prefix `rvqa612`, ports +35000; never :4400)
* `run-suites.sh --only "check_qa612_expired_check.ts"`: PASS, 7/7.
* `run-suites.sh --only "check_fo13s_identity_browser.ts check_fo13i_identity.ts check_fo5s_retainer_screens_browser.ts"`:
  PASS 39/39, 27/27, 66/66.
* Prisma DATE comparison (`documentExpiry: { gte: new Date(today+"T00:00:00Z") }` on the `@db.Date` column). I ran a
  scratch database with rows expiring 2026-12-13 and 2026-12-14, set the session time zone to Asia/Kolkata,
  Pacific/Auckland, America/Los_Angeles and UTC, and counted `>= 2026-12-14`. Every zone gave 1, which is correct:
  Prisma compares as a date, so a positive-offset session moves nothing. Reading the rows back gives `T00:00:00.000Z`,
  so `toISOString().slice(0,10)` in `inDate` and in `list` is right. **No finding.**
* Mutations, each in a separate worktree (since removed):
  (a) the builder's own mutation (`inDate` always true, and the count ignoring expiry): 2 FAILs, as stated.
  (b) `gte` → `gt` in `countingChecks`: **7/7 PASS** (see I-1).
  (c) dropping `{ documentExpiry: null }` from `countingChecks`' OR: qa612 has no check without an expiry, and
  `check_fo13i_identity.ts` still passed **27/27** (see I-1).
* Other callers that count identity checks. I grepped `foIdentityCheck`, `fo_identity_check`, `identity-checks`, the
  warning text and `noCheckLine` across `api/src` and `web/src`. The only counting caller is the retainer Send (changed).
  These only copy or store rows, and none of them decides that a person is "checked": the demo seed
  (`demo-front-office.ts:92`, expiry 2031-05-14 in `samples/demo-front-office.json`), the person export
  (`person-export/services.ts:47`), the firm export, erase, merge and import. The web contract's `expired` field is
  read only by `identity-panel.tsx`. **Nothing is missed.**

## Findings

**I-1 (Important). Test proves nothing about two branches of the Send's rule (bug class: rule written twice, boundary untested).**
`api/src/front-office/compliance/identity/service.ts:73-76`: `countingChecks` writes the rule a second time, as a
Prisma filter (`documentExpiry null OR >= today`). The panel's `expired` uses the other copy, `inDate` (`:69`). The
tests prove only one branch of the Send's copy: an expiry before today does not count. Two claims have no test:
* "A document that expires today still counts today" (the doc comment at `:66-68`, and the row's "an in-date check
  still counts"). Mutation (b), `gte` → `gt`, passes all 7 checks. Day 0 of the test checks only the list's `expired`
  (`tests/check_qa612_expired_check.ts:241`); it never sends on the expiry day. With that mutation, on the expiry day
  the panel shows no "Expired" and no warning, yet the Send warns "No in-date identity check": the two copies disagree
  and no test notices.
* A check with no expiry (no document named, for example a referee) still counts. Mutation (c) passes both the qa612
  and FO-13i suites. That would be a regression against FO-13i: such a signer would get the warning again.

Fix (root cause): make the Send's count use the same `inDate`. For example, `findMany({ select: { documentExpiry:
true } })` and then `.some((r) => inDate(r.documentExpiry, today))`, so there is one rule. Add to
`check_qa612_expired_check.ts`:
(1) on day 0, before the clock moves, a Send for a signer whose only check expires on the firm's today: no warning;
(2) a Send for a signer whose only check has no expiry: no warning.
Each must FAIL under mutations (b) and (c).

## Checked and held (no finding)
* The firm's today in its own zone (`firmToday`, the same `dayIn` as FO-13i part 2). The refusal of a past expiry now
  goes through `inDate`, with unchanged behaviour (qa510 and FO-13i pass).
* Send: the warning code `NO_IDENTITY_CHECK` is kept. The answer and the audit line say "No in-date identity check …"
  only when checks exist and all have expired. The second count (`retainers/service.ts:628`) runs outside the
  transaction, but it only chooses wording on a warning that never blocks, so it is not a stale-read risk.
* Panel: the "Expired" Pill sits next to the date as a word, not colour alone. The every-expired Notice uses the Send's
  sentence word for word (`contract.ts expiredOnlyLine`), and its read-only and no-key bodies reuse the existing lines.
  In screenshot `product/screens/FO-13s/screenshots/expired-check-1440.png` (from my run) the expiry is Dec 12, the
  firm's today is Dec 13 in Toronto, and the Pill and Notice are correct. axe passes on that state (in the suite).
* The browser test's TODAY and YESTERDAY are in the firm's zone (`check_fo13s_identity_browser.ts:39-41`).

## Journey test (reviewer role; one score for this check)
Persona: an RCIC (licensed immigration consultant) on a lead page.
* J1: a person whose only passport check expired yesterday. The panel says "Expired" and gives the in-date warning.
  Held (suite, screenshot).
* J2: the same person, retainer Send. It sends, with the in-date warning on the answer and in the audit. Held (API
  suite).
* J3: a check expiring today shows no Expired and no warning on the panel. Held. The Send on that day is unproven (I-1).
* J4: the read-only and no-key roles see the existing lines. Held (FO-13s suite).
* J5: the expiry field still refuses a past date (422). Held.

I could not walk it in a visible browser in this session. Evidence is the suites, axe and the 1440 px screenshot.
D17/D20 (an intended user's walk) stay with the founder.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | "Record a check of a current document before the retainer is sent." |
| Plain words | 1 | "Expired", "No in-date identity check …" |
| Feedback and state | 1 | Pill on the row, Notice on the panel |
| Correct data | ½ | the expiry-day Send and the no-expiry Send are unproven (I-1) |
| Error recovery | 1 | J5 unchanged |
| Accessibility and screen sizes | 1 | axe in FO-13s; widths 375/1024/1440 in the suite |
| Speed | 1 | no extra request per row (one count plus one setting read) |
| Visual quality | 1 | screenshot |
| Trust and sources | ½ | the rule is labelled Unconfirmed: no counsel in code, but not on screen |

**Journey score: 9/10** (pass: 8 or more, and no 0).

## Questions / left out (P-582)
* The panel's `expired` comes from the list query. A page left open across the firm's midnight does not flip to
  "Expired" until the list is fetched again. Name it as an X-row if wanted.
* A retainer already sent (and awaiting signature) whose signer's document expires afterwards is not re-warned. This
  is outside this row.

**Verdict: Block** (REVIEW.md §4 wording: Changes, one open Important with a clear fix). Fix list: I-1.

Reviewer: Changes 2b1c047ed1f0348181e94dc1391a3e3280eec45d
