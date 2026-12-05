# qa capability R1.119 — read-only Integrations status page (5 Dec, cloud qa, Opus 5.5 medium)

**Update (after #5239 merged): Works.** On #5239, Lead 31 named [walks 47553845631](https://github.com/expat-ready/xpatready/actions/runs/47553845631) (job 145779451995, j_119 26/26 on GitHub's runners on 9d202b4d4, main 0499003289's app tree) the P-339 run. qa moved R1.119 to Works with that run id.

Started by the desk for Lead 31. Live AI off, US$0. Tested main **9f59fcfba** (app tree unchanged at main's head 0499003289 when this was written).

**Verdict: every clause is met on main, so R1.119 is ready for Works.** Both parts have merged: part 1 #4959 (checks, store, read-only route, migration) and part 2 (the console page, merged through #5204), so the row can be scored now (P-606). Both clauses are `confirmed`. **No part is missing.** The row moves from Not built to **Partial (clauses all confirmed; awaiting the P-339 run)**. **Gate A: PASS** (j_119 26/26 twice by screens on main's app tree). Per Lead 31: Works waits on `j_119`'s first green run on GitHub's runners. This PR adds `j_119.ts` (only it and records, so its app tree is main's), and the Lead also named B8 as adding `j_119`. Which file is kept is asked on #5239. **First GitHub run: green.** [walks 47553845631](https://github.com/expat-ready/xpatready/actions/runs/47553845631), job 145779451995, j_119 26/26 (12 video, 7 trace, 33 step shots) on 9d202b4d4: main 0499003289's app tree plus `j_119` and records. If the Lead names it the P-339 run, R1.119 moves to Works with this id. **No bugs found. 0 Blocker · 0 Critical · 0 Major · 0 Minor.**

Duplicate check: no open PR named R1.119 or carrying it in its body (open qa PRs #5219 and #5044 do not mention it; searched 5 Dec ~18:0x UTC).

## Parts and sources
* SA-8-26 (a read-only status page: each service's state, key facts and last error); SA-08 §3.2 ("each red line states what to do or who to call", v2.7, R9-25); SA8-D15 (Owner, Admin and Support view it; nobody edits); SA8-D35(b) (the background jobs line: waiting and failed). Decision P-842 puts R1.119 in Release 1. Our row (BACKLOG PF-119) and the requirement agree on every point tested.
* Alerts on a red service (SA-8-27) are out of this row by its own text.

## What was run
| Pack | Where | Result |
|---|---|---|
| `check_pf119_integrations.ts` (part 1, API + database + migration) | local, main 9f59fcfba | 35/35 |
| `check_pf119_integrations_browser.ts` (part 2, builder's browser check) | local isolated copies, twice | 15/15, 15/15 |
| same, on GitHub | #5204's head 0b0e9842c: ci and pr-suites green ([47543614942](https://github.com/expat-ready/xpatready/actions/runs/47543614942)) | green (not main's head) |
| **`tests/journeys/j_119.ts`** (new, qa's gate A walk by screens) | local isolated copies | see below |
| item-proof on #5204's merge e7e248f36 ([47549728209](https://github.com/expat-ready/xpatready/actions/runs/47549728209)) | GitHub | **FAIL only because no `j_119.ts` was on main** ("no tests/journeys/j_119.ts on main: the verdict is FAIL"); the plan named no packs. This PR adds the journey. |

**j_119 local runs:** the first draft runs stopped at two of qa's own walk assumptions (fixed in the walk, not app bugs; see "Notes"): run 1 at the second tab (10/10 before it), runs 2 and 3 at W7 (24/24 before it). The final walk through `walk.mjs` (as `walks.yml` runs it), twice: **26 PASS, 0 FAIL, twice** (7 traces and 32 step shots each; no video, because ffmpeg is not in this container), gate A by screens to R1.120's first step.

## What works (j_119, as the Platform Owner)
* **W1 (clause 1):** the Owner signs in on the console's own sign-in card and opens Integrations from the menu (no typed URL). There is one row per service, 10 on main: email, file storage, firm, staff and client sign-in, AI drafting, background jobs, payments, e-signature, virus scanning. Before the job's first round, each line reads "Not checked yet", with what to do ("The first check runs within 5 minutes of the server starting.").
* **W2 (clause 1):** the 5-minute job ran on its own (after 160 s; the walk writes no row for this). After Refresh each line shows its real state in the API's own words, with an icon beside it, plus its adapter, last checked and last success. On a local copy that is "Stand-in on this copy" for 9 services, and "Working" for background jobs (pg-boss, waiting 0, failed 0). Every line that is not Working says what to do; the Working line does not. Underneath, the API's states are the store's rows, one per service.
* **W3 (clause 1):** a red line (Sample, written to the store: no screen can make a service fail) with a long error in French and English shows "Not working", the error's time (UTC) and words with « » and é kept, its last success two hours earlier, and what to do ("Tell the engineer: …"). A line whose checks stopped (last checked 20 minutes ago) reads "Not working" with the out-of-date words.
* **W4 (clause 2):** the page has no field, switch or form, and its one button is Refresh. POST, PUT, PATCH and DELETE on the route and on `/files` all answer 404, and no row changes underneath. A double click on Refresh sends one GET, runs no check (no row's checked time moves), and the page sends nothing else but GETs. The only POST is the sign-in.
* **W5 (clause 2, SA8-D15):** Admin and Support find Integrations in the menu and read all 10 lines, read-only; their PUT answers 404. Auditor, Billing operations and Content publisher have no Integrations link. By URL they get "Your roles do not include the permission this page needs." and no list, and the API answers a 403 `application/problem+json` naming the permission. A firm Owner's token gets 403: "A firm's staff session cannot be used here: this is for ExpatReady's own staff only." It sees no service. With no console session, `/system/integrations` shows the sign-in card.
* **W6:** a reload keeps the page and its lines, and Back and Forward return to the list. A second tab, after its own sign-in, reads the same lines; Refresh in either tab moves no row. Keyboard only, Tab reaches Refresh and Enter reads the list again. At 400, 640 (200 % zoom of 1280), 1024 and 1440 px there is no sideways scroll, the 380-character error wraps, Refresh and the error stay visible, and axe-core (WCAG 2.2 A/AA) finds nothing.
* **W7 (the next capability's first step, R1.120):** the Owner reaches `/system/templates` and it loads: the placeholder, because R1.120 is not built. There is no page error in the whole walk.

## Notes (not bugs)
* **A second tab asks to sign in again.** The console keeps its session per tab (sessionStorage). This is console-wide, not this row's, and it looks deliberate for our staff's session. Asked below.
* **Templates has no menu entry on main.** `placeholders/sections.tsx` hides an entry until its key is seeded, and `system/template:list` comes with PF-120 part 1. W7 opens it by address until then and will follow the menu once the key is there.
* **Lines in SA-08 §3.2 that main does not have yet:** Mailbox connection apps (R1.43, not built), WhatsApp provider, and Invoice copies (SA8-D35(a)). Their features are not on main, so there is nothing to check. Each line belongs to the row that builds its service. SA-08's sample facts (e.g. the email sender, Stripe's last notification, encryption) are examples; our lines show adapter, region, production access, mode (Stripe TEST/LIVE, part 1's pack) and the job counts.

## Coverage and underneath
* The part 1 pack covers redaction (URLs with passwords, emails, keys, AWS names, zero-width split keys), US$0 (0 model calls, 0 messages), the 5-second limit, the last success kept, the rollback, and the read-only verbs. Not rerun in this capability round: c8 coverage, `graph.mjs`, the full `run-suites.sh`.

## What I could not test
* **Headed walk:** the cloud copy has no display. The walk ran headless at 400, 640, 1024 and 1440 px (screenshots under the walk's output, not committed).
* **Shared demo :4400, read-only (QA-13):** a cloud copy cannot reach it.
* **A real outside service failing:** no AWS, Stripe or Cognito account on this copy (US$0). The red line comes from the store; part 1's pack covers the real checks against fakes.

## Questions for the tech lead
1. **P-339 run id:** this PR's `walks` run walks `j_119` (a new file). When it is green, will you move R1.119 to Works with that run id (staged in the CAPABILITIES row's words), or should qa do it in a follow-up records PR?
2. **Second tab:** is a fresh sign-in per browser tab in our console intended (sessionStorage)? I scored it as by design.

## Suggestions
* *Later · Capability:* when Mailbox connection apps (R1.43), WhatsApp and Invoice copies are built, each of those rows should add its line to `adapters.ts` and extend `j_119` W2.
* *Needed for the proof · Scaffolding:* `item-proof` for R1.119 named no packs. Adding `check_pf119_integrations.ts` and its browser check to R1.119's pack would let the item proof run them on main's head.
