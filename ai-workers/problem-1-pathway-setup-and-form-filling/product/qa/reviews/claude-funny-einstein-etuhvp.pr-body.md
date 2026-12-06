**What and why.** Item R1.120 (our global templates and system emails), row PF-120 part 3b (screens). Part 1 (#5276) and part 3a (#5446, "Send me a test") are on main. This PR replaces the `/system/templates` placeholder with the page itself and adds one template's workspace. It builds to `product/screens/pf-120-templates/concept.md` and `design/layout.html`, approved by Lead 41 at 22:3x IST on 6 Dec (Q1: 3a then 3b; Q2: every test in ExpatReady's layout; Q3: tests seed through the API). Started by Founder desk 2 for Lead 43 at 00:04 IST, 7 Dec.

* **Templates** (`/system/templates`, key `system/template:list`): the catalogue from `GET /api/system/templates`, filtered in the browser by Kind, Module, Channel and a search on name or key. The filters live in the address. Each row shows the version firms get per channel ("Email v3 · WhatsApp v1", "+ French v1"), "Not published" in orange, and a Draft tag. A filter with no match says so and offers Clear filters. Without the key you see the console's no-key words, and nothing is asked of the server.
* **A template** (`/system/templates/:key`): name, kind and "Firms get version N"; the catalogue facts (folded); a tab per channel; English or French.
  * The editor: subject for email; the message; Save draft; "Insert a field" with only this channel's fields (must-keep fields locked).
  * The preview shows fields as fields, never fake values. An unknown field is marked ✕.
  * The versions run newest first: state, publisher, time and change note ("Rollback of N"), with Roll back on each Superseded row.
* **Publish** asks for a change note (an empty note is refused on its field). It publishes the saved draft. With unsaved changes the button reads "Save and publish": the text on screen is saved first (BR-4a). The version and the draft token you saw travel with it. A refusal (SA-5-25) shows on its field and in a summary, and the draft stays as typed.
* **Roll back** shows that version's wording and requires a reason. It publishes a new version.
* **Send me a test** (part 3a's route) names your own address and which version it sends. With unsaved changes it says "Save the draft first" and Send is disabled. Afterwards it says "Test on its way to …".
* **When the page is behind:**
  * A newer version from another tab gives the server's "Changed since you opened it" words, with Load the latest.
  * A draft left behind by a rollback shows "The draft is out of date" and offers no Save draft and no Publish. "Compare and move" shows the published wording beside the draft first; only then does "Move my draft onto version N" re-save it (BR-4: never moved in one click).
  * DRAFT_CHANGED, NO_DRAFT, VERSION_NOT_FOUND and SAME_VERSION each have words (concept §5).
* **An ExpatReady email:** a Content publisher reads "Only a Platform Owner publishes or rolls back an ExpatReady email…" and gets no Publish and no Roll back; editing the draft stays open (BR-2). The Platform Owner's Publish dialog says it "applies to every send at once, with no notice to firms".

**Plan (done):** (1) `templates-contract.ts` (shapes, words, who may), `templates-page.tsx`, `template-page.tsx`, one route line; (2) `tests/check_pf120_templates_browser.ts` B1–B6, N and K; (3) `check_console_routes_browser.ts` counts Templates as built; (4) card fragment, `qa/built/R1.120.md`, build discoveries in `challenge.md`; (5) suites, reviewer and breaker.

Duplicate check: read origin/main bf5a63b105 at 00:1x IST 7 Dec; searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-120, PF-120-f1..f3 only), open PRs (titles and branches: "120", "template": none but two old qa drafts, #5219 and #5044, which touch none of these files), origin/main web/src (templates-page.tsx was the 4-line placeholder; no template-page.tsx, no templates-contract.ts, no check_pf120_templates_browser.ts) and qa/BUGS.md; none.

Done when: `tests/check_pf120_templates_browser.ts` passes, each case with a pass and a fail:
* B1: a Content publisher drafts; Publish with an empty note is refused on its field; Publish shows the refusal on the field in words; fixed, saved and published with a note.
* B1b: with unsaved changes the button reads "Save and publish" and publishes the text on screen.
* B2: "Send me a test" reaches only the signed-in person's own demo inbox (the test waits for the mail) and writes one ALLOWED line; an unsaved change asks to save first.
* B3: the catalogue filters by kind, module and channel; a filter with no match shows its words.
* B4: Roll back asks for a reason (an empty one is refused) and publishes a new version.
* B5: an ExpatReady email shows a Content publisher no Publish and no Roll back, and a forced POST is 403; the Platform Owner publishes.
* B6: a version published from a second tab shows "Changed since you opened it" and Load the latest.
* B6b: an out-of-date draft shows the published wording beside it before "Move my draft onto version N".
* Keyboard only; axe-core clean at 1024 and 1440.

Also: `tests/check_console_routes_browser.ts` counts Templates as built, and `run-suites.sh --changed` exits 0. Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, isolated copies, live AI off; latest head 5cc2540851)**
* `zsh studio/tools/isolated.sh pf120b 4809 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf120_templates_browser.ts 4809 xr_studio_pf120b`: on b791066aff **exit 0, 32/32**; after the review rounds (B6c, B7, B7b added) on 5cc2540851 (port 4814) **exit 0, 40/40** (the first run was 31/32: the test's own locator for the on-field words read the wrong element; it now reads the note the message box names through `aria-describedby`).
* `check_console_routes_browser.ts 4440 xr_studio_conroutes`: **exit 0, 11/11**.
* `web`: `tsc --noEmit` exit 0; eslint on the three new files exit 0.
* `node P/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `module-cards.py pr <changed files>`: exit 1 only on `api/src/MODULE.cases.md: 41 lines, over 40`, which fails on main too (Pre-existing; #5446 named it; not touched here).
* `run-suites.sh --changed origin/main..HEAD` chose 307 suites (routes.tsx counts as every browser suite); stopped and run as CI chooses, `--direct`: 60 suites. `check_bk2_fold_outs` failed on a raw `<details>`, fixed with the shared FoldOut (16/16). `check_fo6cs_signing_page_browser` failed, and alone 85/86; it touches none of these files. The same suite on an origin/main worktree did not start twice (`ERR_MODULE_NOT_FOUND ajv` from p2/reconvert.ts in the worktree), so it is not proven either way here; CI runs it.
* Walk at 1440 px (the browser check is the walk, as a person goes): Templates from the menu → filter → open → type → Save draft → Publish → the refusal on the field → fix → publish v1 → Save and publish v2 → Send me a test → the demo inbox → Roll back to 1 → Compare and move → a second tab publishes → Load the latest → publish. Screenshots (git-ignored, on this copy for the reviewer): `product/screens/pf-120-templates/screenshots/` list-1440, workspace-refusal-1440, compare-1440, expatready-email-read-only-1440, workspace-1024.

**Review history:** round 1 `Changes` on b791066aff (a draft re-based unseen; focus lost; breaker M1, M2), fixed; round 2 `Block` on f0771f0a85 (the save wrote before checking the version; focus after a 409), fixed in 4a3478fc91 and d04768665e; fresh reviewer on d04768665e: one Important (a colleague's newer draft labelled as yours), fixed in 6a8671c58c; breaker round 3 on d04768665e Approve (M1-r2 and M2 hold), its Minors m8–m13 fixed in 5cc2540851. Fresh reviewer 2 on the whole head 5cc2540851: Approve (0 Important, 3 Nit, journey 9/10, 40/40); breaker round 4 (M1-r2 re-check): Approve. Later commits are records only.

Card unchanged: web/src/MODULE.md (frozen lines); the row's entry points and tests are in `web/src/MODULE.rows/PF-120-3.md`.
Mutation: a fail test per rule, each in the browser check: the empty note, the refusal on the field, the unsaved test, no match, the empty reason, the out-of-date draft, the stale tab, the Content publisher's forced POST, no key, unknown key.
Explainer: N/A (one console page for our own staff; the concept and `qa/built/R1.120.md` say what it does).
Docs read: none (no new library API: React Router `useParams`/`useSearchParams`, TanStack Query `useQuery`, zod and Playwright as the other console pages and checks use them).
On the demo: http://localhost:4400/system/templates, signed in as the Sample Platform Owner (ops.sample@expatready.example.com). The demo has no catalogue entries until PF-120-f2 (Lead 41's answer to Q3), so it shows "No templates in the catalogue yet." until then.
Cost: US$0 (no model call, live AI off). Context: about 30% of 400k at this push.

**Questions for the tech lead**
1. Under P-916's narrowed text ("staff draft and publish a template with refusals and versions, 'Send me a test' to the sender only"), this PR finishes R1.120's Release 1 scope. Recommend adding `Completes: R1.120` once you agree; it is not in this body yet, as brief 3b asks.
2. Build discovery (`challenge.md`): `PUT …/draft` re-bases a draft on the current version with no check. The screen never does it without Compare and move, but a direct API call does. Recommend leaving it as is, unless you want the server to refuse it: that would be a runtime follow-up row, not this PR.


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovaBokv6PjawbJesUu
