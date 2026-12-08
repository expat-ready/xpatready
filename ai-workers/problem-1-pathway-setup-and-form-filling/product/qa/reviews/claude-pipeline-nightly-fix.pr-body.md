Title: pipeline: nightly — root causes of the red nights (8 Dec run on today's main); plan names an R1 row's journey instead of failing bare

Gate file (`.github/workflows/nightly.yml`): a **draft**; the founder merges it (P-188). Live AI off, US$0, no run cancelled (P-371).

## Explainer
What changed: the nightly's `plan` step, when "Run workflow" names an R1 row (e.g. `R1.5`), now fails with the command that re-tests it (`gh workflow run walks.yml -f journeys=j_5`) as a `::error` annotation and in the run summary, instead of a bare "not a capability id". C ids, the full set and every other job are unchanged.
Why: the NIGHTLY-FIX brief (Lead 63, 8 Dec): no green full nightly on main since at least 6 Dec. This PR names each failure's root cause; only one of them lives in `nightly.yml` or `tools/`.
What could break: nothing on the schedule or a full "Run workflow" (the plan step's path for an empty or C-id input is byte-for-byte the same output; dry check below).

## Root causes of the 8 Dec nightly (run 48005141675, scheduled, created 06:47 UTC = 12:17 IST, head 36e3541e5), checked on today's main 55dcc1af28
Round 2 (Lead 70's brief, 8 Dec): every failing job of that run, its log line, and whether it still shows on main 55dcc1af28 (the brief's main; origin/main 8f299b922 since, merged into this branch, adds only pipeline and records commits on top). The 18:18 IST revert is f4e7d475 (#5971, 12:48 UTC): it takes out #5900 (PL-16 client words, merged 04:30 UTC, so inside the run's head) and carries #5989's FO-3st3 Dubai test fix (164fec08).

### Still on main (open)
| Job | Log line | Root cause | Evidence on main 55dcc1af28 | Owner |
|---|---|---|---|---|
| `walks batch 2` · j_57 | `FAIL j_57: FAIL (exit 1, 12 PASS, 14 FAIL, 0 HELD)`; every FAIL line ends `(part missing: test-mode proof, part 5: no test connected account on this copy)` | **Ours (pipeline).** The nightly walks every Works row's journey (`walk-plan.mjs --event nightly`), j_57 included, on a copy with no Stripe test account. j_57 needs Stripe test mode, which only `walks-stripe.yml` has (environment `stripe-test`, `J57_STRIPE_ACCOUNT`). The product is fine: | `walks-stripe` on push of 55dcc1af (run 48108752002, job 147637616448): `walk j_57: 27 PASS, 0 FAIL`. `walk-plan.mjs` and `nightly.yml`'s walk step unchanged since the run (no commit to either in 36e3541e..55dcc1af28), so the next nightly walks j_57 unkeyed again. | **row for the tech lead** (not fixed here: changes `walk-plan.mjs`'s nightly set, a gate file of its own) |
| `walks batch 4` · j_91 | `HELD R1.91 W1–W10, W12: j_91 calls Stripe test mode only in walks-stripe.yml on main (environment stripe-test); not keyed here (J91_KEYED unset), nothing called` → `FAIL j_91: FAIL (held)` | **Ours (pipeline)**, the same as j_57: a keyed journey walked unkeyed in the nightly, where a HELD step is a FAIL (P-405, `walk-plan.mjs` verdict). | Unchanged on main as above. Separately, the keyed walk is red on main too: `walks-stripe` at 55dcc1af (job 147632339193) `FAIL R1.91: the walk ran to its end — locator.waitFor: Timeout 45000ms … getByRole('link', { name: /^\s*Cancel (plan\|subscription\|trial)\s*$/i })`, 19 PASS 1 FAIL. | **row for the tech lead** (nightly set) + **runtime/screens** (j_91's Cancel control) |
| `walks batch 1` · j_10 W3 | `FAIL J-10 W3 run-time schemas: at most 28 inputs (the reviewed count, 6 Dec) reach a schema this walk cannot take apart; … — 30` | Two more run-time schemas reached since the 6 Dec review; QA-863 (b) (Open). | `j_10.ts:281 const RUNTIME_SCHEMAS = 28` unchanged on main; QA-863 Open in `qa/BUGS.md`. | qa (QA-863) |
| `walks batch 3` · j_77 W3 and `walks batch 4` · j_100 W4 | `FAIL J-77 W3 pass: Refused (Sample) is the latest; 1 earlier decision opens the history in place …`; `FAIL R1.100 W4: Settings → Terms shows the Owner's three acceptances …` | QA-921 (Bug in the test, Major): both walks still assert words that IR-9 (#5590, the terms version shown as a date) and IR-2a (one Sample ribbon) changed on purpose. | QA-921 **Open** in `qa/BUGS.md` on main; `j_77.ts` and `j_100.ts` unchanged since the run. | qa (QA-921) |
| `walks batch 4` · j_97 | `##[error]FAIL j_97: no journey (P-405)` | R1.97 is Works in `qa/CAPABILITIES.md` (evidence: nightly suites `check_aud1c_chain`) but has no `tests/journeys/j_97.ts`; the nightly fails a Works row with no journey (P-405), and R1.97 is not in `NO_JOURNEY_YET`. | `tests/journeys/j_97.ts` absent on 55dcc1af28; R1.97 still Works there. | **row for the tech lead** (write j_97, or the row's evidence ruling) |
| `walks batch 4` · j_98 | `journey j_98: exit 1` … `j_98.ts:115` `waiting for getByLabel(/Email/i).first()` … `locator resolved to <section data-email-section="true" aria-labelledby="email-…">` | In the test: `/Email/i` first matches the record page's **Emails** section (`mailbox/thread-panel.tsx:52-53`, heading `WORDS.emailSection = "Emails"`), not the person's Email box, so `fill` waits on a section. | `j_98.ts:115` and `thread-panel.tsx:52-53` unchanged on main. No `qa/BUGS.md` row names it yet. | qa (new row: an exact label, e.g. `/^Email$/i`) |
| `walks batch 4` · j_105 | `HELD R1.105 W5: the close at 90 days … is R1.22-later for R1.105 (P-916; Lead 44's ruling A601, 7 Dec): not walked, not scored` → `FAIL j_105: FAIL (held)` | A ruled HELD step; the nightly counts any HELD as FAIL (P-405). By design until R1.22, so the nightly stays red on j_105 until then. | `j_105.ts` unchanged on main. | **row for the tech lead** (ruling: hold the step out of the nightly, or accept red until R1.22) |
| `walks-report` | `##[error]red 2 nights running: R1.10 R1.77 (qa: a qa/BUGS.md row each)` | Follows from j_10 and j_77 above; the job works as designed. | — | follows j_10, j_77 |

### Fixed on main since the run (dropped)
| Job | Log line | Fixed by | Evidence |
|---|---|---|---|
| `suites (13)` | `FAIL C7.2 T1 pass: an Indian passport shows neither question … — {"country":"AFG",…}` (check_qa165_taiwan_israel_api.ts) | #5900 (India answers read back as Afghanistan), reverted by f4e7d475 | The revert's head 164fec08: merge-queue `ci` run 48049010887, all 24 `parts` green (the full suite set, same 24-way split as the nightly). `engine/runtime/client-words.ts` and `country-lists.ts` absent on 55dcc1af28. |
| `suites (12)` | `FAIL C7.2 R4 pass (#1318 M1): an Indian passport … — {"country":"AFG"}`; `FAIL setup: … citizenship … India — {"person.citizenship":"Afghanistan",…}` (check_qa165_readiness_paths_api.ts, check_qa395_q8a_counts.ts) | #5900, revert f4e7d475 | as above (164fec08's message names parts 12, 14, 18 and C3.16 as #5900's) |
| `suites (18)` | `check_runtime_r1c.cjs FAIL … TimeoutError` waiting for `getByRole('group', { name: /ever committed, was arrested/ }).getByLabel('Yes')` | #5900 (its questionnaire.tsx wording), revert f4e7d475 | as above, part 18 green on 48049010887 |
| `suites (15)` | `FAIL FO-3st3 J-T3 pass: in Asia/Dubai the same Monday starts at 18:00 (09:00 Toronto)` | the Dubai race, #5989's test fix carried into the revert (164fec08) | as above |
| `works` · C3.16 | `FAIL C3.16-5 pass (break round 3, M1): it lists that document as where the household's answer comes from …` red twice | #5900, revert f4e7d475 | named in 164fec08's message; C3.16's pack was green on 7 Dec (47732223162, job 146344135692) |
| `works` · C7.5 | `FAIL C7.5-6b precondition (FQ-10): a saved AI review of IMM 5257 for these fixed values is recorded …` then 6b-15 | Most likely #5900: the saved review replays only on the same field values (`C7.5.test.ts:43`, "keyed on the form edition and its field values"), and #5900 changed the citizenship read back. Inferred, not re-run here (lane copy has no database); the next nightly confirms. | C7.5's pack green on 7 Dec (job 146344135672) and red on 8 Dec with #5900 the app change between; `acceptance/C7.5.test.ts` unchanged since. |
| `walks batch 1` · j_10 W2 | `FAIL J-10 W2 platform: … 922 probes, 1 not as ruled on 1 routes — ["POST /api/platform/me/passkeys wrong-type(credential) → 409"]` | 7e33fd1f "R1.5 J-10 round 1 (breaker) — every wrong credential gets the one plain sentence naming credential" (`passkey-door.ts`), merged with #5884 (b8e626c9, 16:39 UTC), after the run's head | on 55dcc1af28; not in 36e3541e |

## Earlier nights (6, 7 Dec; round 1)
The 7 Dec dispatch 47824721531 failed on `not a capability id: "R1.5"`: **ours, fixed here** (the plan step below). Of the rest, PA6 (8491502b), j_15 (253b8c18), QA-876 suites (4), j_111 and j_119 were fixed before 8 Dec and did not recur; j_10, j_77 recur above; j_70 (QA-866) walked green on 8 Dec (`PASS j_70: PASS (exit 0, 29 PASS, 0 FAIL, 0 HELD)`, batch 3 failed on j_77 only).

## Rows for the tech lead (not fixed here)
* **Keyed journeys in the nightly (j_57, j_91):** the nightly's walk set should leave out (or route to `walks-stripe.yml`) the journeys that need Stripe test mode, or the nightly is red every night by construction. A change to `walk-plan.mjs --event nightly` (and its self-test); a pipeline file, so the founder merges.
* **R1.97 · j_97:** Works with no journey (P-405).
* **R1.105 · j_105 W5:** a ruled HELD (A601) fails the nightly until R1.22.
* **j_98:** a test locator row for qa (above). QA-863 (j_10 W3) and QA-921 (j_77, j_100) are Open qa rows already.
* The 8 Dec scheduled run arrived at 06:47 UTC, 10.4 h after its 20:23 UTC tick, inside the lateness this PR measured in round 1 (GitHub's queue, not ours).

## Proof: dry check (the dispatch was refused to this lane)
`gh api -X POST …/actions/workflows/nightly.yml/dispatches` was refused by the lane hook (P-911: a lane's REST writes are its own draft PR and comments only). So the plan step's script, extracted from this branch's `nightly.yml` with a YAML parser, was run in bash with `GITHUB_OUTPUT`/`GITHUB_STEP_SUMMARY` files:
| `capabilities` | exit | `caps` output | summary |
|---|---|---|---|
| (empty) | 0 | `[]` | **Full nightly set** on 24 parts … (unchanged) |
| `C11.10 C5.4` | 0 | `["C11.10","C5.4"]` | **Re-test** of C11.10 C5.4 (unchanged) |
| `R1.5` | 1 | — | `::error title=nightly plan::R1.5 is a Release 1 row: its re-test is its journey, not a pack. Run: gh workflow run walks.yml -f journeys=j_5 …` |
| `C11.10,R1.4` | 1 | — | the same for R1.4 → `j_4` |
| `foo` | 1 | — | `not a capability id: "foo" (want e.g. C11.10)` (unchanged) |
Also: actionlint (the version and checksum `workflow-lint.yml` pins) clean on `nightly.yml`; `tests/check_pf8r_nightly_job.ts` 6/6. For a live proof, the Lead or founder may run:
`gh workflow run nightly.yml --ref claude/pipeline-nightly-fix -f capabilities=C11.10` (plan passes, one pack) and `… -f capabilities=R1.5` (plan fails with the new line).


## Done when
Each failure of the 8 Dec nightly named with its log line and its evidence on today's main (above) · the revert-fixed ones dropped · the plan-step fix in (`nightly.yml`) · checks green · the reviewer's diff-only Approve names the current head.

Hand-over (round 2, 8 Dec): merged origin/main 8f299b922; root causes rechecked on 55dcc1af28; the `nightly.yml` diff is unchanged from round 1. Next: the founder merges (gate file); the four rows above go to the tech lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoa313kJCnqQ6vSD2d
