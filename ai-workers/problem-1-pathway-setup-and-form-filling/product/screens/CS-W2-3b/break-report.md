# Break report: R1.3 CS-W2 part `cases`, second half 3b (the firm on the party trio, decision and milestone)

Round 1 · PR #4737 · branch `claude/admiring-archimedes-37abv2` · head `872483abd`. This change touches only the database and has no screen.
Scope: the brief's breaker ask (`product/design/briefs/CS-W2.md` "Reviewer and breaker") and the migration's own claims.
Viewport, keyboard, upload and text-length attacks on a screen do not apply. Live AI was off. Cost US$0.
"R1.3" is the Release 1 row for the walls between firms. "A" is Sample firm and "B" is Sample solo.

Setup:
- Scratch databases `xr_studio_brk3b_*`, all dropped afterwards. Each got every migration before `20261203063000`, then a two-firm seed:
  - A's case: principal A1 and spouse A2, with a relationship A1→A2.
  - B's case: B1 and B2, with B1→B2.
  - Party S on both firms' cases, with relationships S→A1, S→B1 and A1→S.
  - Party X on no case.
- Then the migration and every later migration.
- API calls went to the isolated copy at :4494 (`xr_studio_rt_csw2c3b`), never :4400. They left three test cases there.

## Findings

**M1 · Major: the migration, run from a session with a firm set, silently gives every party, profile and relationship that firm. The firm can then never change.**
- What I did: `PGOPTIONS="-c app.firm_id=<B>" psql -f migration.sql` on the two-firm copy.
- Expected: A's people get A, or the migration stops (3a's m2 failed closed).
- Actual: exit 0, with no notice. All 6 parties, 6 profiles and 5 relationships now carry B, including A1 and A2 and the empty X and S.
- Why: `ADD COLUMN … DEFAULT current_setting(...)` (`migration.sql:38,41,44`) is applied once to every existing row. The backfill only touches `firm_id IS NULL` (`:69`).
- Why no key catches it: the party trio has no case parent, so the three keys all agree (B = B) and nothing stops the run.
- Why it cannot be undone: `case_cases_firm_fixed` then freezes the wrong firm.
- Pre-condition: the runner's session carries `app.firm_id` (a role-level, URL-level or pooled session setting; `firm-scope.ts:591` sets it per session on pooled connections). A setting of `garbage` fails closed (22P02).

**M2 · Major: a relationship with no firm can be re-pointed to join a firm-A person and a firm-B person directly.**
- What I did, as `xr_app` in normal mode: `UPDATE party_relationship SET from_party_id=A1, to_party_id=B1` on row S→A1. The migration left that row with no firm.
- Expected: refused. The PR says the to-key makes "both ends of one firm" (`:18`), and the migration itself refuses exactly this pair (`:78`).
- Actual: `UPDATE 1`. The row now links A1 to B1 with firm NULL, and the keys skip it (MATCH SIMPLE).
- Why: the fill runs on insert only (`:105-106`), and the fixed guard watches only `firm_id`.
- Rows with no firm exist after the backfill (any relationship touching a party on two firms' cases or on none), and every insert from a party with no firm makes more.
- In the same family:
  - A relationship from a party with no firm X to A1 and to B1 is accepted as `xr_app`, even with session firm A. That makes X a bridge between both firms' people.
  - The app makes such rows itself: `runtime.ts:531` creates the relationship from the principal's party. If that party is a migrated, firm-less one (on two firms' cases), the new relationship gets no firm.
- The reverse direction is refused: A1→X fails the to-key, so the two directions behave differently.
- The nullable firm is the PR's declared difference (a question for the tech lead). This finding is that the update path reaches a cross-firm pair of parties that both have a firm, which the nullable design does not need to allow.

**m1 · Minor: a firm named explicitly under a party with no firm is silently dropped, not refused.**
- What I did: inserted a profile with `firm_id=B`, and a relationship with `firm_id=A`, under party X (no firm).
- Expected: refused, as when the firm differs from a party that has one.
- Actual: both were stored with firm NULL (`:98` sets `NEW.firm_id := NULL`). The writer gets no signal that its firm was discarded.

**m2 · Minor (same as 3a's m1): when the stop fires under `psql -f`, the migration is left half applied, and the stop's own advice then fails.**
- What I did: seeded a relationship B1→A1 (both ends have a firm) and ran `psql -f`.
- Actual: the stop fires with the migration's own words. But the three `ADD COLUMN`s and indexes (`:32-50`) were already committed.
- Re-running then fails with `column "firm_id" … already exists`. The message's "migrate resolve --rolled-back … and migrate again" (`:78`) does not work on this path.
- As one batch (Prisma's path, simulated with `psql -c "$(cat file)"`) everything rolled back: 0 columns.

**m3 · Minor (same as 3a's m3, owner only): replica mode opens the trio.**
- In replica mode (owner only), an insert A1→B1 was stored with firm A: the fill ran, but the to-key is not checked.
- Re-pointing A1→A2 to B1 by UPDATE was also accepted.
- `xr_app` cannot set `session_replication_role` (permission denied).

## What held
- Backfill:
  - A1 and A2 got A; B1 and B2 got B; their profiles followed.
  - S (on both firms' cases) and X (on no case) stayed empty, with the migration's notice.
  - A1→A2 and B1→B2 were filled; rows touching S stayed empty.
  - A relationship across firms, in either direction, stops with the migration's words.
- Fill and keys, in normal mode, as owner and as `xr_app`:
  - Re-pointing a row that has a firm to the other firm's party, at the from end or the to end, is refused by the composite key. Re-pointing it to an empty party is refused too.
  - Moving a profile to another party is refused by the unique key.
  - The firm cannot change from empty, to empty, or across firms, even in replica mode.
  - Changing a party's id cascades consistently (same firm).
- Session `app.firm_id` cases:
  - Unset or `''`: a party gets no firm, and a relationship fills from its party.
  - Upper-case UUID: accepted.
  - Malformed: 22P02 on every insert.
  - The other firm, or an unknown UUID: decision, milestone and relationship refused (23514). A party takes that firm by default, as with any session default.
- `case_decision` and `case_milestone`:
  - The fill gives the case's firm.
  - An explicit other firm is refused, also in replica mode.
  - A missing case is refused in replica mode.
  - Trigger order (`case_cases_firm_fill` before `case_*_insert`) is correct.
  - As `xr_app` with no session firm, the older insert check cannot see `platform_firm` and refuses the row. It fails closed; the app always sets the firm.
- API at :4494:
  - Opening a case gives the parties, profiles and relationships the case's firm: sample-firm (W3) and sample-solo (`4d16…`/`69da…` matched).
  - Adding a person to the other firm's case: 404 "No such case", both ways.
  - As the client (`user-P`, `user-Q`): 403. With no one chosen: 401.
  - Three concurrent adds: all 201, each with the right firm.
  - Replaying an idempotency key: 201, 201, and only one party.
  - A Japanese and accented name was stored. A 300-character name: 400 "Keep it to 120 characters".
  - The copy has 0 parties with no firm and 0 relationships across firms or to an empty party.
- The two `party.create` lines take the firm from the actor's own firm (`runtime.ts:303,377`) and from the case reached under the walls (`:530`). Neither takes it from the request.

Not re-run: `prisma migrate diff` and the neighbour suites (the PR body still shows `SUITES_RESULT`). The suite runner was not used, as instructed.
