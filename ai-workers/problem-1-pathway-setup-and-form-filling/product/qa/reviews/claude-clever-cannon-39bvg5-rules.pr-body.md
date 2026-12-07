Title: docs: lab rows D4 and E3 — RULES.md and WAY-OF-WORKING.md toward one page (rows moved word for word), rules rewritten to the 3 Dec gate

**What.** Records and rules only, no paths changed, no records or `history/` edited. Track C (founder "Go on C2, C3 and D6", 7 Dec 11:5x IST, via Founder desk 3 for Lead 47); second track, P-936.

**D4, RULES.md:** 196 lines / 25 KB → 75 lines / 10 KB. 126 whole rows moved word for word (P-188) to the end of their section's detail file, under "Register rows moved from RULES.md (D4, 7 Dec 2026)": goal-and-order 50, works 8, builders-and-qa 12, tech-lead 43, tokens-money-account 13. Each section gets one index row (IDX-41 to IDX-45) naming every moved ID in parentheses, so each ID is findable from RULES.md by a search. Kept as rows: the IDs the 16 Nov rule map needs as rows (IDX-1, -2, -4, -5, F-12Nov, QA-221, F-6Nov, F-7Nov), the index rows that carry kept P-IDs (IDX-7, -11, -12, -13, -40), the three rows `.claude/rules/conventions/` quotes (P-319, P-438b, P-600), six core rows (P-557, P-504, P-314, P-175, P-170, P-278), and the 15 E3 rows below.

**D4, WAY-OF-WORKING.md:** 124 lines / 31 KB → 91 lines / 14 KB. Seven whole sections (Where checks run; Milestone gate; Spend tokens like money; How the tech lead handles a founder ask; Night playbook; Daily measures; Tech lead housekeeping) and the Library masters paragraph moved word for word to the new `rules/way-of-working-detail.md`; each heading stays with a one-line pointer, so skill references such as "WAY-OF-WORKING › Night playbook" still land. Script check: every non-empty line of the old page is word for word in the new page or the detail file (0 missing).

**E3 (rules to the new gate, checklist row E3):**
* RULES.md: the 10 rows whose enforcer files went with the switch (#4684; 10 of check-docs' KNOWN_STALE list: IDX-17, LR-138, P-385, P-440, P-591, P-610, P-611a, P-637, P-685, P-734) and 5 rows naming the queue gate or labels (G-848, P-337, P-731, P-822, P-823): Enforced-by cells say what is gone and what enforces now (`.mergify.yml` check-success, or prose); rule text rewritten where it said "label" (P-337, P-385, P-637, P-685, P-822, P-823). P-385 and P-337 say the Approve is checked by ready-opener for drafts only (Mergify checks no Approve); P-823 says money and migration paths need the Lead's read before ready-opener makes the draft ready, public routes are read after. As-of carries "E3 7 Dec". All 15 rows as they stood are word for word in `rules/tech-lead.md` › "E3 rows as they stood on RULES.md before 7 Dec 2026" (the OS-3 note included). Edited rows keep their ID (records-keep-facts: edits, not removals).
* WAY-OF-WORKING.md: step 5 (Merge) rewritten to the gate as it is: the Approve line; the qa PR opener App opens a draft (app code, tools) or a ready PR (records, qa paths; P-915) from the `claude/**` branch's `qa/reviews/<branch, "/" as "-">.pr-body.md`; the ready opener (P-917) marks a draft ready on the Approve, never for gate files, and after the Lead's read for read-first paths; Mergify then queues on `ci`, `pr-rules`, `pr-suites`, `Claude Approvals`; gate files merged by the founder. The qa-per-batch and no-idle lines lose their label steps (the WIP sentence no longer has the builder mark a draft ready). The three old lines are word for word in the detail file under "Label era".

**Not done here, for the Lead (never deviate silently):**
* Skills are gate files: the E3 rewrite of skills (next, qa, lead mention labels) belongs with the founder-merged PR, not this one.
* P-600 still says "before the label": it is quoted word for word by `.claude/rules/conventions/` (path-rules.py), so it changes together with that gate file.
* `tools/check-docs.sh` KNOWN_STALE still lists those 10 IDs (13 in all, with P-690, IDX-23, P-686); harmless now (their cells are fixed); removing them is a tooling change.
* Enforcer rows (P-882, P-883): the Enforcer skill still exists and D1 is open, so they are moved, not rewritten.
* The brief names Lead 47; `CURRENT-LEAD.md` on main still names Lead 45.

**Checks (local):** `check-docs.sh` "docs OK" (register, rule map, IDX integrity, links); `records-keep-facts.py --base origin/main --head HEAD` exit 0; `check-records-keep-facts.sh` 12/12; `check-glossary.py --product <product folder> --root .` exit 0. Reviewer round 1 (Block: P-823, P-385/P-337 and step 5 misstated the draft and ready-opener step) answered in the second commit; round 2 Approve with minors (P-734's enforcer is still live: focus-check.py via lane-preflight.sh; step 5 wording; body sizes) answered in the third. US$0.

Done when: check-docs passes; records-keep-facts passes in pr-rules; every moved ID is named by an index row on RULES.md; reviewer Approve.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow73wwHD5BzYfpT1Bc
