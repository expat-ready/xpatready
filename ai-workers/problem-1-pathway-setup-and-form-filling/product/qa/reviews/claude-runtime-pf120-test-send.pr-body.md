runtime: R1.120 PF-120 part 3a — "Send me a test" for our templates: the server route, to the sender's own email only

**What and why.** Item R1.120 (our global templates and system emails), row PF-120 part 3a. Lead 39 (6 Dec, 16:1x IST) answered the concept's questions: split 3a (this server route) and 3b (the page), one PR each; every test email uses ExpatReady's own layout; the browser tests create catalogue entries through the API; Lead 39 adds PF-120 to `focus-list.md`. Concept and brief: `product/screens/pf-120-templates/` on branch `claude/screens-pf120-concept` (concept §3 BR-8, §6 "3a", §8; `build-brief.md` brief 3a). This copy is the screens lane; Lead 39 asked this session to start 3a.

`POST /api/system/templates/:key/test-send { channel, language }`:
* Needs `system/template:test-send` (Platform Owner and Content publisher, P-896 (4)); the key is read again from the database inside the change, as part 1's routes do.
* Sends to the signed-in staff member's own email, read from their staff record. The strict body refuses any other field, so a typed address gets 422 and nothing is sent.
* Sends the saved draft, or else the published version. With neither: 409 NOTHING_TO_SEND.
* Checks the wording with the publish's own refusals (`catalogue.ts` `refusals`), so a draft Publish would refuse is refused for a test in the same words.
* Fills each field with a Sample value ("Sample client_name") and puts "[Test]" before the subject (cut to 200 characters).
* Sends a platform account email (PF-19p: no firm, transactional), so every test carries ExpatReady's own layout and no firm's outbox row is written. A WhatsApp template's test is an email carrying the WhatsApp text, labelled.
* Writes the outbox row and one ALLOWED staff-trail line (never the wording or the address) in one transaction, on its own bypass use `platform.console.templates.test`. The email is dispatched after the commit, as PF-117's staff invites are; a refusal writes one REFUSED line.
* An unknown key is the one 404, answered before the body (the order #5419 gives part 1's routes).
* Kept in a new file, `platform-templates/test-send.ts`, so it does not touch `service.ts`, which open #5419 changes. Its key re-check repeats `service.ts`'s `change()` in about 10 lines; fold them together after #5419 merges (named, not done here).

**Plan:** (1) test-send.ts + its bypass file + the route + the feature's provider; (2) T8 cases in `tests/check_pf120_templates.ts`; (3) classify the new sender in `tests/check_pf19r_every_sender.ts`; (4) suites, review, breaker (a send path).

Duplicate check: read origin/main 2a48711c3 at 15:46 IST and again 2d653ea7e at 16:12 IST; searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "PF-120", "test-send", "templates"), origin/main api/src (grep test-send: only the seeded key; the firm's retainer preview `sendTest`, FO-5p, is a different door) and qa/BUGS.md; none. Open PRs on these files: #5419 changes `platform-templates/service.ts` (not touched here).

Done when: `tests/check_pf120_templates.ts` passes with T8's pass and fail cases. The cases: a test reaches only the caller's own address as a platform account email with one platform send job, "[Test]" and Sample values, and one ALLOWED line that holds neither the wording nor the address. A body naming another address is 422 and nothing is sent to it. Support (no key) gets 403. An unknown key gets 404 before the body. A draft with an unknown field is refused 422 UNKNOWN_FIELD in the publish's words. Nothing saved gets 409 NOTHING_TO_SEND with one REFUSED line. A WhatsApp test goes by email, labelled. No firm's outbox row is written. `run-suites.sh --changed` exits 0. Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, head 3633d97, Mac worktree after the account switch, 6 Dec 22:0x IST)**
* `check_pf120_templates.ts`: 38 passed, 0 failed (6 T8 checks). The round-2 case fails on the old `test-send.ts` (37 passed, 1 failed); the reviewer's by-hand mutation (`[...filled].length` back) fails it too.
* `check_pf19r_every_sender.ts`: 23 passed, 0 failed. `check_bypass_uses.ts`: 52 passed, 0 failed (on b99ac9f; no bypass change since).
* `typecheck.mjs`: no new type errors (15 known). On b99ac9f it found 6 new TS2339 errors in the test's `Body` type; fixed in 3633d97.
* `run-suites.sh --changed origin/main..HEAD` (176 suites): **not run locally**. This Mac sandbox refuses tsx's CLI socket (`listen EPERM … tsx-501/*.pipe`) and every isolated copy starts its server through it; the suites above ran with `node --import tsx`. CI's `ci` check runs the same selection when the PR is ready; no result is claimed here.
* `module-cards.py pr`: the api-features card (see the Card line). `MODULE.cases.md: 41 lines, over 40` fails on main too (Pre-existing, not touched here).

Card unchanged: api/src/features/MODULE.md — platform-global-templates.ts only adds PlatformTemplateTests to its existing providers; the row's entry point and tests are in api/src/platform/MODULE.rows/PF-120-3a.md.
Mutation: a fail test per rule (T8). By hand (reviewer round 1): the strict body made loose → T8 fails; restored.
Explainer: N/A (one server route; the concept explains the screen).
Docs read: none (no new library API: NestJS decorators, zod strictObject and Prisma calls as part 1 uses them).
On the demo: no screen yet (part 3b). Once merged, a console user can call the route; the email shows in the demo inbox (`GET /api/demo/platform-inbox?address=<their email>`) once the send job runs.
Cost: US$0 (no model call, live AI off). Context: about 45% of 400k at this push.

**Review round 1 (278f488): Reviewer Changes, Breaker Changes.** Answered in the next commit:
* Reviewer I1 (no test of the published-version path, the main path after Publish): fixed, T8 publishes then tests with no draft (version 1, its subject).
* Reviewer I2 (missing run-suites and mutation evidence): the mutation line above; run-suites as said above (not claimed).
* Breaker M1 and reviewer n2 (a French test sent where Publish refuses: `english = true`): fixed, the same English-first check as Publish (`hasEnglish`), with a fail case (422 NO_ENGLISH_BODY).
* Reviewer n1 (403 without its REFUSED line checked): fixed in T8.
* Breaker m1 (subject cut mid-character): fixed, cut by whole characters. Breaker m2 (a filled subject over 200 cut silently): fixed, 422 on the subject field.
* Breaker's question: a Content publisher may test an ExpatReady-owned email (only to their own inbox), though only a Platform Owner publishes it. Recommend yes, as built; Lead to confirm (question 2).

**Review round 2 (b99ac9f): Reviewer Approve, Breaker Approve**, with nits answered in 3633d97:
* Reviewer Nit 1 and breaker m1 (the subject limit counted whole characters, the real send counts string length: 89 emoji plus a field went as a test and the real send then refused it): fixed, `filled.length` as `messages.ts`; fail case in T8.
* Breaker m2 (the "[Test] " cut could split a letter from its accent): fixed, cut by grapheme (`Intl.Segmenter`), stopping at 200; fail case in T8.
* Reviewer Nit 2 (only version 1 ever published): T8 publishes version 2 and checks a test sends 2.
* Breaker: every attempt to smuggle an address (case variants, extra keys, arrays, raw JSON, form bodies, a `?to=` query) refused; roles and error order held; no firm outbox row in over 50 attacks.
* Round 3 (delta since b99ac9f): **Reviewer: Approve 3633d971aa8c1fa30c93182b6c6e3d3c52d42e80**, on the condition that `ci` is green on the head before the label. Reports: `review-r2.md` (with round 3), `break-r2.md`.

**Questions for the tech lead**
2. Content publisher testing an ExpatReady email: **answered by Lead 39 (16:30 IST): yes**, own sign-in address only, never a typed one; a preview, nothing published; the audit line records who sent which template version (it does: staff, template, channel, language, `sent` draft or version). As built.
1. **Answered by Lead 39 (16:2x IST): keep it here; follow-up row PF-120-f3 folds it after #5419.** Folding `test-send.ts`'s 10-line key re-check into `service.ts`'s `change()` after #5419 merges: recommend a small follow-up row (PF-120-f3), not this PR, so this PR stays clear of #5419.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRz61QneDUrmtrWmuE
