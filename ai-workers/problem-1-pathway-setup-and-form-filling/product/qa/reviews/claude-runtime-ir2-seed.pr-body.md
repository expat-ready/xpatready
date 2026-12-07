records: IR-2 challenge before build — the realistic Sample demo seed is four changes, and two lie outside its touch list

**IR-2 (Lead 44 via the founder desk; investor-ready audit, #5503 section 5 fix 2), runtime lane.** Records only: no app code, no schema, no migration. Live AI off, US$0. Stopped before building (`/next` §2 "Not ready"): the row as written cannot meet its Done-when inside its touch list ("api/src/demo.ts and the sample files only") without breaking AGENTS rule 4 or a validated-copy rule. A split with a recommendation is below.

## Explainer
What changed: nothing in the app. This PR only carries the question and a proposed split of IR-2.
Why: four facts found on main (4c63099bf), each with its file and line, below.
What could break: nothing; records only.

## What I found on main (4c63099bf)
1. **The "Sample data" ribbon does not exist, and it is a web change.** `grep "Sample data" web/src` finds only the audit's "done by: Sample data" label and the platform frame's stand-in heading. Removing "(Sample)" from names before a per-page ribbon ships leaves screens 3-10 with no Sample label at all (AGENTS rule 4, P-170). The ribbon is web code (screens lane), outside "demo.ts and the sample files".
2. **The front office has no demo seed at all.** `api/src/demo.ts` reset and the configured load touch no `fo_*` table (only the DEMO-LINK consultation type, through `seedSampleFirms`'s `then`). Prospects with values over 4 stages, services, a phone and an identity check need new seeding code writing `FoLead`, `FoProspect` (`valueCents`, `stageId`), `FoService`, `FoPerson` and `FoIdentityCheck` (`prisma/schema/front-office-sales.prisma:382`, `front-office-compliance.prisma:110`) through the firm wall, on the demo bypass use. The audit itself wrote its six leads by hand "the way the journeys write them" (`j_55.ts`). New code: a `demo-front-office.ts` (in the demo module card's paths) calling the front office's own services, plus a decision on whether the reset also deletes and re-seeds front-office rows (it does not today; they are firm-scoped and survive a reset).
3. **Renaming the case's people breaks the finished story's validated copies.** `familyFactsHash` (`api/src/sample-validated.ts:53`) hashes each fact with `nameOf(f.about)`, the person's display name; `samples/validated-imm5257.json` stores three `family_facts_hash` values computed with "Client A (Sample)", "Partner (Sample)"-style names. New names change every hash, so "Validated copy uploaded back" disappears from screen 10 unless the stored hashes are recomputed. Recomputing them by hand is writing a validated record directly (module card invariant P-322, B99) — I will not do that without your word.
4. **The firm and staff names ripple past the sample files.** `samples/firms.json` says "The simulated people in api/src/core.ts RUNTIME_ACTORS must agree (tests/runtime/check_c611_team.ts checks)"; `tests/runtime/check_c611_imm5476_browser.cjs:93` and `check_pf3_platform_schema.ts` read "Sample immigration firm"; the portal tests read "Welcome, Client A (Sample)" 9 times (`check_pf4ps_portal*_browser.ts`). The firm logo is a branding image under `api/src/platform/branding/` (platform lane). 582 files hold "(Sample)"; screens 3-10 need perhaps 30 of them changed.

## Proposed split (recommendation)
* **IR-2a (screens, first):** one "Sample data" ribbon per page on firm and client screens of the demo and local copies. Nothing renamed yet. Done when: screens 3-10 each show exactly one ribbon (browser check).
* **IR-2b (runtime, after IR-2a):** names. `samples/firms.json` firm "Northbridge Immigration" and staff given/family names; `core.ts` actor names in step; `sample-cases.json` family names; the three validated hashes in `validated-imm5257.json` recomputed by `sample-validated.ts`'s own function in a one-off script whose output is checked in (needs your OK on point 3); the tests that read the old names updated. Done when: after a reset, a browser check reads screens 3-10 and finds no "(Sample)" suffix, and the finished story still shows "Validated copy uploaded back".
* **IR-2c (runtime):** `api/src/demo-front-office.ts`, called by reset: 6 leads, 4 prospects in 4 stages with values and services, a client phone, one identity check recorded, written through the front office's services on the demo bypass. Done when: after a reset, `GET` pipeline shows values in 4 stages and the prospect's identity check is recorded (API check plus browser).
* **IR-2d (runtime):** finished story: most documents requested and received, a Sample Transaction Approved page uploaded as the fee receipt. Done when: the case's document list shows received on most lines and the submission card shows the fee receipt.
* Logo: in IR-2b only if the platform lane's branding seed takes a Sample image from `samples/`; otherwise a platform row.

## Done when; stop after 3 tries on any step
* This PR: the Lead answers the two questions below; no app change. Done when: answered on this PR.
Mutation: none (records only; no rule changed) -> no test fails

## Checks and results
* Records only. Read: `api/src/demo.ts`, `api/src/sample-validated.ts`, `samples/firms.json`, `samples/sample-cases.json`, `samples/validated-imm5257.json`, `prisma/schema/front-office-*.prisma`, `api/src/core.ts` RUNTIME_ACTORS, #5503's audit sections 2 and 5.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("ribbon", "realistic sample", "IR-"), open PRs (#5579 IR-6 concept and #5572 DEMO-MENU are different rows), main's code and qa/BUGS.md; none. Row IR-2 is not in main's BACKLOG.md; built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no app file touched.
Reviewer: none owed (records only, no app change).

On the demo: nothing changes.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Question for the tech lead: split IR-2 as above (ribbon first, then names, front-office seed, finished-story documents)?** Recommendation: yes. The ribbon must land before or with the renames, or screens 3-10 carry no Sample label (AGENTS rule 4); the front-office seed is new code beyond "demo.ts and the sample files".
2. **Question for the tech lead: may IR-2b recompute the three `family_facts_hash` values in `samples/validated-imm5257.json` for the new names?** Recommendation: yes, with the stored values produced by `familyFactsHash` itself from the same facts (only the display names differ; the answers' given and family names, and so each copy's written values, stay as validated; if the facts' own names changed too, the Adobe validation would no longer hold and the copies would need validating again), and the PR stating it; otherwise the finished story loses "Validated copy uploaded back". Alternative: keep the case people's names and rename only firm, staff and front office.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot7GFxymXbGt1MFWv1
