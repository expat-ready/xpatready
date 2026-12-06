screens: R1.120 PF-120 part 3 concept — the console Templates page (design only, Track T)

**Design only (P-931, Track T): no app code, not for the merge queue.** Item R1.120 (our global templates and system emails), row PF-120 part 3 (the console Templates page). Started from brief (c) in `design/ready-ahead-briefs-2026-12-06.md` (Lead 38's ready-ahead brief). App code waits for #5379 (PF-117 part 3, the re-cut of #5281) and #5419 (it changes `platform-templates/service.ts`); #5279 is merged.

**What is in this branch** (all under `product/screens/pf-120-templates/`)
* `concept.md`: skill screen-concept steps 1–8 — job and journey, ten layers against main, business rules BR-1..BR-9 each mapped to part 1's code, layout (Library list → Workspace → three one-step dialogs), copy, contract, tests, three questions.
* `design/layout.html`: the self-contained board (list, workspace with a refusal, Publish / Roll back / Send me a test dialogs, every state). Sample data only.
* `challenge.md`: a fresh challenger's attack from nine sides (a separate context that did not draft the concept), verdict **Build after these changes** (0 Blockers, 3 Majors, 10 Minors). All 13 were applied to the concept, the board and the briefs (concept §8): M1 every test in ExpatReady's own layout, M2 "Save and publish" (the server publishes the saved draft only), M3 "Compare and move" before an out-of-date draft moves. The Lead response is left for the Lead.
* `build-brief.md`: two ready briefs, 3a (runtime: the test-send route) and 3b (screens: the page), each with Item, Starts when, Touches, quoted decisions, a Duplicate check on origin/main 2a48711c3, Done when naming the tests, "stop after 3 tries", Do it yourself and RULES.

**Plan for the build (after the Lead's answers):** 3a `POST /api/system/templates/:key/test-send` (own address only, Sample values, PF-19p's platform-account send, one staff-trail line) → 3b the page at `/system/templates` and `/system/templates/:key` → PF-120-f2 (catalogue seed) so the demo shows real entries.

Duplicate check: read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "PF-120", "test-send", "templates-page", "Templates page"), origin/main code (`templates-page.tsx` is the 4-line placeholder; no `template-page.tsx`, no `check_pf120_templates_browser.ts`, no test-send route) and qa/BUGS.md; no concept for PF-120 part 3 exists (no "PF-120 concept lane" file on any branch, PR or commit). Overlaps for the later build only: #5379 (`routes.tsx`, `check_console_routes_browser.ts`) and #5419 (`platform-templates/service.ts`), named in the briefs' Starts when.

Done when: the concept is approved by the Lead after this independent challenge (P-223 (4)) — `bash product/tools/brief-check.sh --brief` exits 0 on briefs 3a and 3b (it does: exit 0, exit 0) and the Lead writes the "Lead response" in `challenge.md`. Stop after 3 tries on the same check and ask the Lead.

Mutation: N/A (no code).
Explainer: N/A (records only; the concept is the explainer).
Docs read: none (no new library API).

**Checks**
* `brief-check.sh --brief`: 3a exit 0, 3b exit 0.
* `focus-check.py`: exit 1 on both ("OFF THE FOCUS LIST: this brief is for PF-120"). Not edited: the list is the Lead's.

**Hand-over (15:50 IST, 6 Dec):** design done and pushed on `claude/screens-pf120-concept`. Next: the Lead answers questions 1–4 and writes the Lead response in `challenge.md`; then 3a starts after #5379 and #5419 merge, and 3b after 3a. No PR opened (P-931: no PR into the queue).

**Questions for the tech lead** (recommendation first; also posted as PR comments if a PR is opened)
1. Split 3a (runtime test-send route) then 3b (screens)? Recommend yes: keeps the screens lane out of `api/`; 3a waits for #5419.
2. "Real layout" for a test: recommend ExpatReady's own email layout for every test (the challenge's M1: a firm-branded test would need a firm's outbox, so it would be a real send); a WhatsApp template's test goes by email with its text labelled.
3. Demo data: recommend the browser test seeds catalogue entries through the API, and PF-120-f2 (catalogue seed) moves to straight after 3b.
4. Focus list: add PF-120 under R1.120 in `focus-list.md` (today `S1` only), so `focus-check.py` passes the two briefs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRz61QneDUrmtrWmuE
