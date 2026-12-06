Changed shared contract: `contracts/runtime.ts` `NewCase.principal` is now strict (also read by `OpenCaseFromOffer`, which takes `principal` from `NewCase`).

## Explainer
What changed: when a case is opened (Open a case, `POST /api/runtime/cases`, or Open a case? from a won offer, `POST /api/clients/:id/open-case`), a key under `principal` that the server does not know is now refused with 400 naming that key on the `principal` field ("Not a field of the principal applicant: nickname."). Before, it was silently dropped and the case opened.
Why: CT-1s, Lead 34's ruling on #5309 (question 5): an unknown nested key is refused, never dropped, as `OpenCaseFromOffer` already does at its top level.
What could break: any caller that sends an extra key under `principal`. A grep of every `principal: {` sender (web `cases.tsx`, every API suite, the journeys) finds only `{ displayName }`, so no current opener changes.

## What and why
Row CT-1s (Source: Lead 34, #5309 q5). One schema line in `contracts/runtime.ts`: `principal` becomes `z.strictObject`. Its options carry an `error` function, not `message`: zod 4 applies an object's `message` to every issue of that object, so `message: "Name the principal applicant."` would have replaced the unknown key's name (seen with a probe on zod 4.6.7: `unrecognized_keys` came back as "Name the principal applicant."). The missing / not-an-object answer is unchanged.

## Plan
1. `principal: z.strictObject({ displayName }, { error })` (done).
2. `tests/runtime/check_runtime_r1a.ts`: a CT-1s fail check (unknown key under principal → 400, `errors[]` has field `principal` with a message naming the key, no case stored) beside RT-1's opening checks; RT-1 pass (an opening with only `displayName`) is the pass side (done).
3. Every NewCase caller's suite (below), a mutation, my own Opus reviewer on the exact head.

## Done when; stop after 3 tries on any one failing check
Done when: `check_runtime_r1a.ts` "CT-1s fail: an unknown key under principal is refused (400) naming the key on the principal field, and no case is stored" passes; and every existing opener still opens (fail side: suites green): `check_runtime_r1a.ts` RT-1 pass and the rest of R1a/R1c/R1d, `check_c611_team.ts`, `check_c617_stages.ts` (the contract's own `NewCase.safeParse` checks), `check_fo8_prospect_won.ts` (Open a case? from a won offer); and ci is green.

Mutation: contracts/runtime.ts principal back to z.object (no .strict) -> check_runtime_r1a.ts "CT-1s fail: an unknown key under principal is refused (400) naming the key" fails (exit 1)

## Checks
* `check_runtime_r1a.ts` (isolated copy `runtime_ct1s`, after `setup_visitor_visa.ts`, R1c and R1d as run-suites orders them): 100/100 passed (exit 0), CT-1s fail and RT-1 pass included.
* `check_runtime_r1d.ts`: 97/97 passed (exit 0).
* `check_runtime_r1c.cjs`: 140/141; the one fail is its speed budget (case page first view 1053 ms and 1115 ms against 1 s, load 1.5 to 2.5 on this 4-core cloud container). No case-page code is touched; CI's runners decide it.
* `run-suites.sh --only "check_c617_stages.ts check_fo8_prospect_won.ts"`: exit 0 (32/32, 48/48; FO-8's Open a case? from a won offer still opens).
* `check_c611_team.ts` (its own fresh copy, by its usage line): 69/70. The one fail is pre-existing and outside this change: "never under the keys IMM 5475's designated individual reads" on `representativeContact` (`engine/runtime/team.ts`, a pure function this PR does not touch; it returns `person.address_*` and `person.phone_*` keys). `run-suites.sh` does not run this suite, so CI never saw it; see Questions.
* Mutation above: run (`principal` back to `z.object` with its `message`) on a fresh copy, R1a exit 1 with only the CT-1s check failing (the case opened, the key dropped); reverted.
* `--changed origin/main..HEAD` chose 784 suites (shared contract): stopped here, as `/next` §4 says; the PR's checks run them.
* A grep of every `principal: {` sender (web, api, tests, journeys, .cjs/.mjs/.py) finds only `{ displayName }`.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* No walk at 1440 px: no screen changes (the Open a case screen sends only the name).

## Questions
Question for the tech lead: `tests/runtime/check_c611_team.ts` fails one check on main's `representativeContact` (IMM 5475's designated-individual keys `person.address_*`, `person.phone_*` returned) and no suite runner runs that file. Recommendation: a `qa/BUGS.md` row for the owner of `engine/runtime/team.ts` (last changed in #4782), and the suite added to run-suites; not in this row's scope, so untouched here.
Question for the tech lead: `NewCase` itself (`contracts/runtime.ts:73`) and its `earlier[]` items still drop unknown keys silently (the reviewer's left-out work, P-582). If the #5309 q5 ruling "refused, never dropped" covers them, recommendation: a follow-up row (top level and `earlier[]` strict; FO-8's `OpenCaseFromOffer` is already strict at its top level), with its own caller grep, since the top level is what `createCase` reads.

## Review
Round 1, my own Opus reviewer (screen-reviewer, REVIEW.md) on 6cd2d24877b76e9592db9127e75597384acaa2b9, full diff: Approve, 0 Important, 0 Nit, 0 Pre-existing. It probed zod 4.6.7 (missing, null, string, array principal keep "Name the principal applicant."; one or several unknown keys, `__proto__` included, named; displayName's own errors unchanged), traced FO-8's path (`prospect-won.ts:213-214` builds `{ displayName }` only) and found no caller sending an extra key. Staged: the review line in `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-keen-allen-ef6n3p.pr-comments.md`; the commits after 6cd2d248 touch only that folder (this body and that file, moved there from the root `qa/reviews/` in 322f37a7).
Round 2 on 322f37a769538084080bba3e7a7fbae2350e79a1, the diff since 6cd2d248 only: Approve, 0 Important, 1 Nit (this paragraph's stale path, fixed here), 0 Pre-existing; no app code changed.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no CT-1s row on main d5cccb8e7; the row is Lead 34's from #5309 q5), open PRs, main's code (`principal: z.object` only in `NewCase`; `OpenCaseFromOffer` is strict at its top level only) and qa/BUGS.md; none.
Docs read: none (no new library API: `z.strictObject` and an object's `error` function as `api/src/official-pages.ts:16` already uses them, zod@4.6.7; the `message`-hides-the-key behaviour checked with a probe, not from memory).
On the demo: http://localhost:4400 › Cases › Open a case behaves as before (the screen sends only the name). The change is visible only to an API caller sending an extra key.
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
