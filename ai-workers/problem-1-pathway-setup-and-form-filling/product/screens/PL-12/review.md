# PL-12 "Bring your clients" (R1.35, Contacts import from a spreadsheet): review, round 1

PR #7101 (draft), branch `claude/screens-pl12-bring-clients`, head 4268ab8559c6dc2c60eaf8b89c56b69ab75a0b6a. Reviewer, fresh
context; diff read: `git diff origin/main...HEAD -- ai-workers` (9 files). Isolated copy :4741 (db xr_studio_screens_pl12,
PLATFORM_IDENTITY=local, live AI off, US$0). Never :4400.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.**

## What I ran
* `tsx tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12`: **24/24** (BC1 60 CREATE, nothing written; BC2 50
  people as case clients, 10 cases 6 vv.single / 4 sp.outside, origin IMPORT, Not started; BC3 409 and no new person;
  BC4 SKIP "No program or service: not imported as a case"; BC5 10 cases Kept "Record: is a case…", 40 people removed,
  10 kept; BC6 ticks, undo keeps it, FAILED does not; BC7 walls; BC8 line once, outside cards, axe clean).
* `check_pl3_pricing_claims.ts`: 9/9. `check_ir4_firm_ready_browser.ts 4741 …`: 25/25 (7 items; 6 on one-seat plan).
* My own browser walk: Pricing at 400 and 1024 px, no sideways scroll, axe 0 serious/critical, the line sits under the
  plan cards above the trust strip. Home at 1024 px as firm B's Owner (no finished run): "0 of 7 done", "Import your
  clients" not done; keyboard focus + Enter opens My account › Import; no page error. Firm A's Owner: "1 of 7 done",
  "Import your clients Done" (done in words).

## Done when, line by line
Every clause of the brief and the tech lead's three answers is asserted by a named line that fails without the change:
removing `state: { not: "FAILED" }` (firm-ready.ts:74) fails "BC6 fail / BC7" (firm B's only run is FAILED and has
`finishedAt`, engine.ts:398); removing the item fails BC6 and IR-4 FR1; changing OFFER fails BC8. Server side, the item
is listed only for `agent/import:run` holders (FIRM_READY_ITEMS) and read firm-scoped (`firmScope`). No migration, no new
target, no immigration value; nothing guessed (P-170, official sources or Sample): the unknown program is SKIP.

## Findings
1. **Nit** (stale provenance comment), `tests/check_pl3_pricing_claims.ts:10`: the PINNED comment still says "copied from
   CAPABILITIES.md on main 0fed41941 (7 Dec 2026)", but R1.35 was added from qa's 11 Dec verdict (aaf689bc). Fix: name
   both dates, or restamp the line to the 11 Dec read.
2. **Nit** (words do not match the next screen), the item's "why" (`web/.../home/firm-ready.tsx:29`) promises "clients
   and open matters", and the page it opens says "Bring people in from a spreadsheet (CSV)" (`import/contract.ts:48`).
   The target choice does offer "Open cases", so it works; fix in a later words row: the page's subtitle names both.
3. **Pre-existing** (stale subtitle), `web/src/modules/platform/import/contract.ts:48`: the subtitle predates AG18-CASE
   (#6661) and still names people only. Log for a words row; not fixed here.

## Questions (left-out work, P-582)
* OFFER cites R1.35, pinned Works. qa's Works verdict (11 Dec, aaf689bc) was on contacts import; the case target
  (AG18-CASE #6661) merged on 14 Dec and has no qa walk yet. PL-12's BC1–BC5 prove it through the engine's routes, not
  by screens. Does the tech lead want qa's R1.35 re-walk to cover "Open cases" before this line ships on Pricing?
* The mutation set in the PR body ("not yet run as a set") is still unrun; I reasoned each one above but did not restart
  the copy to run them.

## Journey test (reviewer role; one score for this check)
Journeys: (1) prospective firm reads Pricing at 400/1024/1440 px; (2) new firm's Owner sees the item, opens Import by
keyboard; (3) after a finished run the item shows Done; (4) a FAILED run leaves it not done; (5) wrong firm (B) sees
nothing of A. A Case Officer not seeing the item is covered by IR-4 FR1 fail (one item only).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | BC1–BC6, walk 2–3 |
| Next step obvious | 1 | item links to Import, Enter opens it |
| Plain words | ½ | Nit 2: the Import page says people only |
| Feedback and state | 1 | "Done" in words, "1 of 7 done" |
| Correct data | 1 | DB counts in BC2–BC5, BC7 |
| Error recovery | 1 | FAILED run listed "Nothing imported", item stays open; unknown program SKIP with reason |
| Accessibility and screen sizes | 1 | axe 0 at 400/1024/1440, Home 375/1440 (IR-4), keyboard |
| Speed | ½ | not measured against STANDARDS §9 budgets (no JOURNEY_STRICT run) |
| Visual quality | 1 | screenshots: line under cards, team look kept |
| Trust and sources | 1 | Sample ribbon on Pricing; no setup time stated; nothing guessed |

**Journey score: 9/10, pass** (8 or more, no 0). Not tested: a real screen reader; an intended user's unaided walk
(D17/D20 stay with the founder); the case import by screens (API only, as the brief scoped).

Verdict: Approve 4268ab8559c6dc2c60eaf8b89c56b69ab75a0b6a

Round 2 (diff only since 4268ab85): records only. Verdict: Approve 043d25d4714bd599c304e46384ecb35456bc0864
