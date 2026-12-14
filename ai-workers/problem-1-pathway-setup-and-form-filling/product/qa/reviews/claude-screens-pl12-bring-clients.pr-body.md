Title: screens: PL-12 — Bring your clients: the Pricing line and "Import your clients" on Get your firm ready (R1.35)

**Blocked: question for the tech lead below.** Parts 1 and 2 are built. The check (part 3) shows that the 10 open matters cannot import on a new firm on main. The people the import makes are not case clients, so AG18-CASE's target answers "no client of your firm has this email" on every case row. Stopped here as the rules say (not ready: an open question). The PR stays a draft.

## Explainer
What changed: (1) Pricing shows one line under the plans: "Bring your clients: CSV import of clients and open matters." It comes from Pricing's one claims file and cites R1.35. No setup time is stated: it stays Sample until the founder states one. (2) Home's "Get your firm ready" has a seventh item, "Import your clients", linking to My account › Import. It ticks itself once one import run of the firm has finished (COMPLETED or PARTIAL). A FAILED run imported nothing, so it does not count. A later undo does not untick it. Only people holding agent/import:run see it (Owner and Admin).
Why: PL-12 (CR-356; P-944), narrowed by Lead 6 on 13 Dec: AG18-CASE (#6661) is the only case import target. No new target, no migration.
What could break: the checklist now has 7 items, not 6. `check_ir4_firm_ready_browser.ts` is updated to 7 (and 6 for a one-seat plan). The claims check also scans the new line, and R1.35 is pinned as Works (qa, 11 Dec).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("Bring your clients", "Import your clients", "open matters", MIGRATE-OFFER), open PRs, main's code (`git grep -iE "bring your clients|import your clients|open matters"` on origin/main f383b08e: none), qa/BUGS.md: none. I read PR 6661's merged diff (AG18-CASE): it adds the case target, its registration, the engine's resolve and lines, and one migration. None of parts 1 to 3 is on main.
Waits on: #6661 merged (yes, 851e8cbc in origin/main).

Done when: one check, `tests/check_pl12_bring_clients.ts` on a new firm, through the engine's routes on an isolated copy. The dry runs list 60 CREATE rows (50 people and 10 open matters); the runs make 50 people and 10 cases on the right programs; a re-run adds nothing; undo removes the 10 cases; a row with an unknown program is an ERROR with its reason; the checklist ticks "Import your clients"; Pricing shows the line (browser, axe clean); walls hold (firm B sees none of it).
Stop after 3 tries on the same red check, then ask the tech lead.

## Checks and results (isolated copy screens_pl12 :4741, PLATFORM_IDENTITY=local, live AI off, US$0)
`tsx tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12`: **18/23, exit 1.** Every fail is the case half:
* PASS: 50 people. The dry run lists 50 CREATE and writes no one; the run makes 50 (COMPLETED); the same file again creates no one.
* PASS: the checklist. "Import your clients" is not done before the first run and done after it. Firm B's own FAILED run does not tick firm B's item.
* PASS: walls. Firm B lists none of firm A's imports, gets 404 on A's batch and holds none of A's people or cases. A's client email in B's file is a row error.
* PASS: Pricing at 1440 px. The line shows word for word, once, outside the plan cards, with no setup time. axe finds 0 serious or critical. No page error.
* **FAIL: BC1/BC2/BC3/BC5 cases.** All 11 case rows are ERROR: `Client's email: no client of your firm has this email (a case import never creates a client)`. The run ends FAILED and makes 0 cases, so the undo answers 409.
* **FAIL: BC4.** The "Golden passport" row is an ERROR for the same client reason, so its program rule is never reached.

## Questions
**Question for the tech lead 1 (blocker): the 10 matters cannot import on a new firm on main.** The person target (`front-office/import-targets/person.ts`) makes `fo_person` rows only. AG18-CASE's `resolve` looks for a `case_client` (PERSON) whose person has the email, and "a case import never creates a client" (Lead 14 (1)). Today only a won prospect (`case-clients/prospect-won.ts`) or a case opened by hand makes a case client. So on a new firm, "50 clients, then 10 open matters" gives 10 row errors. The row that makes imported people into clients is **AG18-PEOPLE** point (2): "a client row also gets a client number from the firm's one counter … and a file owner".
Recommendation: PL-12 waits on AG18-PEOPLE point (2) and runs this same check once it merges. Parts 1 and 2 stay on this branch, unmerged until then. "Bring your clients" on Pricing would be an over-claim while a firm cannot bring its clients' matters. The other way is a ruling that lets the case target make the client from a front-office person with that email. That would reverse Lead 14 (1), and the brief says no change to the target, so I have not built it.

**Question for the tech lead 2: "undo removes the 10 cases" contradicts AG18-CASE on main.** The target's `workedOnSince` answers `case_kept`, so an undo keeps every imported case and lists it "Kept: is a case: an undo keeps the cases an import opened (left as they are)" (AG-18-39 for cases is "not this row's", the comment in `case-import-target.ts`). No BACKLOG row owns removing imported cases on undo. Recommendation: the check asserts main's rule (each of the 10 listed Kept with its reason, none lost silently; already written that way as BC5), and the Done when's undo clause is reworded to that. Removing cases on undo would be a new row on the case side, not PL-12's.

**Question for the tech lead 3: "unknown program = ERROR" against AG18-CASE's SKIP.** On main, a program name mapped to nothing (unconfirmed, or "Not a case") is **skipped** with the engine's "No program or service: not imported as a case" (BUILD-13, AG18-CLOSEDa). It is never guessed, so P-170 holds, but the outcome is SKIP, not ERROR. A program retired after mapping is an ERROR (`program_unavailable`, `program_gone`). Recommendation: accept SKIP with its reason in words as meeting P-170, and reword the Done when. BC4 already asserts "not CREATE, reason in words".

## Plan
1. Pricing line: `OFFER` in `pricing-claims.ts` (claims check scans it), rendered in `pricing-page.tsx` (done).
2. `firm-ready.ts`: item `import` (key agent/import:run), done = a batch of the firm with `finished_at` set and not FAILED; `firm-ready.tsx` words and link (done).
3. `check_pl12_bring_clients.ts` (written; green once question 1 is answered and its row merged).
4. Reviewer (Opus) and breaker on the head, once unblocked.

Mutation: (1) drop `state: { not: "FAILED" }` from the import read → "BC6 fail / BC7" fails (firm B's FAILED run would tick). (2) drop the `import` item from FIRM_READY_ITEMS → BC6 pass and IR-4 FR1 fail. (3) change the OFFER text → BC8 pass fails. Not yet run as a set: blocked before review.

On the demo: http://localhost:4400/pricing shows the line under the plans. Home › "Get your firm ready" shows "Import your clients" for a firm that has never finished an import.
Docs read: none (no new library API)
Cost: US$0. Live AI off. Context share: about a third of one session.
No Completes line: PL-12 is a production-look row and R1.35 stays Works.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGqHPRt7VvRDdbhoiH
