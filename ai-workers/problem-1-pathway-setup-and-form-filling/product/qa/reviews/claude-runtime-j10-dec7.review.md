# Review: J10-PROBES (branch claude/runtime-j10-dec7), round 1

0 Important, 1 Nit, 0 Pre-existing

Reviewed: `git diff origin/main...origin/claude/runtime-j10-dec7` at tip a58bc596ff1683c5e21e122814b07ac064cc11a4. The code is in 5ba05cc96f; the tip adds only the PR body file. Test-only: no product code, schema, migration, money, permissions or CI workflow. Not a risky PR (REVIEW.md §5).
Rules: root `REVIEW.md` (§1-§4, §6 round 1, §9 judgement rules read for the files touched). Ruling applied: Lead 47, 7 Dec (both parts, as given in the brief).

## What I checked, with evidence

1. **The facts in each new allow-list line match the code** (`tests/pf28-allow-list.json:29-31`).
   * resend-invite and cancel-invite: `api/src/platform/system-identity/staff.ts:44` `REASON = z.string().max(REASON_MAX * 4).optional()`, `:52` `ReasonBody = strict({ reason: REASON })`. `resend` (`:146-149`) and `cancelInvite` (`:161-164`) run `knownId(id)` (the malformed id is refused first), then `parseInput(ReasonBody, input)`, then `this.target(tx, id)` (the missing record's 404). `api/src/platform/system-identity/routes.ts:58` and `:62` carry no `@SystemReason`, the same as reactivate (`:51`) and end-sessions (`:54`). So `{}` is a valid body. The lines are right.
   * erasure cancel: `api/src/platform/erasure/service.ts:47-48` `NoteBody = z.strictObject({ note: … .optional() })`. `cancel` (`:115-122`): first the UUID check (`notFound`), then `NoteBody.safeParse(body ?? {})`, then the database's `NOT_FOUND` gives 404. "404 after the body is read" is right.
2. **The REASON pattern** (`tests/check_pf28_inputs.ts:39`, `^By design \(awaiting the tech lead\): .{40,}$`). I tested all three new values against it in Python, and all three match. The exceptions now number 40 (probes 40, unparsed 0), which equals the new `EXCEPTIONS_CEILING = 40` (`tests/check_pf28_inputs.ts:118`). The ceiling comment names the three lines and Lead 47's ruling.
3. **The exceptions excuse only `missing`.** In `tests/journeys/j_10.ts:441`, `bad()` skips a probe only when the exact string `"<route> <probe>"` is in the list. The new keys end in ` missing`, so only that probe is skipped (`skipM`, `:449-453`). These still run on the three routes: `unknown` (`:443-444`), `wrong-type` `[1]` (`:445-446`), `1mb` (`:455-456`), each field's wrong type (`:461-471`) and the over-long `reason` and `note` (`:476-483`). `byDesign` (`:426`) works only through `W3_BY_DESIGN`, which this diff does not touch. The malformed-path-key and over-long-path-key probes (`:513-518`) do not read the exceptions, apart from `byDesign`.
4. **The 100,001 change is scoped to one field.** `EMAIL_TEXT` (`j_10.ts:410`) holds only `"POST /api/platform/emails/:id/reply text"`. `long` (`:478`) is 100,001 only for that exact route and field, and every other field keeps `LONG` (20,001). The schema is `api/src/platform/messages/channels/mailbox/reply.ts:45` `Text = z.string().max(100_000)…` and `:46` `ReplyBody`. zod's `.max(n)` is inclusive, so 100,000 is accepted and 100,001 is the first length refused. The ~100 KB body stays under the 1 MB limit, so the 422 names `text` (not a 413). `ComposeBody` (`:49`) shares `Text` but has no route (`routes.ts` routes only `emails/:id/reply`), so nothing else is affected.
5. **Nothing else is loosened.** The diff is 3 JSON lines, 1 constant (37 → 40) and 4 lines in j_10. No probe, status set, `fieldError` or `byDesign` table changed. The DW7 grow-guard (`check_pf28_inputs.ts:120`) is unchanged.
6. **The PR body's claims** (`product/qa/reviews/claude-runtime-j10-dec7.pr-body.md`) match the diff on: the files touched, test-only, the three lines, the ceiling, the single-field scope and "unknown, wrong-type and malformed id still probed". The before-state (W3 422 naming only `idempotencyKey` at 20,001) is consistent with `ReplyBody`. Nothing in it is ruled by §9 against.

Runs: I did not rerun j_10 or check_pf28_inputs. PostgreSQL is not running in this environment, and the brief allows only the review file. The verdict rests on the code reading above plus the builder's stated runs (j_10 21/21 on :4411 and :4412, 51/51, and 19/21 before the change). Journey test (journey-test skill, reviewer role): not applicable, so no score. The change has no screen and no user journey (j_10 is an API walk; its one screen step, W1, is untouched).

## Findings

1. **Nit (claim wording, "test proves nothing" class, minor)**: `tests/pf28-allow-list.json:29-31` and the PR body's "What could break" say the missing probes answer 404 and are "no longer counted as failures". In fact j_10 no longer sends `{}` on an excepted route at all (`j_10.ts:447-450`, `skipM`), so the 404 is the reason's claim, not something the walk observes. This matches how the earlier Lead 28 lines work, so no change is needed in this PR. If you edit the body anyway, write "no longer sent (the line stands for it)".

## Questions (left-out work, REVIEW.md §1)
None. The row's three other routes were closed by #5653 (QA-863), as the PR body says.

Verdict: Approve a58bc596ff1683c5e21e122814b07ac064cc11a4
