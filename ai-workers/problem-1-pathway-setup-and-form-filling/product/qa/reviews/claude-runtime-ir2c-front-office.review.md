# Review round 1: IR-2c (runtime): the demo reset writes the Sample firm's front office

PR branch `claude/runtime-ir2c-front-office`, reviewed commit `dddc0d34a83ae64ae1ee10d51427985e632115cc` against origin/main
(HEAD `75bc0b7e79` adds only the PR body record; the code is the same). Reviewer: Opus, no earlier round on this PR.
Rules: root `REVIEW.md` (severity, rounds, verdict), `review-judgement-rules.md`, module cards `MODULE.demo.md` and
`front-office/MODULE.md`, `platform/firm-scope.ts`.

**2 Important, 2 Nit, 0 Pre-existing**

Risk class (REVIEW.md §5): the seed builds a staff permission context (the Owner's role keys) and acts with it, so I
treat this PR as touching permissions: each Important must be fixed, or resolved with a one-line reason, before Approve.
The PR body's plan line ("no permission, money or schema change") understates this.

## What I ran
* `check_ir2c_demo_front_office.ts` on my own isolated copy (rv_ir2c, :4433, `PLATFORM_IDENTITY=local`):
  **12 passed, 0 failed**. Run with `tsx --tsconfig api/tsconfig.json` (without it, esbuild refuses core.ts's decorators).
* Mutation claim checked by reading: without the skip at demo-front-office.ts:62, `Leads.add` replays the same lead
  (leads.ts:148-149) but `Prospects.engage` creates a new prospect every call (prospects.ts:186), so a second reset
  doubles the prospects and the snapshot check fails. The claim holds.
* Partial-failure probe on a fresh copy (evidence for I1, below).
* Browser walk, headless Playwright, as the Owner (user-R), at 1440 and 400 px: Pipeline, Leads, Daniel Haddad's
  prospect; axe WCAG 2.2 A/AA serious or critical: 0 on all three; no sideways scroll; 0 console or page errors.
  Screenshots: `/tmp/claude-0/s/621390347101/scratchpad/ir2c/` (pipeline-1440.png and the rest).
* Copy stopped afterwards (database and files removed). US$0, live AI off, no priced button.

Checked and sound: the firm wall (everything runs inside `withFirm(firmId)` as `xr_app`; no bypass use; the firm id
comes from `case_lookup.case_firm_id_of_key`); every Prisma read names the firm through `firmScope`; the production
guard (`sampleSeedDecision(process.env, { forceOn: true })` refuses `PLATFORM_ENVIRONMENT=production`, the same rule
as `seedSampleFirmsAsDemo`); the reset still deletes no front-office row; the solo firm gets nothing; a second reset
leaves leads, people, prospects, stage moves, services, checks, module events and staff audit lines unchanged; a
person's later value and a switched-off service survive the next reset; the audit lines and events are the services'
own (6 `lead.created`, 10 `lead.engaged` lines, 3 `prospect.stage_moved`, values, 1 `identity.checked`); manual leads
start no automation recipe (recipes start on web-form leads only), so the seed sends nothing.

## Findings

**I1 (Important). Partial failure leaves a lead half-seeded forever, and the reset cannot repair it.**
Bug class: non-atomic idempotency key. `api/src/demo-front-office.ts:62` skips a lead "whole" once its arrival receipt
exists, but that receipt is committed by `Leads.add` (its own transaction) before `engage`, `move`, `value` and
`identity.record` run (:68-75), each in its own transaction. Any failure after `add` (a transient database error, or
the stage check at :71, which runs only *after* `engage` has already written) leaves the lead engaged at the first
stage with no value or check, and every later reset skips it. The throw also stops the remaining leads for that run.
Evidence (fresh copy): Fees discussed (`PROPOSAL`) switched off, reset (`demo_front_office_failed` logged once),
stage switched back on, two more resets:
```
Amara|ENGAGED|180000|0   Lucas|QUALIFIED|240000|0   Mei|CONSULT|320000|0
Daniel|ENGAGED||0        Sofia|ENGAGED|295000|0     Noah|-||0
```
Daniel stays at Engaged with no value and no identity check; the board has values in 3 stages, not 4; the Done-when
fails for good on that database, and the demo's one repair tool (Reset) cannot fix it because it never deletes front-office rows.
Fix: (a) check every lead's stage key (and service label) against the firm's active stages *before the first write*,
returning `why` and writing nothing when one is missing; (b) resume each later step on its own record rather than the
receipt: engage (and then move and value) only when the lead has no prospect yet (`foProspect` by `leadId`, firm-scoped),
record the identity check only when no `foIdentityCheck` with its fixed id exists (the service already replays a fixed
`requestId`, so calling it again is safe). Add a fail check: a stage missing at the first reset writes nothing; once it
is back, the next reset gives the full board.

**I2 (Important). The Owner's context is not "as the platform's guard gives it": ended role grants still grant keys.**
Bug class: missing auth check (duplicated permission logic). `api/src/demo-front-office.ts:33-38` reads
`platform_role_grant` with no `ended_at is null` filter, and keeps every key, while the guard
(`platform/identity/service.ts:142,159-162`) takes only grants with `endedAt: null`, keeps only firm keys (`FIRM_KEY`,
keys.ts:21) and refuses a firm that is `DELETED` or `SECURITY_LOCK`. If a person in the demo ends user-R's Owner role (or
the firm is locked), every reset still writes leads, prospects and identity checks with Owner keys, and the audit says
that Owner did it. The raw query also reads `platform_role_grant` without the firm in its filter (firm-scope.ts header:
"every read … goes through firmScope"), relying on the database wall alone. The header comment and the PR body repeat
the "as the guard" claim, which the code does not meet.
Fix: read the staff row with Prisma as the guard does: `platformStaff.findFirst({ where: firmScope(firmId, { actorId,
status: "ACTIVE" }), include: { firm: { select: { status: true } }, grants: { where: { endedAt: null }, select: { role:
true } } } })`, refuse with a `why` unless the firm status is active, filter keys with the imported `FIRM_KEY`, and
return a `why` if the context lacks the keys the five calls need. Add a fail check: with user-R's grant ended, a reset
writes nothing.

**N1 (Nit). PR body, "On the demo" line: "Leads shows six, each Interested in a service" is not what a person sees.**
Bug class: claim not matching the screen. The Leads page opens on "Unassigned leads": "No unassigned leads". "Mine" and
"All open" show one lead (Noah Bennett), because engaged leads leave the open views. Say "Pipeline shows five; Leads
(Mine) shows the one open lead".

**N2 (Nit). The demo card's invariants do not name the new reset behaviour.** Bug class: module card out of date.
`api/src/MODULE.demo.md:12-24` asks for an invariant update when one changes. The rows file `MODULE.demo.rows/IR-2c.md`
lists entry points, tables and the test, not the rule. Add one invariant line: the reset and configured load write the
Sample firm's front office once per lead, through the front office's services as the Owner, in the firm's scope, never on
a bypass, and never delete it.

## Questions (left-out work, for the Lead's X-rows; not findings)
1. Every Pipeline card still shows "Not assessed", and the PR body's Why cites the audit's "Not assessed". IR-2c's
   Done-when does not cover it: a row for a seeded assessment, or a statement that it stays.
2. Every card and the prospect page show the Owner as "Representative (Sample)": the staff name keeps the suffix the row
   removes from people (PF-3's seed; IR-2a ribbon row?).
3. The seeded audit lines read "Staff <Owner id> engaged lead …" at reset time, so the prospect timeline says the Owner
   did it. Acceptable for Sample data, or should the seed's lines be marked (a change in the audit context, outside this
   row)?
4. A shared "staff context of a staff id" builder exported from `platform/identity/**` would remove I2's duplication for
   good; it is outside this row's touch limits.
5. The prospect page's Contact block shows the email only; the seeded phone is not visible there (seen in the walk, not
   traced to code).

## Journey test (reviewer role; the one journey score for this check)
Persona: the founder before an investor demo. Goal: "after Reset, the Sample firm's sales screens look like a working
firm". Journeys walked (headless Playwright, Owner session): J1 Reset, then Pipeline (main path); J2 open the Fees
discussed prospect: value and identity check; J3 Leads; J4 a later change by a person survives the next reset (test
script); J5 recovery: a failed seed, then a reset (I1 probe). Not tested: a visible headed walk, keyboard-only path,
LCP/CLS measurement (`JOURNEY_STRICT`), a real screen reader.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: five cards over Engaged, Qualified, Consult, Fees discussed, CAD 1,800 to 4,500 |
| Next step obvious | 1 | Cards offer "Move to…"; the prospect offers Convert, Mark lost, follow-ups |
| Plain words | ½ | Names plain; "Not assessed" on every card, Owner shown as "Representative (Sample)" (Q1, Q2) |
| Feedback and state | 1 | Column totals and "Open prospects by value" match the data |
| Correct data | 1 | Database: 6 leads, 5 prospects, values in cents, check `IN_PERSON` with last 4 only |
| Error recovery | ½ | J5: Reset cannot repair a half-seeded lead (I1); a person can repair it by hand |
| Accessibility and sizes | ½ | axe 0 serious at 400 and 1440 px, no sideways scroll; keyboard path not walked |
| Speed | ½ | Pages settled in 2.1 to 2.6 s including a fixed 0.8 s wait; LCP not measured |
| Visual quality | 1 | pipeline-1440.png: balanced board, no clipping |
| Trust and sources | ½ | Values are Sample but nothing on these pages says so yet (IR-2a, separate row) |

**Journey score: 7.5 / 10** (below the 8 pass line; no 0). Raising it: fix I1 (error recovery), then IR-2a's ribbon
(trust) and Q1/Q2 (plain words).

**Verdict: Block** (screen-skill wording) for the two Important findings below; in REVIEW.md terms, Changes: both
have clear fixes.

Reviewer: Changes dddc0d34a83ae64ae1ee10d51427985e632115cc
Open Important: I1 (half-seeded lead is skipped forever: preflight the stages, resume per step), I2 (Owner context
counts ended grants and non-firm keys, skips firm status: build it as the guard does).

---

# Round 2 (diff only): `git diff dddc0d34a8..8340b4ea03`

Head `8340b4ea03a0e46c92389580af26ae57979df957` (commits e82c75e765, 9de6915028, 8340b4ea03). I read only this diff
(REVIEW.md §6), and raise nothing outside it.

**0 Important, 2 Nit, 0 Pre-existing** (new in this round; round 1's items are referred to by number)

## Round 1 items
* **I1 fixed (root cause).** `demo-front-office.ts:52-56` now checks every stage key the file names (active, ACTIVE kind,
  Individual pipeline) and every service label before the first write, and returns a `why` with nothing written. Each
  later step resumes on its own record (:73-95). The lead resumes by its receipt. Engage runs only when the lead has
  no prospect. The move runs only while the prospect has Engage's single move, and the hard-coded `version: "1"` is
  right because a prospect's version is its move count (prospects.ts:159-166). The value is set only when it is null
  and no `prospect.value_set` line exists. The identity check is recorded only when its fixed id is not on file. My
  round 1 probe (Fees discussed off, then on) is now a check. "Stage off" writes no lead and no service. A lead left
  half way is finished by the next reset (its identity check is recorded).
* **I2 fixed (root cause).** `ownerContext` (:33-42) now reads the staff row with Prisma under `firmScope`. It takes only
  grants with `endedAt: null` and refuses a firm that is DELETED or SECURITY_LOCK, a person who is not ACTIVE, or a
  person with no current grant. It keeps only `FIRM_KEY` keys. This matches `authenticateIn` (service.ts:142-162) on
  everything that applies without a session. New check: with the Owner's grants ended, a reset writes no lead.
* **N1 fixed** (PR body). **N2 fixed** (`MODULE.demo.md` invariant line added; the rows file is reworded to match).

## The AUD-1a change (e82c75e765), as asked
The change is sound, but it narrows coverage. DW3 counts every line the reset adds to the platform-audit workspace.
The seed's service lines (`staff:<Owner>`: lead.created, lead.engaged, …) are real, expected lines of the first reset.
They are not bypass lines, and the seed runs in `withFirm` with no bypass use. So running DW3 after one setup reset
tests the same rule DW3 always tested ("a reset adds only its own bypass lines"), on a reset where the seed writes
nothing. The narrowing: nothing now checks the platform-audit lines of a firm's *first* reset, the one that runs the
seed. If a later change gave the seed a bypass use, no check would catch it. See N3 below.

## New findings (in this diff)
**N3 (Nit). Nothing checks the first reset's audit lines.** Bug class: weakened check.
`tests/check_aud1a_insert_only.ts:188-192` discards the first reset unchecked. Fix: on that setup reset, check that the
lines it adds to platform-audit are the same two bypass lines per Sample firm plus lines whose actor is `staff:<Owner
id>` on `fo_*` entities only (or the same check in `check_ir2c_demo_front_office.ts` on its first full reset).

**N4 (Nit). One stuck lead still stops the leads after it, on every reset.** Bug class: failure not contained.
`demo-front-office.ts:85` calls `engage` with no `try`. The preflight removes the case that always fails. One case
remains: a person closes a half-seeded lead (no prospect yet), so `engage` answers `LEAD_CLOSED` on every later reset,
and any later lead in the file that is not yet seeded never is. It needs a failure first, so this is a Nit. Fix: a
`try/catch` per lead that logs (`logPort.error`, the lead's index only) and goes on to the next lead.

## What I ran (round 2)
* `check_ir2c_demo_front_office.ts` on a fresh isolated copy (rv_ir2c, :4433, local sign-in): **16 passed, 0 failed**.
* `check_aud1a_insert_only.ts` on a fresh isolated copy (:4433): **42 passed, 0 failed** (DW3 PF-12b pass).
* Both copies stopped. I did not rerun the builder's mutations. By reading the code, mutation A (engage when a prospect
  exists) breaks "a second reset changes nothing". Mutation B (ended grants counted) breaks the new I2 check.
* I tried a direct count of the first reset's platform-audit lines by actor. A safety check refused that compound
  command, and I did not rerun it, so N3 rests on reading the code.

Journey score unchanged from round 1 except error recovery: Reset now repairs a half-seeded lead (½ → 1), so **8 / 10**
(pass; no criterion at 0). No new screen work in this diff.

**Verdict: Approve.** No open Important. I1 and I2 were fixed at the root cause and each has a failing check. As a risky
PR (permissions, REVIEW.md §5), each Important is fixed, not just resolved. N3 and N4 are optional.

Reviewer: Approve 8340b4ea03a0e46c92389580af26ae57979df957
