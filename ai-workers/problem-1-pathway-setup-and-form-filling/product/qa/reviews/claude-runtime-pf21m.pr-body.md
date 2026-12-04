**What and why.** PF-21m (R1.34 one person's export and R1.85 erasure; a bug row): the front office's eraser counted only mail filed to the person's own record. Mail filed to their leads and to the prospects whose subject they are was missed, so an erasure could end ERASED or COMPLETED while that mail was still held (SA-11-28: never a false "COMPLETED"). The one-person export (#4565, `person-export/messages.ts`) already treated that mail as the person's, so export and erasure disagreed. Found as reviewer round 1's P1 (Pre-existing) on #4565. Latent today (nothing writes `msg_email` yet); it would go live with the first mailbox writer.

First line: no migration, no route, no shared contract change. One new platform helper, the eraser's one kept-class count, column wording, and the exporter refactored to call the helper (its output unchanged).

**Plan (as built).**
* `api/src/platform/messages/person-mail.ts` (new): `personMailScope(tx, firmId, records)` returns `ownTo` (the lineage's records, their leads, the prospects whose subject they are), `shared` (CORPORATE prospects they are primary contact of or a contact of the company of), `emails` (email on their records, lower case, plus addresses linked to own ids), `phones` (E.164) and `ownLinks`. #4565's rule moved here unchanged, every read through `firmScope`.
* `api/src/platform/person-export/messages.ts`: calls `personMailScope` instead of its own copy (same sections, same items: `check_pf26_person_export.ts` 43/43 before and after).
* `api/src/front-office/erase/eraser.ts`: `mail_not_yet_erasable` (`MAIL_CLASS`) is counted once across the person and their merged records with the scope: every email and address link filed to an own id; on a shared company prospect only emails from, to or cc one of the person's own addresses and links of those addresses (the export's B1 rule, so another contact's mail never holds this erasure); every `msg_unmatched` whose suggestions name any own id. Any count above 0 keeps "filed mail", so the request ends HELD / partial with it named. The SQL stays in `KEPT_SQL` (the "every KEEP table is counted" check still reads it).
* `api/src/front-office/erase/columns.ts`: the three `msg_*` lines say the same.
* Row files: `api/src/platform/MODULE.rows/PF-21m.md`, `api/src/front-office/MODULE.rows/PF-21m.md` (Card unchanged otherwise: no frozen line edited).
* Not in this row: unfiled mail matched by address (PF-26u, stacked on this branch); mail filed to a case (no writer files mail to a case on main; any `case_client` row already holds the request as `awaiting_other_eraser`). Legal reading Unconfirmed: no counsel.

**Review round 1 (5c1831ff92).** Reviewer: Changes (1 Important, 2 Nits, 1 Pre-existing; `screens/PF-21m/review.md`). Breaker: Changes (2 Majors, 1 Minor; `screens/PF-21m/break-report.md`). Each answered with a test that failed first (70/74 on 5c1831ff92's eraser, then 74/74):
* I1 / M1 (a re-run or a new request reads NOTHING while shared-prospect mail is held: the first run nulls `fo_person.email`, the address that matched it): fixed: when any lineage record is already anonymised, every email and link on the shared company prospects is counted (`$5`), so it never reads NOTHING while mail that may be theirs is held. The exact alternative (keep the address while mail is held) is a kept-class decision: question 1, `screens/PF-21m/challenge.md`. Test "review I1, break M1".
* M2 (a resolved unmatched row still counted: a family member's filed mail held this erasure; one email counted twice): fixed: an unmatched row counts only while its email is unfiled. Tests "break M2" (pass and fail).
* m1 (a suggestion id in upper case missed): fixed: compared lower case. Test "break m1".
* N1 (kept-class parameter comment out of date): fixed. N2 (the one-rule source check too narrow): fixed: `messages.ts` may name no front-office table or model at all.
* P1 (Pre-existing: an export after an erasure misses shared-prospect mail, the same cause): not changed here; rides on question 1.

**Review round 2 (d7a9852abb).** Reviewer: Block (1 Important); breaker: Changes (R2-M1, the same path, and two Minors), `review.md` and `break-report.md` "Round 2". Fix prepared in the next commit, its test failing first (74/75 on d7a9852abb's eraser, then 75/75); **round 3 needs the Lead's `Lead allows round 3:` line** before its diff-only review:
* I1 / R2-M1 (staff give the erased record a new email, so the "erased before" marker cleared and a new request read ERASED while shared-prospect mail is held): fixed: the marker rests on the anonymised name alone.
* R2-m1, R2-m2 (Minors: the cautious count also on a first run after an earlier anonymisation or a look-alike name; a former contact held by others' mail on a new request): not changed: both lean to HELD; `challenge.md` question 1.

**Done when** (each a pass and a fail, `tests/check_pf21d_fo_eraser.ts`, scratch database, rows inserted as the app inside the job's firm transaction):
* leads: an email filed to the person's lead → KEPT "filed mail 1" (HELD / partial). Fail: the same email filed to a family member's lead is not counted → ERASED.
* prospects: an email and an address link filed to the prospect whose subject is the person → "filed mail 2". Fail: filed to another person's prospect → ERASED.
* shared company prospect: on a CORPORATE prospect where the person is a contact, the email from and the email cc their own address and the link of their address → "filed mail 3" (the other contact's email and link on the same prospect not counted). Fail: another contact's email and link, none of the person's addresses → ERASED, with the primary contact moved to that other contact, and also while the person is still primary.
* unmatched: a `msg_unmatched` whose suggestions name the person's prospect → "filed mail 1". Fail: one naming another person's prospect → ERASED.
* lineage: an email filed to the lead of a record merged into the person → "filed mail 1", never 2.
* firm: an email filed in firm B to the lead of firm B's person with the same address (and a link) is never counted for firm A's person → ERASED.
* one rule: `messages.ts` and the eraser both call `personMailScope` and `messages.ts` keeps no copy (a source check); `check_pf26_person_export.ts` stays all green with the same sections (43/43; the row said 42, main has 43 since).
* a second run reads KEPT "filed mail 1" again, never ERASED; also for shared-prospect mail matched by an address on the record only, and for a new request on the same person (review I1, break M1).
* an unmatched row counts only while its email is unfiled; a suggestion id in upper case still counts (break M2, m1).
* `graph.mjs --check` exit 0 (front office reads the platform's helper).
* Stop after 3 tries on any test.

Mutation: the lead ids left out of the scope (`ownTo` without `leads`) -> tests/check_pf21d_fo_eraser.ts fails (67/70, exit 1: leads pass, second run, lineage red)
Mutation: the shared-prospect own-address filter dropped (any mail on a shared prospect counted) -> tests/check_pf21d_fo_eraser.ts fails (67/70, exit 1: the three shared-prospect lines red)
Mutation: the count per lineage record again (the mail query run once per record) -> tests/check_pf21d_fo_eraser.ts fails (69/70, exit 1: lineage red, filed mail 2)
Mutation: unmatched matched on the person's id only -> tests/check_pf21d_fo_eraser.ts fails (69/70, exit 1: unmatched pass red)
Mutation: round 1's eraser (no `$5`, unmatched in any state, case-sensitive ids) -> tests/check_pf21d_fo_eraser.ts fails (70/74, exit 1: I1/M1, both M2 lines, m1 red)

**Checks and results** (this copy, scratch databases, live AI off, US$0):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf21d_fo_eraser.ts`: 70/70 at round 1, 74/74 at round 2, exit 0 (56 on main).
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf26_person_export.ts`: 43/43, exit 0.
* `typecheck.mjs` (api and web): PASS, no new type errors (15 known); `graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 413 = 413, exit 0; `module-cards.py pr`: exit 0.
* `run-suites.sh --changed origin/main..HEAD` on a separate worktree of a7c79fc08c: result in the comments file.

**Questions for the tech lead.**
1. **Re-runs after the address is gone** (`screens/PF-21m/challenge.md`). Round 2 counts every email and link on a shared company prospect once the person was anonymised before (never a false COMPLETED; another contact's mail there may then hold the request). The exact way is to keep the person's address while their mail is held, a kept-class decision. Recommendation: keep round 2's rule now and rule on the kept address with the mail eraser row.
2. Phone numbers are not matched on shared-prospect links (export and eraser alike, as #4565's rule). Recommendation: as is until an inbound WhatsApp table exists.

Duplicate check: searched BACKLOG.md, BACKLOG-requirements*.md, history/BACKLOG-done-*.md, qa/BUGS.md, origin/main's code (`personMailScope` absent) and remote branches (no `pf21m`, `pf26u`, `pf26s`); Lead 17 checked open PRs at 14:4x IST: none.

Docs read: none (no new library API; Prisma `findMany` and `$queryRawUnsafe` as already used in these files).

Source: SA-11-28, SA-11-16, SA-11-40, AG-2-93, P-819. Decisions: none new.

Not completing R1.34: this PR is PF-21m only (one PR); R1.34 stays Partial (PF-26u, PF-26s, CS-X1 and two exporters missing).
