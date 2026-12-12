Title: runtime: R1.3 QA-1077 — the demo resets clear a sign-up firm's cases on the demo workspace only

Fixes QA-1077 (Major, demo-critical; `qa/BUGS.md`). Item: R1.3 (firm walls and case work). No migration; no shared contract changed (`contracts/` untouched).

## Explainer
What changed: on the demo workspace, Demo › Reset, Demo › Reset to the six and Demo › Load the finished story no longer stop with 409 "a firm that is not a Sample firm" when a firm made by the public sign-up has opened cases. The reset now finds those firms (their "firm.created" audit line written by `system:sign-up`, self-serve or from a private link), deletes their cases, people, case counter and clients in each firm's own scope (the same per-firm delete the Sample firms get), and writes one `platform.bypass` line (use `platform.demo.reset`) on each such firm's own trail, plus one firm-less line naming the read's step `demo.reset.signup-firms`. A case of any other firm that is not a Sample firm (a restore, a copy, a firm our staff made) still makes the reset refuse (409) before it deletes anything (CS-W3 part 3's guard). Off the demo workspace nothing changes: all three demo resets answer 409 and touch nothing; `wipe()` itself now refuses off the demo too, as a second guard.
Why: since #6464 (IJ-2) a sign-up firm can open cases, and every demo reset then refused, with no screen to clear them; the investor-video rehearsal (P-990) needs all three resets today. The tech lead's answer on #6501 (Lead 3): on the demo workspace only, the reset removes sign-up firms' cases with one trail line per firm; off the demo, CS-W3's refusal stays and a test proves it.
What could break: the reset's audit delete in the demo workspace now keeps the lines sealed on a chain that is not a Sample chain (AUD-1c: the chain key is set at insert) and deletes the rest, the definer trigger `aud_event_no_change` still deciding each line, instead of deleting every line of the workspace. A sign-up firm's case-side lines are in that firm's own hash chain, so the trigger refused them and the whole reset failed (500); they now stay, kept as that firm's trail with no workspace row (audit_event has no foreign key to workspace). The orphan sweep uses the same filter. Review round 1 (Important 1, fixed): a first version copied the trigger's firm test into the app, where row-level security on `platform_firm` hid the Sample firms, so every reset left the Sample firms' lines behind (633 after one finished story).

## Plan
1. `api/src/demo.ts` `wipe()`: refuse off the demo; `signUpFirmsWithCases()` reads, on the reset's bypass use, the sign-up firms holding cases in the demo workspace (one firm-less step line, one line per firm found); the 409 count now excludes Sample and sign-up firms only (done).
2. `wipeCaseSide()` takes the sign-up firms after the Sample firms; each deleted in its own `withFirm` transaction (done).
3. The workspace's audit delete and the orphan sweep keep only lines sealed on a non-Sample chain (`SAMPLE_AUDIT_LINE`); the definer trigger decides the rest, its tripwire kept (done; review r1 Important 1).
4. Test `tests/check_qa1077_demo_reset_signup.ts`, two modes (done). `tests/check_aud1a_insert_only.ts` DW3 now counts the new firm-less step line (done).
5. Module card: invariant updated; `MODULE.demo.rows/QA-1077.md` (done).

## Done when; stop after 3 tries on the same failing test, then "Question for the tech lead"
* `tests/check_qa1077_demo_reset_signup.ts <port> <db> demo`: signs up a firm, opens a case, then each of the three demo resets answers 2xx and leaves none of the sign-up firms' cases, with one `platform.demo.reset` line on the firm's trail, no Sample chain left without its workspace, and each sign-up firm's own audit chain whole (no gap, every link); first, a second sign-up firm with its "firm.created" line set aside (as a restored firm has none) still makes Reset refuse 409 and nothing is deleted. **22/22, exit 0** on a fresh isolated copy (16/16 at 47f65bba, before the review's two checks per reset). At 47f65bba with the new checks: 21/22, exit 1 (633 Sample lines stranded after Reset to the six), the review's failing test. **On today's main (145bf8b43a + this test only): 6/16, exit 1** (409 on Reset and Reset to the six, the story stops on the same refusal).
* `tests/check_qa1077_demo_reset_signup.ts <port> <db> real`: the case is opened, the workspace becomes a non-demo one ("real", copy restarted with `STUDIO_WORKSPACE_KEY=real`), and each of the three demo resets answers 409 with the case still there. **6/6, exit 0.**

Mutation: restored the old refusal (the 409 count over the Sample firms only, `${sampleFirmIds}`) on a fresh copy: the demo test fails, **10/16, exit 1** (Reset, the finished story and Reset to the six each 409 or stop, the sign-up firm's cases left).

## Checks and results (fresh isolated copies, each started and stopped in the same command)
* `check_qa1077_demo_reset_signup.ts` demo 22/22 (head), real 6/6, exit 0.
* `check_csw3_firm_scope.ts` (PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local) 165/165, exit 0 (DW7, the other-firm refusal, still passes: the message keeps "not a Sample firm").
* `check_aud1a_insert_only.ts` 42/42, exit 0 at the head (DW3 updated, see Plan 4). `check_csw1_firm_id.ts` 47/47, exit 0.
* `tests/qa/check_qa_6464_ij2_after_merge.ts` 17/18: p5 now gets 201 from Reset and 0 of the firm's cases left; it fails only on "the firm left: 1" (see Question 1).
* `run-suites.sh --changed` selects ALL (`demo.ts` is shared): the suites of the touched files were run by their usage lines (above); the PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413, exit 0; eslint on the changed files exit 0; `tsc -p api` no error in the changed files.
* Duplicate check: read origin/main 145bf8b43a (07:53 IST); searched open PRs for "QA-1077" and "wipe demo reset" (none), `git log origin/main` for "QA-1077" (only qa's #6501 records: e8835b77, 0312b545, 9bd0811b) and `-S "wipe("` (no fix), `qa/BUGS.md` (QA-1077 is this row); none.
* Docs read: none (no new library API: Prisma `$queryRaw`/`$executeRawUnsafe` and `$transaction` as already used in `demo.ts`).
* Walk: no screen changes; the three resets were driven through their API routes (the Demo menu calls the same routes) by the test above.

Card updated: `MODULE.demo.md` invariant (CS-W3 part 3 line) and `MODULE.demo.rows/QA-1077.md`.

## On the demo
After the merge, at :4400: sign up a firm on the public sign-up page, open a case as its Owner, then choose Demo › Reset (type RESET). It completes; the firm can still sign in, with no cases. Reset to the six and Load the finished story do the same.

## Cost and context
US$0 (live AI off; the Visitor visa setup replays a saved run). Context share: one lane session.

## Review
* Round 1 (fresh reviewer, 47f65bba): `Reviewer: Changes`. Important 1 (the audit filter ran under row-level security on `platform_firm` and kept the Sample firms' lines) fixed in the next commit, with the failing test above. Nit 2 (the `platform.demo.reset` entry's `why` in `firm-scope.ts` does not mention the sign-up read): `firm-scope.ts` is a read-first path (`lead-read-paths.txt`), so not changed here; see Question 3. Pre-existing 3 (a case opened between the count and the delete still stops the reset part way, as before CS-W3) left for a later row.

## Questions for the tech lead
Answered (Lead 4 on this PR, 08:3x IST): keep the platform firm and clear only its cases; this supersedes Lead 3's "remove the firm too".
1. **Challenge to "removes firms made by sign-up" (Lead 3 on #6501), with evidence.** The reset removes the sign-up firm's **cases** but keeps the **platform firm**. Deleting `platform_firm` is refused by design: its terms acceptances, subscription changes and audit lines are insert-only at the database (triggers), 42 foreign keys point at it, and the firm-closure purger keeps `platform_firm` on purpose (SA-2-21, `platform/firm-closure/platform-purger.ts`). Deleting it would need a migration that loosens insert-only rules: schema and audit, beyond this demo fix. Recommendation: keep the firm (its people can sign in and open cases again after a reset, which suits a visitor) and have qa change p5's "the firm itself is gone" to "its cases are gone". If you want the firm gone, that should be its own row (closure with purge on the demo), not this one.
2. AUD-1a DW3 now expects two firm-less reset lines (steps `demo.reset.no-firm-people`, `demo.reset.signup-firms`). Recommendation: accept; the new read crosses firms on the named bypass use, so it is logged, as PF-12b asks.
3. `firm-scope.ts:157`, the `platform.demo.reset` bypass use's `why`: recommend adding "and lists the firms made by the public sign-up that hold cases in the demo workspace (QA-1077)" in a records or lead batch (read-first path).
4. Firms made from a private sign-up link (R1.90) are treated as sign-up firms too (the same `firm.created` line by `system:sign-up`). Recommendation: yes, on the demo they are visitors' firms like any other sign-up.

Duplicate check: searched open PRs, git log origin/main ("QA-1077", "wipe("), BACKLOG*.md and qa/BUGS.md; none.
