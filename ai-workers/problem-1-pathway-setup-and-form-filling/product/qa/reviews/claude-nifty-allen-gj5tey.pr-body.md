Title: evidence: SAMPLE-ESTATE follow-up — review round 1 fixes to the Sample estate page (R1.80)

**SAMPLE-ESTATE follow-up: #6644 merged at f9ee766021 while review round 1's fixes were blocked by the queue rule (B193).** No migration, no shared contract. Docs only: the page `product/design/sample-estate-2026-12.md`, the round-1 report `product/screens/SAMPLE-ESTATE/review.md`, and this body. No product code. Live AI off, US$0.

## What and why
Round 1 (fresh screen-reviewer, at f9ee766021) gave **Changes**: 3 Important and 3 Nit ([verdict line](https://github.com/expat-ready/xpatready/pull/6644#issuecomment-7651731840)). The fixes were committed before the merge, but B193 refused the push while #6644 was queued ([quoted on #6644](https://github.com/expat-ready/xpatready/pull/6644#issuecomment-7651751202)). This PR carries them:
* **I1 two wrong citations.** Inventory line 27 now cites `studio/api/src/demo-off.ts:20`, mounted at `studio/api/src/main.ts:247`, for the 404 off local. Line 29 cites RUNBOOK `:44` and `:50`.
* **I2 an unsourced staging claim.** Line 28 now cites #6625's dry run 48969884616 (refused on `sample-solo`, no free seat) and its table (`sample-firm` is "the smoke user's firm"). It says how the firms got onto staging is **not known**. SE-2's carrier is now STAGING-DEMO-FIRM's staging-only seed route, waiting on #6625. Question 2 cites the table instead of "very likely". Line 32 quotes #6625 instead of "probably".
* **I3 SE-1's check could not pass.** The residue check now covers only the person-name fields, because `demo-residue-names.json` refuses `\bSample\b`, ignoring case, and the watermark must contain it.
* **Nits.** §3 says `specimen()` writes a blank page today. The IMM 5484 citation explains why it has no page number. The fee range is `fee-table.json:27-57`. The employer letter is placed in IMM 5484's Super Visa section.

Item: R1.80

Duplicate check: the change set is round 1's findings on #6644 (merged); no other open PR touches `design/sample-estate-2026-12.md` (searched open PRs for SAMPLE-ESTATE and sample-estate); none.

## Done when
Done when: round 2 (a diff-only review of f9ee766021..head) approves the head with no open Important. Check: `f=product/design/sample-estate-2026-12.md`, then `grep -n 'demo-off.ts:20' $f`, `grep -n 'not known' $f` and `grep -n 'person-name field' $f` each find their line (exit 0), and `grep -n 'very likely\|probably absent' $f` finds none (exit 1). Every SE row still passes `brief-check.sh`. Stop after 3 tries, then "Question for the tech lead".

Mutation: not applicable (a design page; no code or test changes).

Explainer: not applicable (no screen change).

## Checks
* `pr-body-check.py`: exit 0. `brief-check.sh` on this body and on each of SE-1 to SE-5: exit 0.
* No suites: no code changed.

On the demo: nothing changes (no product code; the 13 Dec demo copy is untouched).

Docs read: none (no new library API)

## Questions
None new. The three founder questions are at the end of the page, each with a recommendation.

Context share: about 55%. Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTJM8XmKnCDMjD6ot2
