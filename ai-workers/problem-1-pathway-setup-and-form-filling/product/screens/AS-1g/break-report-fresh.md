# Break report (fresh) — AS-1g "Score grids as cited data on a release" (R1.106), PR #3478 @ e2b46196

Copy: `isolated.sh brk_as1g 4438` (db xr_studio_brk_as1g, now stopped and dropped). API calls as `x-actor: user-A` (author),
`user-B` (approver), `user-C` (review + sme). Helper: `propose(g) = POST /api/library/score-grids {grid:g, reason}`; `g` =
the suite's `grid()` shape (two factors, Sample + one cited factor). The PR suite was run once on the copy: 42 pass, 2 fail (the 2 fail
because of grids left over from my attacks, see m3). Live AI off, US$0.

## B1 Blocker — an approved, unreleased grid locks its key: a wrong grid cannot be corrected, and after a delete it stays locked
`library_change_one_open` (existing partial unique index: `(workspace_id, kind, key) WHERE status IN ('WAITING','APPROVED')`)
allows only one WAITING-or-APPROVED row per key. An approved grid stays APPROVED until *every* combination it names has
released it (`releaseScoreGrids`, library-score-grids.ts:222-237). Until then, every new import of that key fails on the index with the
generic P2002 409. The code assumes otherwise: library-score-grids.ts:25-27 says "an approved one ... is replaced by the next
import of its key", and :212 tries to withdraw the older APPROVED rows at apply time, but that code can never run.
An APPROVED grid cannot be withdrawn (`withdrawChange` allows only WAITING/RETURNED: 409 "Only a new shared field...") or returned
(409 "already approved").
Repro (key `brk.race2`, then `brk.lock`, then `brk.orphan`):
1. `propose(grid(key="brk.race2", ap=3))` → 201; approve as user-B → 201 (grid written, change APPROVED).
2. `propose(grid(key="brk.race2", ap=4))` (the correction) → **409 "Already exists ... someone else saved the same thing at the same moment"**.
3. Lock for good: `propose(grid(key="brk.orphan", combos=["sv.super_visa"]))`, approve; `DELETE /api/combinations/<sv>` + approve
   (allowed: a grid naming it is not counted as "in use"). Now `releaseScoreGrids` finds 0 combinations → `carried=false` for ever; the change is APPROVED
   for ever. `propose(grid(key="brk.orphan", combos=["wp.family"]))` → 409 "Already exists". Only SQL clears it.
4. Same thing without a delete: `brk.lock` naming `wp.family, lm.high_wage`. After wp.family's release 3 it stays APPROVED because lm.high_wage never released, and every correction gets a 409.
Expected: the next import of the key replaces an approved, unreleased one (as the comment and the earlier review B1 "never a key
locked for good" promise), or the author can withdraw it. A deleted or retired combination does not hold the key.
Actual: to fix a wrong point value, someone must first release the wrong grid to every named combination. If a named combination is deleted, the key is locked permanently.
The suite misses this because it only re-imports after a release or a return (check_as1g_score_grids.ts:136-145, 182).

## M1 Major — the grid's own citation (the one behind the pass mark and maximum) never reaches the second person or the expert
`gridWords` (engine/score-grids.ts, `head`) prints "pass mark 6, maximum 20; for …; N rows cited" with no `src(g.source_ref)`. Factors,
bands and language rows show their sources; the ruleset row does not. Repro: `g=grid(); g.source_ref={url:"https://example.org/test-page",
section:"Test section 1", quote:"Test words", date:"2099-12-31"}`. Propose and approve it, then GET `/combinations/<wp>/review`. The Score grid line reads
"Breaker grid (pass mark 6, maximum 20; for wp.family; 2 rows cited, 6 Sample)": the source of the most important number (the
pass mark) and its impossible date are never shown at To review or at the expert's sign-off (P-577). Expected: shown like every factor's source.

## M2 Major — the citation check lets through a future date and quotes made only of invisible characters
- Date: `realDate` (library-score-grids.ts:34) allows up to 2099-12-31. The DB check has no upper bound. `source_ref.date:"2099-12-31"` and
  `"2026-12-02"` (tomorrow) → 201, and the approval wrote the 2099 row to `score_ruleset`. The date is "the day it was read" (README), so a future
  day is a forged citation (AGENTS rule 4).
- Invisible quote: these factor quotes are each accepted (201): U+00AD soft hyphen, U+2800 braille blank, U+3164 hangul filler,
  U+180E, a lone combining U+0301. The DB check `score_source_ref_ok` (migration.sql:104) would accept them too. The README and the migration
  say "invisible characters do not count" (breaker M5 fix), so this fix is incomplete. NBSP and U+3000 are refused (held).
Expected: 400 for both. Actual: 201.

## Minor
- m1 Rollback text is incomplete: it omits `DROP FUNCTION score_source_ref_ok(jsonb, boolean)`. On a scratch DB (all migrations
  applied, then the rollback text run), re-applying the migration fails: `ERROR: function "score_source_ref_ok" already exists` (migration.sql:110).
- m2 Rules that can never be true are accepted: `pass_mark: 20` when the best total is 10+6=16 → 201 (no one can pass). Grid `maximum: 10` with
  factor maxima summing to 20 → 201. Also, two factors reading the same fact with overlapping bands (`age` 18-36 and `age2` 20-40, both
  PRINCIPAL on person.sample_age) → 201. The BACKLOG test line says "two factors with overlapping bands for one fact → refused".
  The code and suite check overlap only *within* one factor. That may be right (CRS reads one fact in two factors), but it is a silent
  departure from the row and needs a line in the PR or challenge.
- m3 Grids bind by combination-key text, platform-wide, not by combination: after `/demo/reset` + `/demo/load`, `brk.orphan`
  (approved for the deleted sv.super_visa) and `brk.grid/lock/race2` reappear in the new wp.family/sv.super_visa drafts with no library
  change in the workspace. The next release would freeze them (the release diff does list them for sign-off). `score_ruleset.key` is
  global but `library_change_one_open` is per workspace, so a second workspace could overwrite the same key. This is also why the suite
  failed 2 checks on my copy ("no grid" and "names the grid once"): it cleans only `as1g.%`.
- m4 The 409 on B1 is the generic "Already exists ... someone else saved" message, not a reason the author can act on.

## Held
Uncited/`null`/lowercase `"sample"`/extra key/`http`/space URL/1999 date → 400 · self-approval 403; user-O/R cannot approve or
list (403), no actor 401 · 12 concurrent imports of one key → 1×201, 11×409 · approve + approve + return race → exactly one wins, and the
grid is written only when APPROVED · approve vs withdraw race → 409 / withdrawn, nothing written · grid changed under a waiting import →
approval 409 "Changed since", still WAITING · xr_app INSERT/UPDATE/DELETE/TRUNCATE on all 4 tables → permission denied; the bypass
use writes one `platform.bypass` audit line · overlap check: touching ranges OK, `in` vs range, number/string mix, `and []`, `or`,
`neq`, fact outside the factor all refused; 100 factors × 200 bands + 500 language rows (2.3 MB) proposed in 1.0 s, approved in 5.0 s,
draft 0.3 s; 5.7 MB → 413 · unknown, deleted, retired, wrong-case combination → 400 GRID_COMBINATION · a grid for sp.student changes only sp.student's
draft fingerprint, no other draft or published one · published view keeps the release's copy after a newer approval (10 vs draft 9) ·
release 2 keeps 10 points after release 3 has 9 · migration: newest stamp, applies after every earlier migration, refuses a second apply.
Lone-surrogate label refused; Chinese/Arabic/emoji label and French reason accepted.

Outside the diff (pre-existing, not counted): xr_app can `UPDATE config_release SET snapshot=…` ("UPDATE 2" on my copy), so
"frozen" depends on the fingerprint check at prepare. While I worked, someone else edited `tests/check_as1g_score_grids.ts` in this working
tree (uncommitted, +11 lines "fresh review I-1"). I left it untouched.

Verdict: Block e2b46196b7af2e8c4006a6c74427294839d5052d
