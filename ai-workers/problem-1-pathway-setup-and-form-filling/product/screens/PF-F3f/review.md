# PF-F3 part 6 (platform files, virus scan: a file's state in words; R1.66) — review, round 1

Reviewed: branch `claude/runtime-pff3-state-words`, code at `6c590999d8a66e151bc07db36193001edd83cbd1` (the later commit
`224364f9c6` changes the PR body only). Full review (REVIEW.md §6, round 1). A reviewer context that did not build it.
**Risky PR (REVIEW.md §5):** it adds a route and chooses its permission declaration, so each Important is fixed or
resolved with a one-line reason before Approve.

**Summary: 1 Important, 3 Nit, 0 Pre-existing.** The isolation between firms, the key check, the narrow answer and the
words are sound and tested. One finding blocks: the route lets staff with no document permission read the states of case
files, including "Removed — infected file".

## What was checked
* The diff (`git diff origin/main..6c590999d`, 8 files, all PF-F3 part 6: judgement rule 12 holds).
* `tests/check_pff3_state.ts`: **15 passed, 0 failed**. `tests/check_pff2_uploads.ts`: **52 passed, 0 failed** (scratch
  Postgres :54329; each check's Nest app listens on a free port it picks. No fixed port was used, and :4400 was never used).
* A probe of my own (a copy of the check in the scratchpad, not committed): user-O's role grant changed to
  `BILLING_FINANCE` only, then `GET /api/platform/files/state?key=<firm A's quarantined file>` →
  `200 {"state":"QUARANTINED","words":"Removed — infected file"}` (finding 1).
* The requirements: AG-9-55 (AG-09 line 790), AG-09's file-states list (line 505, AG07-D1), the BACKLOG PF-F3 row item (6) and its
  Done-when lines, and the PF-3 role catalogue (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:464-`).

## Findings

**1. Important — missing authorisation check (least privilege).** `api/src/platform/files/scan/state-routes.ts:12`
declares `@AnyStaff(...)`. Any signed-in staff member of the firm can therefore read a case file's existence and its scan
state, including the staff-only "Removed — infected file", whatever their roles. PF-3's catalogue gives
`agent/document:show` and `agent/document:list` to Owner, Admin, Case Manager, Case Officer and Read-only, but **not to
Billing / Finance** (migration lines 722-735). My probe above shows a Billing-only staff member gets 200 with the
quarantined state. Every other staff route that reads a document's details declares a document key:
`case-document-reads.ts:23`, `front-office/signing/any-document/routes.ts:57,65` and
`front-office/compliance/identity/routes.ts:43,51` use `agent/document:show`. The upload route's `@AnyStaff`
(`uploads/routes.ts:16`) is not a precedent: a door's `authorize` checks the permission there, and nothing checks it here.
AG-9-55 says what *staff* see on a document line, which staff only reach with document access.
**Fix:** `@PermissionKeys("agent/document:show")` on the route (or `agent/document:list`, if the Lead prefers the list
key for a checklist line's state). Add a pass test and a fail test to `check_pff3_state.ts`: a staff member with only
`BILLING_FINANCE` gets 403 and no state words; a Case Officer gets 200. The fail test must fail on the current code (my probe
shows it does).

**2. Nit — unchecked cast.** `api/src/platform/files/scan/state.ts:25` casts `row.scanState as ScanStateName`, and
`words.ts:11` repeats the four states by hand. If `PlatFileScanState` gains a fifth value (AG-09's list also names
"Superseded" and "Scan unavailable"), the route would answer `words: undefined` and the types would not catch it. Fix: `type
ScanStateName = PlatFileScanState` (from `@prisma/client`) and drop the cast.

**3. Nit — weak assertion (404 sameness).** `tests/check_pff3_state.ts` ST3 (the "firm B asking firm A's" line) compares
only `body.detail` of the two 404s. "The same answer either way" is better shown by comparing the whole body:
`JSON.stringify(bAsksA.body) === JSON.stringify(bAsksNone.body)`.

**4. Nit — the test proves nothing new.** ST4's "a key with no upload record (a file the platform wrote) is 404" asks for
`firm-files/branding/logo.png`, which no row and no stored object has. It is the same case as ST3's unknown key. Either
write a real object through `LocalFiles` under that key first, so the test shows bytes without a `plat_file` row still
give 404, or rename the line.

## What holds (no finding)
* **Isolation between firms:** the firm comes from the session (`staffOf(req).firmId`), never from the request. The read
  runs inside `withFirm`, and the query also filters on `firmId`: two layers. The PR's mutation note (dropping the firm id
  alone keeps 15/15) is consistent with that. Firm B → 404 with the same title and detail as an unknown key; firm A → 200;
  the service called as firm B → 404.
* **Key check:** `FileKey` (zod) after a trim; `..`, upper case, a missing key, and an empty key give 400 in words (tested); a repeated `?key=`
  (an array) also gives 400, as I read the code (`state.ts:22`). No session gives 401 and says nothing about the file.
* **What the answer shows:** exactly `{ key, state, words }`. It never includes the signature name, size, hash, door or
  firm (ST5 checks the keys of the answer).
* **Words vs the requirements:** the staff words "Checking for viruses…" and "Removed — infected file" are AG-9-55's
  exact text. "Clean" is AG-09's file-state name (line 505). For the client, "Uploaded ✓" is AG-9-55's text; "This file
  could not be accepted" is the row's batch 5 text. SCAN_PENDING showing "Checking…" follows AG-9-55 ("files stay in
  Checking…"). AG-09's list names a separate "Scan unavailable" state; the PR raises this conflict as question 2 for
  the founder (AGENTS rule 2), so it is not a finding.
* **The edited assertion in `check_pff2_uploads.ts:100-101`:** `length === 1` became
  `some(name === "UploadsController") && length === 2`. It is not weaker: it now also names the rail's controller.
* **Done when:** "the state words differ for staff and client" is ST2 (the client side through the service, because
  the client route is not in this PR). "Firm B asking firm A's state gives 404" is ST3. Each fails without the change.

## Questions (left-out work, REVIEW.md §1)
* There is no client route yet, so the "client sees 'Uploaded ✓'" half of item (6) only exists as a service call. I
  agree with the PR's question 1: a line on CS-D1's row (the CLIENT_LINK route, limited to that link's own uploads).
* Whether a case-level visibility rule (seeing only your own cases or all of them) should also limit this route once a key
  maps to a case: for the Lead. Keys carry a random upload id, so guessing one is not practical today.

## Journey score (reviewer, the one score for this check): 8 / 10. Report: `journey-test-reviewer-2026-12-04.md`

Reviewer: Changes 6c590999d8a66e151bc07db36193001edd83cbd1
Verdict: Changes 6c590999d8a66e151bc07db36193001edd83cbd1

---

# Round 2 (diff only, P-277)

Reviewed: `git diff 6c590999d..3bdb15db129b1f98927e8ef3dd0bda6c88155cb8` only (7 files: `state-routes.ts`, `state.ts`,
`tests/check_pff3_state.ts`, the PR body, and the review, break-report and journey-test records). Nothing outside it is raised.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Finding 1 is fixed at its root cause, and nits 2 to 4 are fixed.

## What was checked
* `tests/check_pff3_state.ts`: **17 passed, 0 failed**. `tests/check_pff2_uploads.ts`: **52 passed, 0 failed**. Each
  check's Nest app listens on a free port it picks; no fixed port was used, and :4400 was never used.
* **ST6 fails without the fix.** I put the 6c590999d `state-routes.ts` back in the worktree, ran the check, then restored
  the file. The result was 16 passed, 1 failed: `ST6 fail … {"billing":"user-T","asBilling":{"status":200,…"state":"QUARANTINED","words":"Removed — infected file"}}`.
  The worktree is clean again.
* **The type assertions do their job.** I ran `tsc` with a scratch config that includes only `state.ts` and
  `state-routes.ts`, on the api tsconfig with skipLibCheck. It passes. Two mutations of `words.ts`, each reverted:
  (a) remove SCAN_PENDING from the words: 3 type errors; (b) add an EXTRA state that is not stored: TS2741 at
  `state.ts:17`. Both directions are caught. A whole-api `tsc` ran out of memory on this machine, so I did not run it.

## Earlier findings
1. **Important (missing authorisation check): fixed, at the root cause.** `state-routes.ts:14` now declares
   `@PermissionKeys("agent/document:show")`, the same key as the other staff routes that read a document. ST6 is a pass
   and fail pair: a Case Officer gets 200; a Billing / Finance-only staff member gets 403, and the body has no state
   words. As shown above, the fail line fails on the old code. The risky-PR rule (LR-133) is met: the one Important is
   fixed.
2. **Nit (unchecked cast): fixed.** The cast is gone (`state.ts:31`, `const state: ScanStateName = row.scanState`).
   `state.ts:15-17` checks that the stored states and the worded states match, in both directions (see the mutations).
3. **Nit (weak assertion): fixed.** ST3 now compares the two whole 404 bodies.
4. **Nit (the test proved nothing new): fixed.** ST4 stores real bytes under `firm-files/branding/logo.png` through
   `LocalFiles`, checks they are there, and still gets 404 because no `plat_file` row exists.

## New in this diff
**5. Nit — stale description.** `product/qa/reviews/claude-runtime-pff3-state-words.pr-body.md:11` still says the route
is `@AnyStaff`. The fix changed the route but not this line, so the PR body now contradicts the code. **Fix:** say
"`@PermissionKeys("agent/document:show")` (review I1; Billing / Finance is refused 403)".

## Journey score
Round 1's score stands: 8 / 10 (`journey-test-reviewer-2026-12-04.md`). This diff adds no screen or journey.

Reviewer: Approve 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8
Verdict: Approve 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8

# Round 3 (diff only)

Reviewed: `git diff c30e769e14a876d57e3234468848d9abfe5c729a..6d37120119054fe9c7ea10630df5816d5872408f` only (3 files:
`state-routes.ts`, `state.ts`, `tests/check_pff3_state.ts`). This is a push after the round 2 Approve, so it counts as a round
(P-293). It was made because Lead 18 asked on #4952 for a strict query parse (PF-28, the one input rule). I could not read the
PR comments from this machine (`gh` gave nothing), so the Lead's request as quoted in my brief is the basis for this round.
Nothing outside the diff is raised.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Lead 18's request is met at its root cause: the route parses the whole query
through `parseInput`, and the service uses the same schema.

## What was checked
* `tests/check_pff3_state.ts`: **21 passed, 0 failed**. The check's Nest app listens on a free port it picks; :4400 was never used.
* **The new lines fail on the old code.** I put the c30e769e1 `state.ts` and `state-routes.ts` back (with a stub `StateQuery`
  export so the test could import it), ran the check, then restored both files with `git checkout`. The worktree is clean again.
  The result was 17 passed, 4 failed: ST4's malformed key (400, not 422), ST7's unknown `firmId` (old code: **200 with the
  file's state**), ST7's repeated key or `key[a]` (400), and ST7's service call (400).
* **The 422 matches PF-28 and the other routes.** `state.ts:26` is `strict({ key: z.string().trim().pipe(FileKey) })`, and
  `state-routes.ts:17` runs `parseInput(StateQuery, q ?? {})` on the whole `@Query()`. This is the same shape as
  `audit/firm-read/routes.ts:22` (`parseInput(AUDIT_QUERY, q)`). The answer is `FIELD_ERROR_STATUS` 422 with `code: "INVALID"`
  and `fields`, worded as follows:
  * an unknown key: "This field is not allowed here.";
  * a missing key: "This is required.";
  * a repeated key or `key[a]`: "This must be text.";
  * a key that breaks `FileKey`: that rule's words.
  The value is never echoed. ST4 and ST7 assert `code` and `fields.key` or `fields.firmId`, not only the status.
* **Trim, then validate.** `.trim()` runs first, then `.pipe(FileKey)`. So FileKey's 300-character limit and its `.`/`..`
  check apply to the trimmed key, and that key is the one looked up. ST4's spaced key still gets 200. A non-string never
  reaches `.trim()`, because `z.string()` refuses it first.
* **Firm isolation and the permission are not weakened.** `@PermissionKeys("agent/document:show")` is unchanged, and the firm
  still comes only from `staffOf(req).firmId`. A `?firmId=` in the query is now refused with 422 (ST7). Before this fix the old
  code ignored it. `withFirm(firmId, …)` and the `where: { firmId, key }` are unchanged. ST3 (cross-firm 404) and ST6
  (Billing / Finance 403) still pass.
* **The client's door gets the same rule.** `FileStates.of` parses `{ key }` with `StateQuery`, so any other caller of the
  service gets the same 422 (ST7's last line: an array key is 422).

## New in this diff
**6. Nit (leftover shape; readability).** At `state.ts:35`, `const k = { data: parseInput(StateQuery, { key }).key }` wraps a
plain string in a `{ data }` object only so that the old `k.data` on the next line still works. **Fix:** write
`const k = parseInput(StateQuery, { key }).key;` and use `key: k` in the `findFirst`.

Finding 5 (from round 2) is outside this diff and is not raised again.

## Journey score
Round 1's score stands: 8 / 10 (`journey-test-reviewer-2026-12-04.md`). This diff adds no screen or journey. It only changes
the status and the field words of a refused query on a JSON route.

Reviewer: Approve 6d37120119054fe9c7ea10630df5816d5872408f
Verdict: Approve 6d37120119054fe9c7ea10630df5816d5872408f
