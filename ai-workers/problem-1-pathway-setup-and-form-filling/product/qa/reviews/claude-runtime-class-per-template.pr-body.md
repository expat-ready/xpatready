Title: runtime: QA696-CLASS-PER-TEMPLATE — a message's class is its template's, never the caller's (R1.80, PF-19b consent)

Row: QA696-CLASS-PER-TEMPLATE (runtime; PF-19b consent; Item: R1.80; P-1025; QA-696 (1)). No migration, no shared contract change (`ports/` untouched). US$0, live AI off.

## What and why
P-1025 (founder, 14 Dec) answers QA-696 (1): a message's class (SERVICE or MARKETING) is fixed by its template, never chosen by the caller. Before this, the document chase (`api/src/documents/chase.ts`) sent its two registered messages ("Document received", "Missing documents") as a hard-coded SERVICE. It ignored the class registered for the template, so a template registered as MARKETING would skip the consent gate.

* `api/src/platform/automation/registry.ts`: a new `templateClassOf(registry, key, position, copyClass)` returns the registered step's class. A firm's copy of the step can make it stricter (MARKETING) but never lighter. This is the engine's existing break-m6 rule, now in one place.
* `api/src/platform/automation/engine.ts`: uses `templateClassOf`. Behaviour is unchanged.
* `api/src/documents/chase.ts`: `message()` returns the template's class, and both sends use it. The chase no longer names a class.
* QA-696 (2) (withdrawals stay per person, except one-click unsubscribe) needs no change, as the row says.
* Legal point (CASL): Unconfirmed: no counsel.

## Plan
1. Put the class rule in one helper on the automation registry, which holds the templates (recipe steps).
2. Send the chase's two messages with the template's class.
3. Add the row's test to `check_ag11_docchase.ts` as section K1. The consent decision comes from the real `ConsentStore`.

## Done when
* A caller that asks for SERVICE on a marketing template gets the template's class instead, and the consent check runs. Existing service mail still sends. Test: `tsx studio/tests/check_ag11_docchase.ts`, section K1 ("QA696-CLASS-PER-TEMPLATE K1 …"):
  * The Missing documents template, registered as MARKETING, goes out as MARKETING. A person who never consented is refused (SUPPRESSED) and nothing is sent.
  * The same chase on its SERVICE template (as registered in the app) still sends, as SERVICE.
  * A firm's copy of the step marked SERVICE does not lighten a MARKETING template.
  * The "Document received" template, registered as MARKETING, goes out as MARKETING too. It is refused without consent and no acknowledgement is sent (review round 1, nit 1).
  * Unit check: `templateClassOf`'s three cases.
* Stop after 3 tries.

Mutation: chase.ts sends the caller's class again (`class: "SERVICE"` in place of `class: m.class`). `check_ag11_docchase.ts` then FAILS: 34/36, exit 1, on both K1 "fail" checks. Reverted after. The same mutation on the receipt line alone (chase.ts:232) fails the receipt check: 36/37, exit 1.

## Checks and results
* `tsx studio/tests/check_ag11_docchase.ts`: 37/37, exit 0.
* `run-suites.sh --changed origin/main..HEAD` chose 450 suites (shared files), so per `/next` §4 only the suites of the touched files ran here, each with exit 0: `check_ag11_docchase.ts`, `check_pf20_engine.ts` (62/62), `check_pf19r_every_sender.ts` and `check_fo12b_recipes.ts`. The PR's check runs the rest.
* `tsc --noEmit -p api/tsconfig.json`: exit 0.
* `node product/tools/graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413 → 413, exit 0.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md on main (QA696, QA-696), main's code (`templateClassOf`), open PRs' titles and bodies (QA-696, CLASS-PER-TEMPLATE) and every open PR's files (chase.ts, automation engine and registry, the docchase test); none. qa/BUGS.md has QA-696 itself (Open, the source of this row).

Docs read: none (no new library API).

Card unchanged: the platform module card's invariants and entry points do not change (the consent gate is unchanged; the class now comes from the registered template). The cases card does not cover `documents/`.

## On the demo
No screen changes. At :4400, the Automatic messages page still lists "Document received" and "Missing documents" as before. Their emails go out with the class registered for them (SERVICE), as before.

## Questions
* Question for the tech lead: MailPort callers still choose a class per send. Billing exit notices, billing emails and the complaint reminder send SERVICE to a named staff member and TRANSACTIONAL to a bare address, under one `templateKey`. None of them is a marketing template, so no consent is skipped today. Strict "class per template" there would need one class per templateKey plus a person for every recipient. Recommendation: a follow-up row, or a ruling that TRANSACTIONAL for an address with no person record stays allowed. This PR does not touch them (the row's example and test are the chase). Some MessagePort callers also choose their own class, all as TRANSACTIONAL: `case-checklist.ts:509`, `reupload-ask.ts:50` and `front-office/activity/service.ts:65`. The last one is pre-existing and riskier: a staff member's free text goes to a front-office person as TRANSACTIONAL under no template, so promotional text there would skip marketing consent. Recommendation: one later row covering all of these (review round 1, nit 2 and the pre-existing finding).

Cost: US$0. Context share: about 30%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxULPja8hWc5rEPibt
