Title: runtime: CP1-STILLNEEDED (R1.101) — Still needed: one read of open items, the portal's case view (part 1 of 2)

**CP1-STILLNEEDED (R1.101), runtime + screens, size M, part 1 of 2.** One read of what a client still has to give, worked out from statuses that already exist (the questionnaire's missing answers, the document checklist's line states), nothing stored, served to the family link, an adult's own link and the portal; the portal's case view draws it. Part 2 (the list on `link-page.tsx`) waits for CP1-UPLOAD-STATE to merge, as the brief says. Live AI off, US$0. No migration; a new shared contract `contracts/still-needed.ts` (runtime lane's).

## Explainer
What changed: a signed-in client opening one of their cases in the portal now sees "Still needed": the family's open documents (a document the firm sent back shows the firm's reason) and the parts of the questionnaire with answers to give, under each person; a private adult shows only as "<name>: n still needed"; a line the case officer completed reads "Received by your case officer on <date> ✓"; with nothing open, "Nothing needed from you right now." (Sample wording). The same read is served to the family link (the client's login) and to an adult's own link (their own items only).
Why: row CP1-STILLNEEDED (CR-651), R1.101; P-997, P-999, P-1000; founder 11 Dec (GJ10-15 in scope 1); CP1-D9 (only the principal applicant handles the family's to-dos).
What could break: the portal case page makes one more read (its own section; a failed read shows the portal's own "Try again" box in that section only). `case-checklist.ts` gains one public method that calls the existing private read; nothing else in it changes.

## What and why (the plan, as built)
* `engine/runtime/still-needed.ts` (new, pure): the rules. Open document = a line in Requested or Rejected (Rejected: the note is the firm's reason, `state_reason`). Done = Received, Being checked, Approved. Withdrawn = Not applicable or Waived (leaves; its files are untouched). Not requested = not yet asked of the client (no item). Missing answers = the questionnaire's own per-part `missing` list, **one item per person and part title** (a relative's parts merged into the person's), listing its questions: a fresh case misses ~280 answers, one line each buried the documents (found on the walk, screenshot before the fix: 281 items). Documents come first. A done line whose current files no client gave (not a link, not the client login) → "Received by your case officer on 9 May 2029 ✓".
* `api/src/still-needed.ts` (new) `StillNeededRead.forReader(case, reader)`: the case's client (or the portal, or staff) reads the family's list from `Runtime.clientView` (a private adult's parts already left out, C6.16 BR-7) plus every person's lines; a private adult is counted from the full view; an own link reads `Runtime.linkView` cut to that adult (never the application's shared part, read-only there). Doors, registered in `api/src/features/case-still-needed.ts`:
  * `GET /api/runtime/cases/:id/still-needed` — the family link (the client login `user-P`), or the case's staff; reached as the questionnaire is (`Runtime.reach(..., "read")`).
  * `GET /api/link/still-needed` — an adult's own link: LinkOnlyGuard, its own session, 403 in words before "Read this first" (as `GET /api/link/documents`).
  * `GET /api/portal/cases/:id/still-needed` — `@PortalClient`, `Cache-Control: no-store`; `ClientIdentity.case` first, so any other id is the portal's one 404.
* `api/src/case-checklist.ts`: `CaseChecklists.peopleLines(c)` (public, no route) returns the existing stored read's people.
* `contracts/still-needed.ts` (new): the answer's shape and the Sample words.
* `web/src/runtime/still-needed.tsx` (new) `StillNeededList`: one component for the portal now and the links in part 2 (an `action` prop gives the link page its own doors later). Portal: no door yet (concept §4: no dead links), so one line says where items are done.
* `web/src/modules/portal/case-page.tsx`: the section, read once the case is the client's own; refreshes on window focus as the page's other reads do.
* Module-card rows: `api/src/MODULE.cases.rows/CP1-STILLNEEDED.md`, `web/src/runtime/MODULE.rows/CP1-STILLNEEDED.md`.

## Done when; results
* `tsx studio/tests/check_cp1_stillneeded.ts 4471 xr_studio_cp1sn` (isolated copy cp1sn :4471, AI_LIVE=off, PLATFORM_IDENTITY=local): **32 PASS, 0 FAIL, exit 0** (on 127e51074a's code)
* `tsx studio/tests/check_cp1_stillneeded_browser.ts 4471 xr_studio_cp1sn`: **18 PASS, 0 FAIL, exit 0**; screenshots at 375/1024/1440 and the private case (git-ignored, `studio/var/cp1sn-shots/`)
* Row cases, each with a pass and a fail: three items (P1, R1: one missing answer, one missing document, one sent back with the firm's reason); completing one removes it in both places (R2 API, B2 browser without a reload) and closes the firm item once (the line moves Requested → Received once, its version by one; a second submit with the same seen version is refused 409, one answer row); staff-completed line (P3, R3, B3); withdrawn item leaves and its upload stays (P4, R3); private adult as a count to the family and in full on their own link, never anyone else's (P5, R4, B4); minor to the parent (R1, R4, B4: the child's items are the family's); empty line (P6, B6). axe WCAG 2.2 A/AA at 375/1024/1440, no sideways scroll, keyboard reach.
* Unchanged checks: `check_pf4ps_portal_browser.ts` **54 passed, 0 failed, exit 0** (own copy :4473); `check_pf4ps_portal_home_browser.ts` running; walk j_62 running.
* Typecheck (`node product/tools/typecheck.mjs`): no new type errors (15 known). `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413, as at the base. `run-suites.sh --changed` selects ALL (the new feature file maps to no suite yet), so per `/next` §4 the touched files' suites ran by their usage lines: running.
* Stop after 3 tries (LR-121): tries used: 1 for the API check, 2 for the browser check (the first run shared the copy with the API check, whose staff sign-in made Client B's invitation 401; alone it passed).

## Mutation
Dropping `"rejected"` from `OPEN_LINE_STATES` in `engine/runtime/still-needed.ts`: `check_cp1_stillneeded.ts` fails P1 and P2 (12/15 in its pure part), exit 1; restored.

## Duplicate check
Duplicate check: read origin/main 067b82831f at 05:34 IST and again on 7af19e53f (searched BACKLOG.md and its done history, open PRs: none naming CP1-STILLNEEDED, `qa/BUGS.md`, main's code: no Still needed list, no open-items read); found ADOPT-10 (document meter, same `link-page.tsx`: baton, not started) and CP1-UPLOAD-STATE (edits `link-page.tsx` first: not merged, no PR), both named in the row; none for the read itself.

## Docs read
Docs read: none (no new library API: NestJS controllers, React Query `useQuery` and Playwright as used in the files beside these).

## On the demo
After merge, at :4400: sign in to the client portal as a Sample client with a case, open the case: "Still needed" is above "Updates on this case". On a case made by the configured Visitor visa, the case officer's Request on a checklist line adds it; an upload by the client login removes it.

## Not in this PR (part 2, and questions)
* **Part 2: the list on the family link and the own link (`link-page.tsx`)**, waiting for CP1-UPLOAD-STATE (not merged, no PR at 09:20 IST), per the brief; the read and its tests are in this PR, so part 2 is the page only. This PR has no `Completes:` line.

## Pre-existing (not this PR)
* At 375 px the portal header's firm name wraps one letter a line beside a long client name ("Sample Client CP1 web-…"): the portal frame's header (`modules/portal/frame.tsx`), untouched here; visible in `cp1sn-portal-375.png`. For qa to log.

## Questions for the tech lead
1. **"Forms to sign" are not in the list.** The row lists them, but no case-side status says a form waits for the client's signature: form signing steps are the officer's (`sign-steps.ts`: "a client cannot"), and the client's e-signature (front-office `fo_signature_request`) is tied to an agreement document, not to the case. Recommendation: CP1-PORTAL-TODO (which owns the agreement door) adds the agreement item to this read; no new store here.
2. **"Family link" = which page?** On main, `link-page.tsx` is an adult's own link (the principal gets none, C6.16 BR-1); the principal answers on the client questionnaire (`/cases/:id/questionnaire` as the client login), which privacy.tsx calls "their own family link". The read serves both (`/api/runtime/...` for the client login, `/api/link/...` for an own link). Recommendation: part 2 draws the list on both pages (`link-page.tsx` for an own link, the client questionnaire for the family), so the touch list gains `web/src/runtime/questionnaire.tsx` or `cases.tsx`; please confirm.
3. **Not requested lines are not items** (only Requested and Rejected are): a line the firm has not asked for yet is not the client's to-do. Recommendation: keep; say so if the founder's rule is "every required line".
4. **The sent-back state** is the existing `rejected` line state with its `state_reason`; no route sets it yet (AG9-REJECT), so the checks set it on the stored row (Sample). Once AG9-REJECT lands, its route sets the same two columns and the list shows its reason unchanged.

Context share: about 45% of this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpN4SnjpivnWraPpvg
