Title: forms: C3.7 — FORM-RETIRE-RELEASED: a released form a draft still uses says on Delete to remove it there first, then retire it

No migration. No shared contract changed.

## What and why
Row FORM-RETIRE-RELEASED (BACKLOG, forms; the MINOR-BATCH-F1 reviewer's pre-existing finding, answered on https://github.com/expat-ready/xpatready/pull/6882). On main (d1e98e04a1), for a released form that a combination's draft still lists, `formCan` (`api/src/form-uses.ts`) answered Delete with "It was released, so it is retired, never deleted …" while Retire said "Still used: <draft>." So Delete pointed at a Retire that was refused. This is the same class as QA-109 (the never-released case, fixed in #6882).

**Change:** one branch in `formCan`. A released form that something still uses now gets on Delete: "Still used: <draft>. Remove it there first, then retire it: it was released, so it is retired, never deleted (released versions and cases point to its exact edition)." Once nothing uses it, Retire is open, and the Form library row's one action is Retire, not greyed (`rowActionOf`, unchanged). The QA-109 words (approved file, retired line) keep their priority and text.

## Plan
1. Add the released case to `formCan`'s "remove it there first, then retire it" branch. 2. Check lines per case on `formCan` and on the row (`rowActionOf`). 3. Mutation: main's `formCan` fails the new lines. 4. Suites that read these words. 5. Review.

## Checks and results
* `run-suites.sh --only` (commit f08540ca35), exit 0: `check_forms_minor_f1.ts` 22/22 (no database, US$0), `check_forms_s4_finder.ts` 145/145, `check_forms_s4_runs.ts` 91/91, `check_forms_s4_library_browser.cjs` 114/114.
* typecheck exit 0; `graph.mjs --check` exit 0; any ratchet 413 = base 413.
* The new check: 5 new lines: released + used by a draft, on `formCan` ×2 and on the row; released + unused, on `formCan` and on the row).

Mutation: with main's `form-uses.ts`, `check_forms_minor_f1.ts` fails 2 lines ("released and used by a draft: Delete names the draft…" and "never 'it is retired' on Delete while Retire is refused"); 20 pass. The 3 others pass on main too, because they pin behaviour that main already has right.

## Explainer
What changed: the Delete reason for a released form still used by a draft.
Why: Delete said the form "is retired" while Retire was refused, which is a dead end for the person.
What could break: a check that matches the old released wording exactly. The suites that read these words (`check_forms_s4_finder`, `check_forms_s4_runs`, `check_w1_structure_r3`, `check_forms_s4_library_browser`) only match on "never deleted", "retired line" or "Still used", and the new words keep all three.

Duplicate check: searched BACKLOG.md (the row itself), history/BACKLOG-done-*.md, open PRs (FORM-RETIRE-RELEASED, formCan: none), main's code and qa/BUGS.md; QA-109 is the never-released case, done in #6882; none
Docs read: none (no new library API)
Card unchanged: api-forms (no entry point, invariant or table changed); the check is in `MODULE.forms.rows/FORM-RETIRE-RELEASED.md`.

On the demo: Shared library › Forms: on a released form that a combination's draft still lists, the row's greyed Retire says what uses it. The new Delete words show where a Delete is refused (the 409, and the re-check when a Delete change is approved), never in the drawer. Reviewer round 1 (fe8d556c): Approve, 0 Important, 3 Nit. Nit 3 (this line) is fixed here. Nits 1 (an approved+released+used line) and 2 ("remove it there first" on a latest release; the uses panel already says a later release must drop it) are left for a follow-up row, outside this row's one branch.
Cost: US$0. Context share: about 40%.

## Done when; stop after 3 tries
* The new `formCan` and row check lines pass, main's `formCan` fails them, the suites that read these words pass, and the reviewer approves.

## Questions
Question for the tech lead: `module-cards.py pr` here fails on `api/src/MODULE.cases.md`, 41 lines, over 40. It is already 41 lines on main (3d5cc7758f, runtime QA1076-DOOR), so any api/src PR trips it. This PR leaves that card alone; whose lane trims it?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowPNiNEgkNgS7oTn8x
