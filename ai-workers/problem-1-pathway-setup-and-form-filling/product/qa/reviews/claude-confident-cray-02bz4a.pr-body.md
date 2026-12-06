Title: screens: FO-8-f3 — "Open a case?" asks for the principal's name when the client's is outside 2-120 characters

**FO-8-f3 (Lead 34 on #5309, answer to question 4), screens lane.** On a client made from a won prospect, the "Open a case?" card now asks for the principal applicant's name when the client's own name cannot be one (under 2 characters once trimmed; the server's `principalNameOf`). A labelled field, a hint and a "Why we ask" fold-out appear in place of the read-only name, and "Open the case" sends the typed name, so the click no longer ends in 400 "Name the principal applicant." with no way forward. The API is unchanged. No schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What changed: before, a won client named, say, "Q" showed the card with "Not set" and the words "this case cannot be opened from here"; the server's opening needs a principal of 2 to 120 characters, and the card sent none. Now the card shows a "Principal applicant" field with "Type the principal applicant's name, 2 to 120 characters." and "Why we ask" (the client's name, "Q", is shorter than 2 characters, so the case cannot take it as it is; the client's name is not changed). Open with a name too short is refused on the card (an alert under the field, the focus back in it, nothing sent); a good name opens the case with it.
Why: FO-8-f3 (Lead 34, #5309 q4): keep the API, add the field on the card only for that case.
What could break: (1) a normal name: the card is unchanged and sends no principal (checked, F1). (2) A reader without the create key still sees "Not set" and "Ask someone who can open cases." (the field shows only where the button does). (3) A program missing on the prospect still blocks with its own words, as before.

## What and why
* `web/src/runtime/clients.tsx` `OfferCard`: `askName` (no pre-filled principal, the create key, a program to open on) swaps the read-only "Principal applicant" row for a real `<label>` + `Input`, its hint, an error as `role="alert"` linked through `aria-describedby`, and a `FoldOut` "Why we ask" (the house fold-out, keyboard and screen reader without script). Open trims the name and applies the contract's own rules before sending (2 to 120 characters counted as characters, no control or invisible characters: `INVISIBLE`, `LONE` from `contracts/runtime.ts`; the server checks again), then posts `principal: { displayName }`. Enter in the field opens. A server refusal shows under the button in its own words (the route's 400 carries `errors[]`; the card checks the name first, so a 400 on the name is not expected); a 422 `PRINCIPAL_NOT_OFFERED` (the client renamed meanwhile) reads the offer again; typing clears an old refusal. The "too short or too long … cannot be opened from here" block is gone (it was the dead end).
* New `tests/check_fo8f3_offer_principal_browser.ts`; module-card row fragment `web/src/runtime/MODULE.rows/FO-8-f3.md`.

## Plan
1. Duplicate check (below). 2. The field on the card (done). 3. The browser check with pass and fail (done). 4. Mutation (done). 5. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries
* **FO-8-f3 pass (P1):** a won client with a 1-character name shows the principal field; the typed name, by keyboard, opens exactly one case whose principal applicant is that name (trimmed), and the client keeps its own name. Checks "FO-8-f3 P1 pass: …" in `tests/check_fo8f3_offer_principal_browser.ts`; an empty or 1-character entry sends nothing ("FO-8-f3 P1 fail: …").
* **FO-8-f3 fail (F1):** a normal client name shows no field and sends no principal; the case's principal is the offer's name. Checks "FO-8-f3 F1 fail: …".
* **Keyboard and screen reader (A1):** the field's accessible name is "Principal applicant", described by its hint and, when shown, its error (an alert); "Why we ask" is reached by Tab and opens by Enter; axe clean (WCAG 2.2 A/AA) on the card with the field and with its error. Checks "FO-8-f3 A1 …".
* The check passes twice on fresh isolated copies; the API stays as it is (a bare opening for a 1-character client is still 400: "FO-8-f3: the API is unchanged …"); my own Opus reviewer approves before the final push.

Mutation: clients.tsx `askName` forced to false -> "FO-8-f3 P1 pass" fails (no "Principal applicant" textbox; the check stops, exit 1)

## Checks and results (code head b1c9e623c; later commits are records only)
* `tests/check_fo8f3_offer_principal_browser.ts` on fresh isolated copies, live AI off: run 1 (copy fo8f3h1, :4681) 19/19, exit 0; run 2 (copy fo8f3h2, :4682) 19/19, exit 0; the fresh reviewer's own clean-worktree run (:4677) 19/19. Earlier heads: 8e267e71a 15/15 twice; c61ee14a0 18/18 once and 17/18 once (the focus after a refusal raced the field turning back on; fixed in bc6991e3d by moving the focus in an effect, try 2 of 3 on that line); bc6991e3d 20/20 twice (one stub-only line removed since, fresh review 1).
* After merging main (d18fb2b2e, a clean merge; main's PF-26s part 2 changed the same page's header): the check 19/19 and `check_csk1s_clients_browser.ts` 33/33 on a fresh copy (fo8f3i1, :4691), exit 0 each.
* Mutation re-run on bc6991e3d (the same `askName` line as b1c9e623c): exit 1, "FO-8-f3 P1 pass" FAIL.
* `run-suites.sh --changed origin/main..HEAD` selects 275 suites (a web file); run here: the suites of the files touched: `check_fo8f3_offer_principal_browser.ts` (above) and `check_csk1s_clients_browser.ts` 33/33, exit 0 (fresh copy fo8f3k, :4654, on 8e267e71a; the card's other states, unchanged since). GitHub's check runs the rest.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413 (no rise); `module-cards.py tree`: no failure from this PR's fragment (13 failures already on main, none in web/src/runtime).
* Walk at 1440 px: the browser check walks it like a person: the won client's page → the card → "Why we ask" → Open empty (refused) → the name typed → Open → lands on the new case (screenshots in product/screens/FO-8-f3/screenshots/, git-ignored).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-8-f3, "principal" on the offer card, principalName), the open PRs (records PRs too), main's code (`OfferCard`, `principalNameOf`, `data-offer-blocked`) and qa/BUGS.md; none. Note: the row FO-8-f3 is not on main's BACKLOG.md yet (`task-spec.py FO-8-f3`: no row); built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no; the row fragment web/src/runtime/MODULE.rows/FO-8-f3.md names the new check.
Reviewer and breaker: round 1 on 8e267e71a: reviewer Approve (0 Important, 3 Nits), breaker passes (no Blocker or Major, 4 Minor); all seven fixed in c61ee14a0. Round 2 on c61ee14a0 (diff only): Approve, 2 Nits (n5 misattributed 400, n6 120 counted in code units), both fixed in bc6991e3d with the focus fix. A fresh reviewer's whole-head review of bc6991e3d (REVIEW.md §6): Changes, 1 Important (the on-field branch for a server refusal read `fields`, which the route never sends, and its check passed only on a stub of that shape), 2 Pre-existing; fixed in b1c9e623c by removing the branch and the stub-only line (option a); the fresh reviewer's round 2 on b1c9e623c: Approve, nothing new. Records: product/screens/FO-8-f3/ (review.md, break-report.md, fresh-review.md).

On the demo: on :4400, convert a prospect whose person has a one-letter name and no family name, open the client under Clients: the "Open a case?" card asks for the principal applicant's name; type one and press "Open the case".
Cost: US$0. Context share: about 30%.

## Questions
* Question for the tech lead (fresh review, Pre-existing 2): on a copy, won prospects named with a hidden zero-width space or a single emoji never became clients; the only trace was a server log line ("FO-8: 1 won prospect(s) not taken in"). Recommendation: a runtime row on FO-8 intake to take such names in (or refuse them at Convert in plain words), never drop them silently.
* Question for the tech lead (fresh review, Pre-existing 3): `principalNameOf` (`api/src/case-clients/prospect-won.ts:147`) counts UTF-16 units while the contract counts characters, so a one-emoji client name would be pre-filled and its Open would get a 400 (not reachable today because of the intake drop above). Recommendation: the same runtime row counts characters there as the contract does.
* Pre-existing (round-1 review 4): the graph tool lists `POST /runtime/clients/:id/open-case` as untested and unused by the web app; this check reaches it both ways. Recommendation: a qa tooling row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSHTHNq6kK6VPAbqvW
