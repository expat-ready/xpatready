Shared contract: `engine/runtime/team.ts` and `engine/runtime/readiness.ts` (engine rules, additive: a new optional readiness input and three new exports); `api/src/platform/settings.ts` gains one PF-3 key. No migration.

## Explainer
What changed: the representative printed on forms and named on a filing review is always the case's lead representative as the firm's records hold them today. Their licence number comes from their own licence record each time, so a corrected number shows on the next render. If that person leaves the firm (deactivated, suspended or deleted), their licence is never printed again: the case's IMM 5476 representative block is empty, Ready to file shows the CRITICAL line "The representative of record has left the firm: choose a new one.", and a review of the filing is refused (409) in those words. A firm may also set "Default lead representative for new cases" (none by default). Only a licensed, active person can be chosen; anyone else is refused 422. A new case opened with no representative named then takes that person.
Why: R1.92 / AG1-LICENCE (BACKLOG.md:1870; AG-1-32, AG-1-51, AG-1-58, AG-1-68, AG-7-104; P-967). It is also the prerequisite of AG1-LEAVER (R1.75), which hands a leaver's cases to a licensed colleague or to this default. Lead 14's answer on #6643: https://github.com/expat-ready/xpatready/pull/6643#issuecomment-7652459609 ("build AG1-LICENCE first, then AG1-LEAVER").
What could break: (1) Naming a deactivated person as representative is refused in new words ("… has left the firm, so cannot be the representative of record.") instead of "not a licensed representative". IJ-2's suite now checks the new words. (2) Readiness reads the case's firm once more per prepare view (`firmByKey`, already read by the same view elsewhere). (3) With the setting unset, opening behaves exactly as before.

## What and why
One row, AG1-LICENCE. It touches only what the row names: `engine/runtime/team.ts` (`cannotRepresent` reads status), `api/src/readiness.ts` with its inputs, the case-open path's default (through `firms.ts`, which `openingTeam` already reads), one PF-3 setting key with its route, and the test. AG-1-58's "licensed user" rule is shared, not copied: the retainers' SQL moved to `platform/identity/licensed.ts`, and both the retainers and the new setting call it.

## Plan
1. `team.ts`: `cannotRepresent` refuses a person who left, in words about leaving. `representativeLeft(firm, members)`. Only an active representative's facts reach IMM 5476 (`representativeFacts`, `representativeContact`, `representativeLicence`, `representativeAnswers`).
2. `readiness.ts` (engine): a new input `representativeLeft`. The line goes on the existing `representative_review` code with its own key (`left|…`), owed by staff. A new code would need a migration (`readiness_pass_known_code_check`), and a pass of "not reviewed" never covers this line.
3. `readiness-inputs.ts`: `representativeHasLeft(db, caseId)` reads the firm's platform rows through `firmByKey` (one source). `api/src/readiness.ts` refuses the review 409 with the words, before the "only the representative" check, so the case officer also reads why.
4. PF-3 key `case_team.default_lead_representative` (uuid or null, default null, `agent/settings:edit`). `GET|PUT /api/platform/settings/default-lead-representative` (`features/default-lead-representative.ts`) refuses an unlicensed, inactive or unknown person 422 `NOT_LICENSED` on `staffId`, with one audit line per change through `writeSetting`.
5. `firms.ts`: the firm's `defaultRepresentative` is the setting's person while they may represent; unset or no longer licensed, the earlier rule (the one licensed firm head).

## Done when; stop after 3 tries
Done when: `tests/check_ag1_licence.ts` passes on a fresh isolated copy, each rule with a pass and a fail:
* IMM 5476 rendered for a case shows the representative's credential number from the platform table, and after that number changes the next render shows the new one (pass); the old number is shown nowhere (fail).
* Deactivating the representative: the block is empty, the CRITICAL item shows, and a review is refused 409 with its words (pass); active again, none of it (fail). Engine: a pass written for "not reviewed" does not cover the left line (fail).
* The default setting refuses an unlicensed person (422, nothing saved), and someone without `agent/settings:edit` gets 403 (fail). Set to a licensed person, a new case gets them as lead representative, and a representative named at opening still wins (pass). A default who has since left is passed over (fail).
* With no default, the case gets none from the setting (fail; see Questions).
Stop after 3 tries, then "Question for the tech lead" on this PR.

Mutation: team.ts activeRepresentative without the `left` test -> "AG1-LICENCE fail (engine): a representative who left gives nothing" fails (exit 1)
Mutation: engine readiness.ts the left line's key without `left|` (and the review line's key without its earlier day) -> "a pass written for \"not reviewed\" does not cover the left line" fails (exit 1)
Mutation: readiness.ts the review's left check removed -> "AG1-LICENCE pass (b): a review is refused 409 in those words" fails (403, exit 1)
Mutation: firms.ts the setting ignored -> "AG1-LICENCE pass (c): a new case opened with no representative named gets the default" fails (exit 1)
Mutation: the route's licensed check removed -> "AG1-LICENCE fail (c): the default setting refuses an unlicensed person (422 …)" fails (200, exit 1)

## Checks
* `tsx studio/tests/check_ag1_licence.ts 4594 xr_studio_ag1lic_fresh` on a fresh isolated copy, started and stopped in the same command (`isolated.sh ag1lic_fresh 4594 start --ttl 60 … && trap '… stop' EXIT && …`): 28 passed, 0 failed (pack exit 0).
* Each mutation above was run and caught (exit 1), then reverted (the three API mutations on one restarted copy).
* `run-suites.sh --changed` selects every suite (shared engine files), so I ran the suites of the files I touched: `check_ij2_firm_from_platform` 32/32 (after its words update), `check_readiness_pass_codes` 4/4, `check_c76_readiness` 91/91, `check_c710_figure` exit 0, `check_pf3_platform_schema` 75/75, `check_fo5_retainers` 248/248, `runtime/check_qa289_rep_phone` 17/17, `runtime/check_bk23_phone_and_compared` 28/28. The PR's checks run the rest.
* `runtime/check_c611_team`: 69/70. The one failure is pre-existing and not touched here: "C6.11 fail (ruling on #1072): never under the keys IMM 5475's designated individual reads" expects no `person.address_*` keys, which B107 (QA-300) added to `representativeContact` on main before this PR.
* `tsc --noEmit -p api/tsconfig.json`: exit 0, no errors. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* No walk at 1440 px: this row adds no screen (an API, a setting and a readiness line the existing panel lists).

## CI fix after the label (round 3)
* `pr-suites` part 22: **B164** (P-425, no combination key in engine or API code) read the setting key `cases.default_lead_representative` as a new program's combination: five letters, one dot, `keyLike`'s pattern. It is renamed to `case_team.default_lead_representative`, with no other change. The rename touches `settings.ts`, the test's database read, the module-card row and this body. After it: `check_b164_no_engine_keys.ts` 68/68 (exit 0), and `check_ag1_licence.ts` 28/28 on a fresh isolated copy (pack exit 0).
* `pr-suites` parts 9 and 23 are not this PR's. They come from main's RQ-07 (case links, #6636), which CI merges into every PR: `check_csv1_inputs.ts` names `features/case-links.ts POST /api/runtime/cases/:id/links body` (unparsed), and `check_case_rq04_client_kind.ts` expects RQ-04's migration to be the newest, which RQ-07's `20261212160000_shared__rq07_case_links` now follows. This PR touches neither file.

## Partial duplicate (from the row) and how it is reused
IJ-2 (#6464, merged 11 Dec) moved firms and users to the platform tables. This row reads them through IJ-2's `firmById`/`firmByKey` and adds only the licence source, the departed rule and the default. IJ-2's earlier derived default (the one licensed firm head) is kept as the fallback when the setting is unset.

## Questions
* Question for the tech lead: the row's "with no default the case gets none (Unassigned as today)". Today a new case always opens with a representative: the named one, else the firm's default, else the firm's only licensed person, else "Open a case" asks (engine `openingTeam`). Opening a case with no lead representative at all (AG07-D19's "Needs a lead representative") would change every opening path and the readiness and review routes that assume one. My recommendation, as built: with no default set, the setting contributes nothing and opening is unchanged, as the test's "with no default" check proves. AG1-LEAVER's "Needs a lead representative" state for a moved case is its own row's work.
* Legal points: the departed rule follows AG-1-51 as the row states it. Unconfirmed: no counsel.

Duplicate check: searched BACKLOG*.md (AG1-LICENCE row line 1870 only), history/BACKLOG-done-*.md (none), open and closed PRs and remote branches naming AG1-LICENCE (none), main's code at 767d3bee7 (`grep -rni "default.*lead rep" api/src prisma`: none; "left the firm": only the erasure comment) and qa/BUGS.md (none); none.
Docs read: none (no new library API: zod's `z.uuid()`/`z.strictObject` and NestJS controllers as in `features/case-at-risk.ts`; Prisma `$queryRaw` as in the retainers service it was moved from).
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: nothing changes until a firm sets the default (`PUT /api/platform/settings/default-lead-representative`); the demo copy is not touched.
Card unchanged: the row's items are in `api/src/MODULE.cases.rows/AG1-LICENCE.md` and `api/src/platform/MODULE.rows/AG1-LICENCE.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRdVGNAvXR2e2tTyYL
