Title: runtime: IJ-5 — the Studio's second-person rules on our staff ids (shared contract: core.ts actorKey, sameActor, actorNameOf)

**A changed shared contract** (`core.ts` gains `actorKey`, `sameActor`, `actorNameOf`, `ourStaffLineWords`; `studio.ts` `peopleNames` takes an optional names map). Permissions path. Runtime lane. No migration. Live AI off, US$0.

**IJ-5** (BACKLOG, front door rows; P-841; P-65, P-266; `design/front-door-concept-2026-11-25.md` §5). Waits on IJ-4: merged (https://github.com/expat-ready/xpatready/pull/6888).

Item: none (no Release 1 row: `task-spec.py IJ-5` answers "no Release 1 row IJ-5"; TRK-8D-30)

## What and why
Since IJ-4, a Studio step runs as one of our own content staff, stored as `ourstaff:<id>`. This PR makes the second-person rules compare those ids, and makes readers name our staff without leaking them:

* **One key per person** (`core.ts` `actorKey`, `sameActor`): `ourstaff:<id>` and `staff:<id>` compare their id in lower case; a simulated id (`user-A`) compares as written; empty is nobody, never anybody; never a name (two staff members with one display name stay two people).
* **The rules that use it**:
  * Release (`studio.ts` `approve`, `releaseRows`; `programs.ts` shared-draft release): the author and the submitter never release. `draftAuthors` returns one key per person; `canRelease` gets keys.
  * Sign-off (`studio.ts` `signoff`): the submitter never signs their own submission.
  * Merges (`forms.ts`): a different person approves or decides a merge (P-15, P-65).
  * Library changes and renames decided on To review (`library-changes.ts` `decide`): neither the proposer nor the person who applied the draft decides. `review-queue.ts` and `review-proposals.ts` read "mine" the same way.
  * An uploaded file's source (`intake.ts`): checked by a different person.
* **Names** (Lead 8's ruling on #6888, Question 9: "a staff name shows only to staff of the same firm and never reaches a log or the client side; otherwise the role shows"):
  * Older history keeps its simulated names: `user-A` still reads "Configuration author" (`actorNameOf`, `peopleNames`, QA-74).
  * The Studio's own readers (only our staff reach them) name our staff: the combination's releases ("approved by"), who changed the people list, the 409 "Changed by …" messages (`studio.ts`, `document-sets.ts`), the AI work views (`ai.ts` `personName`), and the activity feed read by a configuration person. Read with `content-staff.ts` `ourStaffNames`: one query.
  * `/api/releases` is a case-side read firm staff reach too: our staff show by the role their column stands for (author and submitter "Content author", approver "Content approver"; review nit 4: never their roles today), never by name.
  * `/api/activity` read by a firm's staff member: the database wall hides our staff from a firm's request (`plat_system_*` policies, "no firm"), so `who` reads "ExpatReady staff member". The line's words, which begin with the staff member's name (Audit.log's convention since IJ-4), are rebuilt without it (`ourStaffLineWords`: "ExpatReady staff member submitted the configuration "wp.family""), and their detail is dropped.
  * A staff member no longer here reads "ExpatReady staff member", never the raw `ourstaff:<uuid>`.

Not done here: the web still names people from the simulated list (`session.actors`) and sends `x-actor`. IJ-6 moves the pages onto the session. Other "A person" fallbacks in Studio name helpers (`library-items.ts`, `form-uses.ts`, `structure.ts`, `eligibility.ts`, …) are left: they never show a raw id.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (IJ-5 only in its own row and in STAGING-RESET-STREAMS, which waits on it), open PRs (titles and branches: none for IJ-5 or second-person rules), `main`'s code (`sameActor`, `actorKey`: none), `qa/BUGS.md` (no IJ-5); none.

## Done when
Done when: `tests/check_ij5_second_person_staff.ts` shows the same staff member cannot submit and approve one release; two different content staff can; an old line written as `user-A` still reads "Configuration author"; and the reviewer approves. Stop after 3 tries (1 used: the test passed on its first run; round 1 then made it fail on main).

`tests/check_ij5_second_person_staff.ts` on a fresh isolated copy (`isolated.sh rt_ij5 4595 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): **39 passed, 0 failed, exit 0** at the m5 fix commit (37 at 7ceffb3e4a, 34 at 4b2749cd51, 29 at 99521221746). Parts (a) and (c) alone would pass on main too, because IJ-4 already stores staff ids in lower case (review finding 1). Parts (b) and (e), and part 1's key checks, are the ones main's raw `===` fails. On the Sample's work-permit combination, through the API with the three Sample content staff's sessions:
* `PASS  IJ-5 fail (a): they cannot sign their own submission (403)`
* `PASS  IJ-5 fail (a): the same staff member cannot submit and approve one release (409, a different person releases it)` (an author who also holds the approver role), and nothing released
* `PASS  IJ-5 fail (b): however the id is spelt, the submitter cannot sign their own submission (403)` and `… cannot approve what they submitted (409, 'you submitted it')`. An approver who also holds the author role submits another staff member's change; the stored id is then re-cased to `OURSTAFF:<ID>`. Nothing released.
* `PASS  IJ-5 fail (f, breaker Blocker): with no author found, the submitter still cannot approve (409, 'you submitted it')`. The draft's one change is a form's role, approved on To review, so no author is found; the same staff member submits and approves. Without the fix: `FAIL … status 201` (released).
* `PASS  IJ-5 fail (g, breaker m5): 25 stale saves at once each answer 409 'Changed by Content author (Sample)', none 500`. Before the fix: `FAIL … {"409":7,"500":18}`.
* `PASS  IJ-5 fail (e): the proposer cannot decide their own library change, however their id is spelt (403)`; `PASS  IJ-5 pass (e): another content staff member decides it (returned)`
* `PASS  IJ-5 pass (c): two different content staff release it (201)`; the release row names them by `ourstaff:<id>`; the combination says who approved by name; `/api/releases` by role
* `PASS  IJ-5 pass (d): an old line written as user-A still reads 'Configuration author'`; our staff's line reads their name; a firm's staff member reads "ExpatReady staff member" and the line's words without the name
* Without a server: one key however a staff id is spelt; two staff are two people; nobody is never anybody; `canRelease` on staff keys.

Mutation: main's raw ids put back: in `api/src/studio.ts`, `canRelease` with `user_id: sub.submittedBy` / `actor.id` and `signoff` with `sub!.submittedBy === actor.id`; in `library-changes.ts`, `c.proposedBy === actor.id`. Result: **25 passed, 9 failed**: `FAIL IJ-5 fail (b): however the id is spelt, the submitter cannot sign their own submission (403)` (201), `… cannot approve what they submitted` (201, released), `FAIL IJ-5 fail (e): the proposer cannot decide their own library change` (201), and what follows from them. Restored after; 34/0 again. (Round 0's mutation, `user_id: "nobody"`: 21 passed, 7 failed.)

Explainer: not applicable (no screen change; API only, the web is IJ-6).

## Checks
* `node tools/typecheck.mjs` at 99521221746: PASS, no new type errors (api 15 known, web 0). The first run found one in the new test's own `canRelease(...).reason` read, fixed in 99521221746.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 → 413.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`core.ts` is shared), so per `/next` §4 I ran the touched files' suites by their usage lines (`--only`), each on its own fresh copy: **11 of 11 PASS, exit 0**. Results: `check_ij5_second_person_staff` 37/0, `check_ij4_studio_session` 54/0, `check_aud1m_case_writes` 17/0, `check_case_feed` 42/42, `check_c41_section_order` 32/32, `check_f8_empty_release` 16/16, `check_c615_document_sets` 34/34, `check_ai_orchestration` 22/22, `check_b112_merge_supplies_about` 10/0, `check_csw3_firm_scope` 166/166, `check_g2_answer_key_gate` 74/74.
* `node tools/typecheck.mjs` at 4b2749cd51 (round 1 fixes): PASS, no new type errors.
* Walk: no screen change (API only); IJ-6 brings the pages.

Docs read: none (no new library API).

## Review
* Round 1 at 99521221746 (fresh `screen-reviewer`, `qa/reviews/claude-runtime-ij5-second-person.review.md`): **Changes**, 1 Important, 3 Nit, 1 Pre-existing. Its own run: 29/0. No firm reader reached a name; `actorKey`/`sameActor` never made two people one; `draftAuthors` normalisation correct.
  * 1 (Important: the tests would pass on main, because IJ-4 already writes lower-case ids; the call-site changes were proven only at unit level): fixed in 4b2749cd51. Part (b) re-cases the stored submitter id, and part (e) adds a library change decided on To review with its proposer's id re-cased. Both fail with main's raw `===` (mutation above, 9 FAIL). The merge and intake call sites use the same `sameActor`, proven at unit level and by the shared helper.
  * 2 (Nit: `review-queue.ts` 234, 269, 276 still `===`): fixed in 4b2749cd51 (`sameActor`).
  * 3 (Nit: `sameRevision`'s 409 said "ExpatReady staff member" while `document-sets.ts` named them): fixed in 4b2749cd51. `sameRevision` reads the name as `document-sets.ts` does.
  * 4 (Nit: `/api/releases` showed today's roles, not the role acted in): fixed in 4b2749cd51. Each column shows its own role (author and submitter "Content author", approver "Content approver"); `ourStaffNames` no longer reads grants.
  * 5 (Pre-existing: with no author found, `approve` never checked the submitter): fixed in 4b2749cd51, reworded in the round 2 commit. `canRelease` now runs once with no author (an empty key, never anybody), so the submitter is refused in its own words. The breaker reached it (below), so it is now a test, part (f).
* Breaker round 1 at 99521221746 (`qa/reviews/claude-runtime-ij5-second-person.break-report.md`): **Changes**, 1 Blocker, 4 Minor. Held: approve and pack release refuse an approver who changed or submitted, even after their extra role ends; the submitter never signs; a proposer never decides their own form role, rename or merge; the uploader never decides a held file; a header in other letter case with `x-actor` changes nothing; no staff name in 137 activity lines a firm read; a hostile PDF changed nothing.
  * Blocker: the same staff member submitted and released one release (POST /combinations/:id/approve) when the draft's one change was a form's role approved on To review, so `draftAuthors` was empty and the per-author loop never ran (author "", submitter = approver). Fixed (review finding 5, above), with fail test part (f): FAIL with the loop as it was (201, released), PASS with the fix.
  * m1 (firm staff still receive our staff's raw ids on /api/releases and /api/activity): not a name; Question 3.
  * m2 (/api/releases read with a real firm session said "ExpatReady staff member", not the role): fixed in 4b2749cd51 (each column's fixed role words, no database read).
  * m3 (the 409 "Changed by …" message did not name our staff): fixed in 4b2749cd51 (review nit 3).
* Round 2 at 7ceffb3e4a (`screen-reviewer`, diff since 99521221746): **Approve**, 0 Important, 0 Nit; every round 1 finding fixed; its own run 37/0. It also checked that a different approver still releases after the `[""]` fallback (201).
* Breaker round 2 at 7ceffb3e4a: the Blocker is fixed (409 "you submitted it" on approve, 403 on pack release, nothing released; with no author truly found, `author_id` ""). Minor 2 and 3 fixed; review-queue "mine" holds with a re-cased id. One new Minor:
  * m5 (`sameRevision`, made async in round 1, read the person's name with `this.db` inside `saveRequirement`'s open transaction, so 15 or more stale saves at once filled the connection pool: P2028, 500s): fixed in the next commit. `sameRevision` reads with the caller's client (the transaction). Fail test first, part (g): `{"409":7,"500":18}`, then 25 × 409.
* That push follows round 2, so per REVIEW.md §6 a fresh reviewer reviewed the whole current head.
* Fresh reviewer at 33c85646d4 (`qa/reviews/claude-runtime-ij5-second-person.fresh-review.md`, whole head, own view before reading the earlier reports): **Approve**, 0 Important, 1 Nit, 1 Pre-existing. Its own run 39/0. Its own mutation (the `[""]` fallback removed) gave 38/1, with part (f) at 201. Journey score (API only) 8.5/10.
  * N1 (Nit: the combination's "approved by" shows a stored word that is neither simulated nor `ourstaff:`, e.g. `system:studio`, where it said "Approver"; Studio-only readers): left. A code push now would need a further review round; Question 5.
  * P1 (Pre-existing: the "only the owner can do this" checks still compare raw ids: `library-changes.ts` 215 and 296, `lifecycle.ts` 284 and 346, `library-items.ts:284`, `intake.ts:158`, `proposals.ts:970`; they fail closed, never a way round a second-person rule): Question 5.
  * m4 (our staff's own session gets 401 on /api/activity and /api/releases, case-side paths; from IJ-4): IJ-4's Question 4 already gives it to IJ-6, which moves the Studio pages onto the session.

## Questions
1. Question for the tech lead: `/api/activity` for a firm's staff member cannot show our staff's role, because the wall hides `plat_system_*` from a firm's request. I show "ExpatReady staff member" and rebuild the line's words without the name. Recommendation: keep (the wall stays whole; no new bypass use); a role there would need a definer lookup of its own.
2. Question for the tech lead: IJ-4's configuration lines carry the staff member's name in their words (`${actor.name} submitted …`), and the audit trail keeps them. Firm readers no longer see them (above). Recommendation: keep the words in the trail (our own console and the Studio read them); no change to Audit.log.

3. Question for the tech lead (reviewer's question 1): firm staff still receive the raw `ourstaff:<uuid>` in `/api/releases` (`author`, `submitter`, `approver`) and in `actor` on `/api/activity`. Ruling 9 covers names, not ids, so I kept them (the web's names are IJ-6's). Recommendation: drop our staff's ids from firm reads in IJ-6, when the pages move to the session and stop needing them.
4. Question for the tech lead (reviewer's question 3): some Studio name helpers still look only in the simulated list and say "A person" or "Another person" for our staff (`library-changes.ts` 215 and 296, `lifecycle.ts:284`, `document-supplies.ts:87`, `impact.ts:80`, `intake.ts` 148 and 203). Recommendation: IJ-6 takes them with the pages (one `actorNameOf` call each), else an X-row.

5. Question for the tech lead (fresh reviewer N1, P1): the "approved by" fallback for a non-staff stored word, and the owner-only checks that still compare raw ids (they fail closed, so an owner whose stored id differs in letter case is refused). Recommendation: IJ-6 takes both with Question 4's name helpers (one `sameActor` or `actorNameOf` call each), else one small runtime X-row.

Context share: about 55%. Cost: US$0.
