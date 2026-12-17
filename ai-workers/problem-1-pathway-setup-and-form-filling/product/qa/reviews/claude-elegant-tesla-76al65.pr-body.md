Title: records: ONEPAGER-V5-FULL — Solution 1 one-pager v5.1, the full v4.3 document updated to what Release 1 built

No migration; no shared contract changed (records only: one new reference page and this body).

## Explainer
What changed: a new file, `product/reference/1-requirements-and-workflow/solution-1-one-pager-v5.1-2026-12-17.html`, made from v4.3 (19 Oct; 7 views, 41 activity cards, 14 stage cards). Every v4.3 section, view, step card, rule, example and diagram is kept. Each gains a **Release 1** panel that says what was built, how it differs from v4.3, what is not built, and the capability numbers with their qa status. New at the top: version v5.1, a second "answer, as Release 1 built it" box and a "What changed since v4.3" table (section, v4.3 said, v5.1 says, why). New at the end: "Release 1 adds" and a version history naming v4.3, v5.0 and v5.1.
Why: the founder's ask (17 Dec, 06:1x IST): the partner team builds to the one-pager, so it must describe what our lab built. Then the team builds the same thing and fewer conflicts come up.
What could break: nothing. v4.3 (`solution-1-one-pager-v4.3-LATEST.html`) and v5.0 (`release-1-one-pager-2026-12-16.html`) are unchanged. No code, test or workflow changes.

## What and why
Founder ask ONEPAGER-V5-FULL (no backlog item; records). Truth sources, in order: `qa/CAPABILITIES.md` on main 9787a65dd2 (identical to this branch's copy), the code on main (schema files and modules named on the page), then DECISIONS rows by number (P-102, P-103, P-123, P-238, P-240, P-242, P-271, P-406, P-541, P-955, P-967, P-989, P-1006).

How the page is made: every capability mark (`data-cap`, `data-st`) gets its status from `qa/CAPABILITIES.md`, so the statuses on the page are qa's own. The step verdicts ("Built in Release 1", "Built, ahead of v4.3", "Built differently", "Partial in Release 1", "Not built in Release 1") are my reading of each v4.3 step against those rows and the code. A step with no capability row says so ("no capability row"). The BPMN diagrams are v4.3's design. They are not redrawn; the status marks and the per-view tables show where Release 1 differs.

## Differences, section by section
* **Top.** v5.1, 17 Dec. "The answer, as Release 1 built it" is added beside v4.3's answer: form finder and library, AI drafting with an independent checker, one To review page, expert-signed answer-key tests, a second person releases. Declared answers fill at once (P-242). Rules fill and read back every IRCC PDF. Portal screens are copied, not filled (P-102). New "What changed since v4.3" table (27 rows).
* **Who is who.** The v4.3 roles stand under Release 1 names: the Immigration SME is the immigration expert, and none is booked (P-541). Added: firm owner and admin, accounts, our support and platform staff, each adult on their own link, and the outside services (R1.19–R1.24, R1.56–R1.58, R1.93, R1.87, R1.117, C6.16, R1.101, R1.98, R1.43, R1.54, R1.112).
* **End to end (stages 1–12, 4A, 4B).** Each of the 14 stage cards and its detail card gains a Release 1 line. Built: 1, 2, 4B, 5, 11, 12. Ahead: 3, 4A, 4. Partial: 6 (C6.6), 7 (C7.4), 8 (C8.5), 9 (C8.4), 10 (C9.3, C9.4, no scheduled watch).
* **View 1.** 1.1 changed: AI proposes the forms, the system downloads them from canada.ca and a person approves (P-103, P-123; C11.15, C11.2, C2.1–C2.3). 1.2 **Not built in Release 1**: portal capture is parked (P-102; C2.8, C2.9, C2.11 Not built, C2.10 Partial). 1.3 runs step by step with live progress and Stop (C2.12, C4.11, C11.8). 2.1 built, including barcode (XFA) forms (C7.1, C7.2). 2.2 **Partial**: no passage register (C2.6).
* **View 2.** 3.1, 3.2, 3.3, 3.5, 3.7, 3.8 built. 3.2's map entry now holds the person and the row (`prisma/schema/forms.prisma` FormFieldMap), which closes v4.3's gap. 3.4 **differs**: three sources (Document, Client, Case officer) instead of four (C4.10). 3.6 **differs**: a staff-only case check and front-office assessments instead of a prospect result (C6.9, R1.106, R1.107). 3.7: the PQR is configured here, and its runtime is the partner team's (P-271; C6.7 Not built).
* **View 3.** 4.1, 4.2, 5.1, 5.2, 5.3 built. 4.3 is **ahead**: the answer-key test is a release gate (P-240; C5.5, C5.7). 4.4 **Partial**: sources and editions are held, but not a failing item's dependents (no capability row). 5.1 changed: the reviewer may edit a proposal (C3.2, C11.13).
* **View 4.** 6.1 **Partial**: the front office is built, and the prospect PQR is the partner team's (C6.7, C6.8 Not built). 6.2 built. 6.3 **ahead**: identity, conflict, retainer, e-signature, sign and pay (R1.110, R1.108, R1.53, R1.54, R1.61). 7.1–7.3 built. 8.1 **Partial**: changed by P-242 (Declared fills), and C6.6 is Partial.
* **View 5.** 8.2, 8.3, 9.2, 9.3 built. In-browser editing of a filled form is decided for Release 1 (P-955) but **not built** (no capability row; backlog AG7109-0 is a feasibility spike; only a read-only View form, `api/src/form-view.ts`). 8.4 **differs** by P-238: a CRITICAL warning with a reason, and only Validate blocks (C7.6). 8.5 **differs**: the by-hand list sits on each form (C7.8, C7.6). 9.1 **Partial**: PDFs are filled and read back, and the portal fill is not built (C7.4).
* **View 6.** 9.4 **Partial**: signing is by e-signature link, and the representative's stored signature is the partner team's (C8.5). 9.5 built. 9.6 **Partial**: withdrawal is the partner team's (C8.4).
* **View 7.** 10.1 **Partial**: no scheduled watch, and the portal re-checks are parked (C9.3, C9.4 Not built). 10.2 and 10.3 built. 10.4 **Partial**: support button and "where used", with no hold (no capability row).
* **Controls.** v4.3's checks stand, and P-238 changes the hard-stop rule. Added: the source-register and answer-key gates, plus platform controls (C5.4, C5.5, R1.3–R1.8, R1.97).
* **Shared records.** Same six. Changed: a returning client's facts are copies, re-confirmed on the next case (P-65, C6.19), not one live record.
* **Individual · Family · Corporate.** All three are built (C6.12, C6.14, C6.16, C11.5, R1.98, C1.3).
* **Evidence.** v4.3's "nothing measured" text is kept. Added: Release 1 110/110 Works; Solution 1 rows 99 Works, 3 Partial, 10 Not built; golden journeys 13/15 (`qa/golden-journeys-2026-12-15.md`; v5.0 still says 6/15). Also added: how Release 1 answers each of v4.3's 10 team-code gaps, and what became of its 7 proposed requirement changes.
* **New: Release 1 adds.** Ten areas around the process, each with its R1 rows.
* **New: Version history.** v4.3, v5.0 and v5.1.

## Should v5.1 replace v5.0 as the page shared with the team?
**Recommendation: yes, share v5.1 with the partner team as the document they build to, and keep v5.0 as the one-screen summary for the founder and investors.** Reasons:
1. v5.0 has no step cards, rules, exceptions or examples, so the team cannot build to it.
2. v5.1 carries every v4.3 rule plus Release 1's changes, each with a capability number.
3. v5.0 has two stale or wrong lines: the golden-journey count (6/15 against 13/15 now), and "Editing a filled form in the browser was added to Release 1 (P-955)", which is decided but not built.
Whether to share it is the founder's call. Nothing here shares or publishes anything.

## Plan
1. Copy v4.3 and add the Release 1 panels from qa's statuses and the code. Done.
2. Status check, names check, check-docs, then 360 px and 1280 px in a headless browser. Done.
3. Independent read of a sample of claims by a fresh agent; fix what it finds. Done (round 1 below).

Duplicate check: searched open PRs touching the one-pagers (none), BACKLOG for ONEPAGER (none), and `reference/1-requirements-and-workflow/` (v5.0 #7451 is a short comparison, not this full update); none.

## Done when; stop after 3 tries
Done when:
* the page opens at 360 px and 1280 px with every section visible;
* a grep for personal names returns 0;
* every status on the page matches `qa/CAPABILITIES.md` at main 9787a65dd2;
* `bash product/tools/check-docs.sh` exits 0.

Stop after 3 tries on any step, then "Question for the tech lead" on this PR.

Mutation: none (records only; no code or test changed).

## Checks
* **Statuses:** 733 capability marks checked (187 distinct C and R1 rows), each mark's stored status and its visible word, against `qa/CAPABILITIES.md` at 9787a65dd2: **0 mismatches**.
* **Names:** `names-check.sh` on the page: no personal name. The push guard's NAMES_RE pattern finds 0 hits.
* **Browser:** headless Chromium at 360 px and 1280 px. All 16 sections are visible: What changed, Who is who in Release 1, Overview, Views 1–7, Controls, Records, Case types, Evidence, Release 1 adds, Versions. There is no sideways scroll and 0 page errors. All 14 stage cards show their Release 1 line. Step card 9.1 opens with its Release 1 panel.
* **Docs:** `bash product/tools/check-docs.sh`: docs OK, exit 0.
* v4.3 and v5.0 files unchanged (`git diff origin/main --stat` lists only the new page and this body).

On the demo: nothing (records). Open the page from the repository in a browser. Each step card's eye button shows its Release 1 panel.
Cost: US$0. Live AI off.
Docs read: none (no new library API)

## Review
Round 1 (fresh agent, 28edad4498; 31 claims checked against CAPABILITIES.md, the code and DECISIONS): **Changes**, 1 Important, 2 Nits.
* Important: card 8.2 and the table said in-browser editing (P-955) is in Release 1; it is decided, not built. Fixed in the next commit: marked "Not built in Release 1" with backlog AG7109-0, the table row says "not built: decided by P-955".
* Nit: card 8.4, "a wrong mapping is reported through the support button": now "a firm can report a suspected wrong mapping through the support button (R1.93)". Fixed.
* Nit: card 1.2, the 24 Oct test date was confirmed only for C2.5. Fixed: the date is named for C2.5 alone.
* Confirmed true: FormFieldMap person and row, ConfigRelease snapshot and hash, `form-by-hand-lines.ts`, B170c, the four "no capability row" claims, 13/15 golden journeys, every Not built row being parked portal work or the partner team's; no personal name.

## Questions
None for the tech lead. One for the founder (above): share v5.1 with the partner team in place of v5.0 (recommended).

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrvsDDoFYtFBP7oc8a
