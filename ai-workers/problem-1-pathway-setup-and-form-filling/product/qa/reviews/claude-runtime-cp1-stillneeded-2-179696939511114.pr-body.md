Title: runtime: CP1-STILLNEEDED (R1.101) — Still needed: the family's list on the client's questionnaire page (part 2 of 2)

## Explainer
A client filling in the questionnaire now sees, above it, the same "Still needed" list the portal shows: what the family still has to answer or send, whose it is, and the firm's reason for a sent-back document. An answer item opens that person's tab; a document says to send it on the secure link. A long list starts folded so the questionnaire stays in reach.

## What and why (the plan, as built)
* Part 1 (expat-ready/xpatready#6419, merged) built the read and the portal view. The Lead's answers on #6419: the family's list goes on `cases.tsx` `ClientPage`, never `questionnaire.tsx` (PL-17, #6405); only Requested and Rejected lines count; forms to sign stay out (CP1-PORTAL-TODO).
* `web/src/runtime/cases.tsx` `FamilyStillNeeded`: `GET /api/runtime/cases/:id/still-needed` under the view key (every questionnaire save refreshes it) and on return to the page; `StillNeededList` with an `action` per item. More than 5 items: folded (`FoldOut`, "Still needed: n").
* `contracts/still-needed.ts`: three new words (Sample, our own). No API change.
* The own link's section on `link-page.tsx` waits for CP1-UPLOAD-STATE (then turns with ADOPT-10): not in this PR.

## Done when; results
* `tsx studio/tests/check_cp1_stillneeded_family_browser.ts 4473 xr_studio_cp1snf` (F1–F3 pass and fail, axe at 375/1024/1440, no page error): **not yet run**. This container's PostgreSQL could not be started (runuser refused), so the isolated copy could not start. Next step for whoever resumes: run it, then `check_cp1_stillneeded.ts`, `check_cp1_stillneeded_browser.ts`, `check_pf4ps_portal_browser.ts` and walk j_62 unchanged.
* typecheck: no new errors (15 known, web 0).
* Stop after 3 tries on the same test, then a Question for the tech lead.

## Mutation
Not yet run (needs the database): planned, drop the `action` so the document item gets no "secure link" line (F2 fail case must fail).

## Review rounds
None yet: the reviewer runs once the checks above pass.

## Duplicate check
Duplicate check: searched BACKLOG.md, open PRs and main's code for a client-side Still needed list on the questionnaire page; none (part 1 is #6419, merged).

## Docs read
Docs read: none (no new library API).

## Not in this PR
The own-link section (`link-page.tsx`, after CP1-UPLOAD-STATE); N2 (the firm's time zone for `dayWords`); the founder's answer on the list's length (about 60 items on a fresh family case).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpN4SnjpivnWraPpvg
