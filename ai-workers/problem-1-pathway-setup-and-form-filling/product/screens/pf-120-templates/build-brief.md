# PF-120 part 3 — ready briefs for the build (3a runtime, 3b screens) · DRAFT for Lead 39

From `concept.md` (this folder) and brief (c) of `design/ready-ahead-briefs-2026-12-06.md`. Each brief sits between its own markers so it can be copied whole and checked with `brief-check.sh --brief` and `focus-check.py`. Both wait for the Lead's answers to the concept's questions 1–3 and for `challenge.md`'s Lead response. If the Lead declines the split (question 1), brief 3b takes 3a's touch list and Done-when lines as its first commit.

<!-- brief:3a -->
```text
Brief 3a · R1.120 PF-120 part 3a: "Send me a test" for our templates, the server route · DRAFT for Lead 39
/next runtime PF-120
Item: R1.120
Model: Opus 5.5, effort: medium
Starts when: #5379 (PF-117 part 3, the re-cut of #5281) merges, and #5419 (QA-882..884, which changes platform-templates/service.ts) merges or gives the baton. App code waits for both (P-931).
Row (BACKLOG.md PF-120, part 3, quoted): "'Send me a test', which sends the template with sample data and the real layout only to the signed-in person's own inbox, audited, never a real send (SA-5-78)."
Concept: screens/pf-120-templates/concept.md §3 BR-8, §6 "3a"; challenge.md (Lead response) for any change.
Touches: api/src/platform/messages/platform-templates/routes.ts (one route), service.ts (testSend), api/src/platform/MODULE.rows/PF-120.md is frozen: add api/src/platform/MODULE.rows/PF-120.rows/PF-120-3a.md instead if the card rule asks (module-cards.py); tests/check_pf120_templates.ts (cases added). Nothing in web/.
What: POST /api/system/templates/:key/test-send {channel, language} (strict body: any "to" or address field is refused 422); @SystemKeys(system/template:test-send), @SystemChange, @NoFirmData; the signed-in staff member's own email from their staff record; the saved draft if one exists, else the published version, else 409 NOTHING_TO_SEND; fields filled with "Sample <field>" values; "[Test]" before the subject; the draft first passes the publish's refusals (catalogue.ts refusals()), else the same 422 fields map; "[Test] " plus the subject cut to 200; ExpatReady's own email layout for every test (PF-19p's platform-account send: no firm, audience PLATFORM_ACCOUNT, email, transactional; concept §8 M1); its own bypass use, the outbox row and the ALLOWED line in one transaction, dispatched after commit (PF-117's invite pattern in system-identity/staff.ts); an idempotency key per request; one staff-trail line ALLOWED or REFUSED, never the wording or the address. Answer 200 {sentTo, sent: "draft"|<version>, subject, state: "QUEUED"}.
Decisions (quoted): P-916 "'Send me a test' to the sender only"; P-896 (4) "R1.120 Q2 key grants: SA-07 v2.17 Appendix A (templates: Owner and Content publisher …)"; SA-5-78 "sends the template with sample data and the real layout only to the signed-in person's own inbox; audited; never a real send".
Duplicate check: read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "PF-120", "test-send", "templates"), origin/main api/src (grep test-send: only the seeded key and the firm's retainer preview sendTest, FO-5p, a different door) and qa/BUGS.md (open PRs touching these files: only #5379 routes.tsx and check_console_routes_browser.ts, #5419 platform-templates/service.ts, both named in Starts when); none. Check again before the first push.
Done when:
* tests/check_pf120_templates.ts passes with a pass and a fail each: a test send reaches only the signed-in person's own demo inbox ("[Test]" subject, once dispatched) and writes one ALLOWED line; a draft with an unknown field is refused 422 with the publish's words and nothing is sent; a body naming another address is refused 422 and nothing is sent; a holder without system/template:test-send gets 403 and one REFUSED line; no msg_outbox row with a firm is written; a template with no draft and nothing published answers 409 NOTHING_TO_SEND.
* bash P/tools/run-suites.sh --changed origin/main..HEAD exits 0; reviewer and breaker (a send path) approve the head; labelled.
* Stop after 3 tries on the same test and ask as a "Question for the tech lead" PR comment.
Do it yourself: git, the GitHub REST API (curl + gh auth token), P/tools/ scripts (task-spec.py, run-suites.sh, pr-body-check.py, brief-check.sh).
RULES: Live AI off. No key, token or secret in a PR, log, fixture or chat. P-277 (label only after "Reviewer: Approve <full head sha>"), P-270 (merge main only on a conflict), P-526b (touch only what the row names; no overlap with an open PR), P-604 (requirements only from task-spec.py), P-504 (public repository), P-371 (never cancel a CI run), P-446f (split before ~400k context). Questions as "Question for the tech lead" PR comments to the current Lead (tools/current-lead.sh).
```
<!-- /brief:3a -->

<!-- brief:3b -->
```text
Brief 3b · R1.120 PF-120 part 3b: the console Templates page (catalogue, editor, publish with refusals, versions, Roll back, Send me a test) · DRAFT for Lead 39
/next screens PF-120
Item: R1.120
Model: Opus 5.5, effort: medium
Starts when: 3a merged (or, if the Lead declines the split, #5379 and #5419 merged and this PR carries 3a's route as its first commit).
Row (BACKLOG.md PF-120, part 3, quoted): "a Templates page with the catalogue (filter by kind, module and channel), the editor (draft, change note, Publish with its refusals in words), versions with Roll back, and 'Send me a test', which sends the template with sample data and the real layout only to the signed-in person's own inbox, audited, never a real send (SA-5-78)."
Concept: screens/pf-120-templates/concept.md (approved with challenge.md's Lead response) and design/layout.html; build to them, disagreements in challenge.md "Build discoveries".
Touches: web/src/modules/system/templates-page.tsx (replaces the placeholder), new web/src/modules/system/template-page.tsx (the workspace), new web/src/modules/system/templates-contract.ts, web/src/modules/system/routes.tsx (one line: /system/templates/:key), tests/check_console_routes_browser.ts (Templates counted as built), new tests/check_pf120_templates_browser.ts, new card fragment web/src/MODULE.rows/PF-120-3.md. Not frame.tsx (the nav entry exists, gated by system/template:list). Nothing in api/.
Decisions (quoted): P-916 "R1.120 staff draft and publish a template with refusals and versions, 'Send me a test' to the sender only (clause 2, the 7-day notice, to later)"; P-896 (4) "templates: Owner and Content publisher; platform email publish and rollback: Owner only"; P-842 R1.120 in Release 1; P-931 design first on Track T.
Not built here: creating catalogue entries on screen, the 7-day notice (R1.120-later), the firm's side (part 4), AI edit, urgent correction, Retire.
Duplicate check: read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "PF-120", "templates-page", "Templates page"), origin/main web/src (templates-page.tsx is the 4-line placeholder; no template-page.tsx; no check_pf120_templates_browser.ts) and qa/BUGS.md (open PRs touching these files: only #5379 routes.tsx and check_console_routes_browser.ts, #5419 platform-templates/service.ts, both named in Starts when); none. Check again before the first push.
Done when:
* tests/check_pf120_templates_browser.ts passes, each with a pass and a fail: B1 a Content publisher drafts, Publish shows the refusal on the field in words, fixes it and publishes with a change note (an empty note is refused on its field); B1b Publish with unsaved changes reads "Save and publish" and publishes the text on screen; B2 "Send me a test" reaches only the signed-in person's own demo inbox (the test waits for the sent row) and writes one audit line (an unsaved change asks to save first); B3 the catalogue filters by kind, module and channel (a filter with no match shows its empty words); B4 Roll back asks for a reason and publishes a new version (an empty reason is refused); B5 an ExpatReady email shows no Publish or Roll back to a Content publisher and a forced POST is 403, while the Platform Owner publishes; B6 a version published from a second tab shows "Changed since you opened it" and Load the latest; B6b an out-of-date draft shows the published wording beside it before "Move my draft onto version N" (never moved in one click); keyboard only; axe-core clean at 1024 and 1440.
* tests/check_console_routes_browser.ts counts Templates as built; run-suites.sh --changed exits 0; walk at 1440 px with exit codes in the PR; reviewer and breaker approve the head; labelled.
* The PR adds the item's new built note under qa/built/ (named for R1.120) and asks the Lead in its body whether to add "Completes: R1.120" under P-916's narrowed text.
* Stop after 3 tries on the same test and ask as a "Question for the tech lead" PR comment.
Do it yourself: git, the GitHub REST API (curl + gh auth token), P/tools/ scripts (task-spec.py, run-suites.sh, pr-body-check.py), the isolated copy (prototype/studio/tools/isolated.sh), never :4400.
RULES: Live AI off. No key, token or secret in a PR, log, fixture or chat. P-277, P-683, P-270, P-526b, P-604, P-504, P-371, P-446f, as in brief 3a. Questions as "Question for the tech lead" PR comments to the current Lead (tools/current-lead.sh).
```
<!-- /brief:3b -->

## Checks run on these briefs (6 Dec)
* `bash product/tools/brief-check.sh --brief` on each brief (read origin/main 2a48711c3 at 15:46 IST): **3a exit 0, 3b exit 0.**
* `python3 -I product/tools/focus-check.py` on each brief: **exit 1 for both**, "OFF THE FOCUS LIST: this brief is for PF-120". `focus-list.md` line 81 lists R1.120 with `S1` only (Lead 15). The list is the Lead's, so it is not edited here and the briefs are not reworded to pass. The line the Lead would add: PF-120 under R1.120 (the same ask as brief (c)'s "Question for the tech lead 1" in `design/ready-ahead-briefs-2026-12-06.md`).
