Title: screens: PL-12 — Bring your clients: the Pricing line and "Import your clients" on Get your firm ready (R1.35)

**Unblocked:** AG18-PEOPLE (2) (#7107) merged at 01:45 IST, 15 Dec, and main is merged in once. The check is **24/24** on a fresh isolated copy. Waiting on: the reviewer's and breaker's verdicts on the head, then the tech lead's read; the desk marks the draft Ready after the tech lead approves in a posted comment.

## Explainer
What changed: (1) Pricing shows one line under the plans: "Bring your clients: CSV import of clients and open matters." It comes from Pricing's one claims file and cites R1.35. No setup time is stated: it stays Sample until the founder states one. (2) Home's "Get your firm ready" has a seventh item, "Import your clients", linking to My account › Import. It ticks itself once one import run of the firm has finished (COMPLETED or PARTIAL). A FAILED run imported nothing, so it does not count. A later undo does not untick it. Only people holding agent/import:run see it (Owner and Admin).
Why: PL-12 (CR-356; P-944), narrowed by Lead 6 on 13 Dec: AG18-CASE (#6661) is the only case import target. No new target, no migration.
What could break: the checklist now has 7 items, not 6. `check_ir4_firm_ready_browser.ts` is updated to 7 (and 6 for a one-seat plan). The claims check also scans the new line, and R1.35 is pinned as Works (qa, 11 Dec).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("Bring your clients", "Import your clients", "open matters", MIGRATE-OFFER), open PRs, main's code (`git grep -iE "bring your clients|import your clients|open matters"` on origin/main f383b08e: none), qa/BUGS.md: none. I read PR 6661's merged diff (AG18-CASE): it adds the case target, its registration, the engine's resolve and lines, and one migration. None of parts 1 to 3 is on main.
Waits on: #6661 merged (yes, 851e8cbc in origin/main); AG18-PEOPLE point (2) merged (#7107, 29d5da58, in this branch by the merge of origin/main).

Done when: one check, `tests/check_pl12_bring_clients.ts` on a new firm, through the engine's routes on an isolated copy. The dry runs list 60 CREATE rows (50 people and 10 open matters); the runs make 50 people and 10 cases on the right programs; a re-run adds nothing; undo keeps the 10 cases, each listed "Kept: is a case", and removes the people no case uses; a row with an unknown program is SKIP with "No program or service: not imported as a case" (nothing guessed, P-170; a program retired after mapping stays an ERROR); the checklist ticks "Import your clients"; Pricing shows the line (browser, axe clean); walls hold (firm B sees none of it).
Stop after 3 tries on the same red check, then ask the tech lead.

## Checks and results (isolated copy screens_pl12 :4741 from this branch, PLATFORM_IDENTITY=local, live AI off, US$0)
`tsx tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12`: **24/24, exit 0.**
* BC1: dry runs list 50 CREATE people and 10 CREATE cases (60), nothing written.
* BC2: 50 people, each a case client ("Client: yes", AG18-PEOPLE (2)), and 10 cases, 6 on Visitor visa (vv.single) and 4 on Study permit (sp.outside), each the program its row named, origin IMPORT, Not started.
* BC3: the case batch refuses a second run (409) and still holds 10 cases; the people file again creates no one.
* BC4: "Golden passport" (mapped to nothing) is SKIP with "No program or service: not imported as a case", and no case.
* BC5: the case undo keeps the 10 cases, each Kept with "is a case". The people undo then removes the 40 people no case uses and keeps the 10 a case uses.
* BC6: "Import your clients" is not done before the first run and done after; an undo does not untick it; a FAILED run does not tick it.
* BC7: firm B lists none of A's imports, gets 404 on A's batch, holds none of A's people or cases, and its item stays not done.
* BC8: Pricing at 1440 px shows the line word for word, once, outside the plan cards, no setup time; axe 0 serious or critical; no page error.

Tries on the red BC2 after the merge (3, the limit): (1) "no default representative of record": a new firm opens cases only with a licensed representative who runs the firm, so the Owner now saves their own licence through `PUT /platform/staff/:id/credential` (Sample values as the seed's). (2) "your plan's limit of active cases is reached": the check's firm had no plan, so it now starts on a TRIAL of the Sample "team" plan, as sign-up leaves a firm. (3) green. Neither cause is in PL-12's code: both are the test firm's set-up, done the way a real firm does it.
Also: `check_pl3_pricing_claims.ts` 9/9 and `check_ir4_firm_ready_browser.ts` 25/25 (before the merge of main).

## Questions (answered by the tech lead, Lead 2, 14 Dec)
1. **Imported people are not case clients, so the 10 matters cannot import on a new firm.** Answer: agreed. PL-12 waits on AG18-PEOPLE point (2) (a client row makes a case client), and Lead 14 (1) stands. Parts 1 and 2 stay on this branch, unmerged, with no Pricing line on main before then.
2. **"Undo removes the 10 cases" against AG18-CASE.** Answer: AG18-CASE is right. The undo keeps the cases and lists them "Kept: is a case", and it removes the people no case uses. The brief's clause is withdrawn. The check now asserts exactly this (BC5, cases and people).
3. **Unknown program: SKIP or ERROR.** Answer: SKIP with the engine's reason is right, and P-170 holds because nothing is guessed. A program retired after mapping stays an ERROR. The check now expects SKIP with `NO_PROGRAM_LINE` (BC4).

## Review round 1 (head 4268ab8559c6dc2c60eaf8b89c56b69ab75a0b6a)
Reviewer (Opus, `screens/PL-12/review.md`): **Approve**, 0 Important, 2 Nit, 1 Pre-existing, journey 9/10. Breaker (Opus, `screens/PL-12/break-report.md`): **Approve**, no Blocker or Major, 3 Minor. Listed here, not changed (a code change would need another round; none breaks the brief):
* Nit: `check_pl3_pricing_claims.ts:10` still says the pins were copied on 7 Dec; R1.35 was added from qa's 11 Dec verdict.
* Nit / Pre-existing: the item says "clients and open matters", but the Import page's subtitle (`import/contract.ts:48`, from before AG18-CASE) says "Bring people in from a spreadsheet (CSV)". The page does offer "Open cases". This is a wording follow-up for the import screen's owner.
* Minor: a run where every row is SKIP ends COMPLETED with 0 created, and it ticks the item. That follows "done when one import run has finished"; only FAILED (nothing imported, every row an error) is left out. The comment's "nothing was imported" wording is looser than the code.
* Minor: every existing firm without an import now sees the checklist again (for example, 2 of 7). A firm with nothing to import cannot dismiss the item. IR-4's list has no dismiss, which is a product question for the tech lead.
* Minor (both agents): see question 4.

**Question for the tech lead 4:** the Pricing line cites R1.35. qa's Works verdict (11 Dec) covered contacts only; the open-cases import (#6661, 14 Dec) and client rows (#7107) merged after it. This PR's check proves "open matters" through the API, but qa has not walked it by screens. Recommendation: qa re-walks R1.35 with "Open cases" before or right after this merges, and the line stays as the backlog row words it.

## Plan
1. Pricing line: `OFFER` in `pricing-claims.ts` (claims check scans it), rendered in `pricing-page.tsx` (done).
2. `firm-ready.ts`: item `import` (key agent/import:run), done = a batch of the firm with `finished_at` set and not FAILED; `firm-ready.tsx` words and link (done).
3. `check_pl12_bring_clients.ts`: 24/24 after the merge of main (done).
4. Reviewer (Opus) and breaker on the head (done: both Approve 4268ab85).

Mutation: (1) drop `state: { not: "FAILED" }` from the import read → "BC6 fail / BC7" fails (firm B's FAILED run would tick). (2) drop the `import` item from FIRM_READY_ITEMS → BC6 pass and IR-4 FR1 fail. (3) change the OFFER text → BC8 pass fails. Not yet run as a set: blocked before review.

On the demo: http://localhost:4400/pricing shows the line under the plans. Home › "Get your firm ready" shows "Import your clients" for a firm that has never finished an import.
Docs read: none (no new library API)
Cost: US$0. Live AI off. Context share: about a third of one session.
No Completes line: PL-12 is a production-look row and R1.35 stays Works.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGqHPRt7VvRDdbhoiH
