Title: screens: PL-12 — Bring your clients: the Pricing line and "Import your clients" on Get your firm ready (R1.35)

**Waits on AG18-PEOPLE point (2) (tech lead, 14 Dec): do not merge before it.** Parts 1 and 2 are built. The case half of the check cannot pass on main: the people the import makes are not case clients, so AG18-CASE's target finds no client for the 10 matters. Lead 14 (1) stands (a case import never creates a client), and AG18-PEOPLE (2) makes a client row a case client. Once AG18-PEOPLE (2) merges: merge main, run the check, review, finish. The Pricing line stays off main until then, because it would over-claim. The PR stays a draft.

## Explainer
What changed: (1) Pricing shows one line under the plans: "Bring your clients: CSV import of clients and open matters." It comes from Pricing's one claims file and cites R1.35. No setup time is stated: it stays Sample until the founder states one. (2) Home's "Get your firm ready" has a seventh item, "Import your clients", linking to My account › Import. It ticks itself once one import run of the firm has finished (COMPLETED or PARTIAL). A FAILED run imported nothing, so it does not count. A later undo does not untick it. Only people holding agent/import:run see it (Owner and Admin).
Why: PL-12 (CR-356; P-944), narrowed by Lead 6 on 13 Dec: AG18-CASE (#6661) is the only case import target. No new target, no migration.
What could break: the checklist now has 7 items, not 6. `check_ir4_firm_ready_browser.ts` is updated to 7 (and 6 for a one-seat plan). The claims check also scans the new line, and R1.35 is pinned as Works (qa, 11 Dec).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("Bring your clients", "Import your clients", "open matters", MIGRATE-OFFER), open PRs, main's code (`git grep -iE "bring your clients|import your clients|open matters"` on origin/main f383b08e: none), qa/BUGS.md: none. I read PR 6661's merged diff (AG18-CASE): it adds the case target, its registration, the engine's resolve and lines, and one migration. None of parts 1 to 3 is on main.
Waits on: #6661 merged (yes, 851e8cbc in origin/main); AG18-PEOPLE point (2) merged (not yet).

Done when: one check, `tests/check_pl12_bring_clients.ts` on a new firm, through the engine's routes on an isolated copy. The dry runs list 60 CREATE rows (50 people and 10 open matters); the runs make 50 people and 10 cases on the right programs; a re-run adds nothing; undo keeps the 10 cases, each listed "Kept: is a case", and removes the people no case uses; a row with an unknown program is SKIP with "No program or service: not imported as a case" (nothing guessed, P-170; a program retired after mapping stays an ERROR); the checklist ticks "Import your clients"; Pricing shows the line (browser, axe clean); walls hold (firm B sees none of it).
Stop after 3 tries on the same red check, then ask the tech lead.

## Checks and results (isolated copy screens_pl12 :4741, PLATFORM_IDENTITY=local, live AI off, US$0)
`tsx tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12`: **18/23, exit 1.** Every fail is the case half:
* PASS: 50 people. The dry run lists 50 CREATE and writes no one; the run makes 50 (COMPLETED); the same file again creates no one.
* PASS: the checklist. "Import your clients" is not done before the first run and done after it. Firm B's own FAILED run does not tick firm B's item.
* PASS: walls. Firm B lists none of firm A's imports, gets 404 on A's batch and holds none of A's people or cases. A's client email in B's file is a row error.
* PASS: Pricing at 1440 px. The line shows word for word, once, outside the plan cards, with no setup time. axe finds 0 serious or critical. No page error.
* **FAIL: BC1/BC2/BC3/BC5 cases.** All 11 case rows are ERROR: `Client's email: no client of your firm has this email (a case import never creates a client)`. The run ends FAILED and makes 0 cases, so the undo answers 409.
* **FAIL: BC4.** The "Golden passport" row is an ERROR for the same client reason, so its program rule is never reached.

## Questions (answered by the tech lead, Lead 2, 14 Dec)
1. **Imported people are not case clients, so the 10 matters cannot import on a new firm.** Answer: agreed. PL-12 waits on AG18-PEOPLE point (2) (a client row makes a case client), and Lead 14 (1) stands. Parts 1 and 2 stay on this branch, unmerged, with no Pricing line on main before then.
2. **"Undo removes the 10 cases" against AG18-CASE.** Answer: AG18-CASE is right. The undo keeps the cases and lists them "Kept: is a case", and it removes the people no case uses. The brief's clause is withdrawn. The check now asserts exactly this (BC5, cases and people).
3. **Unknown program: SKIP or ERROR.** Answer: SKIP with the engine's reason is right, and P-170 holds because nothing is guessed. A program retired after mapping stays an ERROR. The check now expects SKIP with `NO_PROGRAM_LINE` (BC4).

## Plan
1. Pricing line: `OFFER` in `pricing-claims.ts` (claims check scans it), rendered in `pricing-page.tsx` (done).
2. `firm-ready.ts`: item `import` (key agent/import:run), done = a batch of the firm with `finished_at` set and not FAILED; `firm-ready.tsx` words and link (done).
3. `check_pl12_bring_clients.ts`: written and updated to answers 2 and 3. Last run (before those updates): 18/23, every fail in the case half (question 1). The re-run waits on AG18-PEOPLE (2).
4. Reviewer (Opus) and breaker on the head, once unblocked.

Mutation: (1) drop `state: { not: "FAILED" }` from the import read → "BC6 fail / BC7" fails (firm B's FAILED run would tick). (2) drop the `import` item from FIRM_READY_ITEMS → BC6 pass and IR-4 FR1 fail. (3) change the OFFER text → BC8 pass fails. Not yet run as a set: blocked before review.

On the demo: http://localhost:4400/pricing shows the line under the plans. Home › "Get your firm ready" shows "Import your clients" for a firm that has never finished an import.
Docs read: none (no new library API)
Cost: US$0. Live AI off. Context share: about a third of one session.
No Completes line: PL-12 is a production-look row and R1.35 stays Works.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGqHPRt7VvRDdbhoiH
