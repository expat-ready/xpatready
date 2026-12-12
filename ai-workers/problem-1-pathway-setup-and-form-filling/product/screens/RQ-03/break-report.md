# RQ-03 break report: New case for an existing client (R1.3)

Commit tested: `77d454ca554657ad4007990b241643898d894a12` (branch `claude/runtime-rq03`). Breaker, 12 Dec 2026.
Scope: RQ-03 has no `concept.md`, `challenge.md` or `build-notes.md` in `screens/RQ-03/`, so the scope is BACKLOG row RQ-03 and the PR body (`qa/reviews/claude-runtime-rq03.pr-body.md`), "What and why" and "Not built here". Not counted as findings: the case wizard, RQ-06's duplicate-case warning, RQ-07's case links.
Copy: `isolated.sh bk_rq03 4698 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`, its own database, stopped at the end. Sample data only, live AI off, US$0. The probes are throwaway tsx and Playwright scripts outside the repository. They use the API (Bearer sessions for user-R, user-O and user-S) and set up states with SQL on the copy's database.
Note: while this report was being written, the working tree showed uncommitted edits to `open-for-client.ts`, `clients.tsx` and the test ("review r1 I1", WITHDRAWN/CHANGED) from another session. Everything below is about the commit above, not those edits.

## Findings

**M1 Major: a client whose Convert was undone gets a case through New case. The offer door refuses the same client.**
Steps: make a won client (conflict-checked, converted). Call `POST /front-office/prospects/:id/undo-convert`. The offer now reads `WITHDRAWN`, and `POST …/open-case` answers 409 `OFFER_WITHDRAWN` ("The Convert to client was undone … Convert the prospect again first"). Then call `POST /runtime/clients/:id/cases`.
Expected: 409, nothing opened. A person who is no longer a won client gets no case.
Actual: **201**. The case opens (it is that client's first case) and the prospect still shows as not won. It also gives 201 when the Convert is undone after the first case.
Where: `open-for-client.ts:53-56`: `offerOpen` refuses only `state === "OPEN"`, so `WITHDRAWN` and `CHANGED` pass. In the browser, `clients.tsx:206` shows the New case button whenever `!o.offer`, so it appears right beside the "No case to open from this client now" notice. `CHANGED` takes the same code path. It was not run separately.

**M2 Major: a person client can open a case on a Corporate program.**
Steps: mark the "With an LMIA – inside Canada" program's Pathway as `client_type = 'CORPORATE'` for a moment (the FO-98c test's method; the Sample has no released Corporate program). Lift the corporate plan limit. POST New case for a PERSON client with that `combinationId`.
Expected: 422 `PROGRAM_NOT_OFFERED`, or the RQ-04 refusal the PR body points to ("a person client is refused one by RQ-04").
Actual: **201**. `case.opened` has `client_type: CORPORATE` and the case counts against the firm's corporate limit. Before the limit was lifted, the refusal was 409 `PLAN_LIMIT_REACHED`, which shows every RQ-03 check had already passed.
Where: `open-for-client.ts:73` runs the Corporate check only when `company &&`. RQ-04 is not on this commit: `runtime_case` has no client-kind trigger. The panel's list does not offer the program (`clients.ts` `programsForCompany`), so only the API is open.

**M3 Major (Lead's ruling needed; Unconfirmed: no counsel): a new "potential conflict" check without written consent is enough to open a case.**
Steps: after a client is won, record a new check on its prospect (`POST /front-office/conflict-checks`, result `POTENTIAL_CONFLICT` with a disclosure). Its `written_consent_ref` stays empty. Then POST New case.
Expected: refused until consent is recorded, as the win requires (`gate.ts` `clearForWin`: `CONFLICT_CONSENT_NEEDED`). Or a ruling that a potential conflict counts as "clearing" for a second engagement.
Actual: **201**. The audit line names the potential-conflict check as the one relied on.
Where: `open-for-client.ts:85`, `:105` call `clearanceOfParty`, which returns POTENTIAL_CONFLICT checks as clearing. Lead 6's answer says "a clearing check" but does not say whether this result counts.

**m1 Minor: retrying with a key that already opened a case can answer "a new check is needed".**
Steps: open a case with key K. Change the client's email (the check is now stale). Send the same request with K again, as a retry after a lost answer would.
Expected: the case K opened, `created: false`, as `createCase`'s replay gives.
Actual: 409 `CONFLICT_CHECK_STALE`. The panel would show the refusal even though the case exists. OFFER_OPEN would do the same, because it is checked before the replay too.
Where: `open-for-client.ts:56`, `:85` run before `createCase`'s `replay()` (`runtime.ts` ~line 350).

**m2 Minor: Cancel drops the keyboard focus to the page body.**
Steps: open the panel with the keyboard, Tab to Cancel, press Enter.
Expected: focus goes back to the New case button.
Actual: `document.activeElement` is `<body>`, so the keyboard user starts over at the top of the page (WCAG 2.4.3). Where: `clients.tsx` `close={() => setNewCase(false)}`. Nothing returns the focus.

**m3 Minor: refusals with no way forward.**
A client that came from no prospect (a persona opening, or an import through AG7-IMPORTCASE) gets 409 `CONFLICT_CHECK_REQUIRED`, "Record a conflict-of-interest check for this client first". But `POST /front-office/conflict-checks` accepts only a `prospectId` (`conflict/routes.ts` RECORD), so no check can ever be recorded for that client and the condition can never be met. Likewise the `STALE` refusal in the panel (seen at 1440 px) says "a new check is needed" but gives no link to where to record one.

## What held
* **Permissions.** No token gives 401. The `x-actor` persona alone gives 401. A forged token gives 401. READ_ONLY staff get 403 on both routes, and also with a token issued before the role was lowered. Firm B (user-S) gets 404 on both routes and nothing of the client's name. A made-up uuid, `abc` and a 5,000-character id give 404. A client row in the other workspace (`platform-audit`) gives 404.
* **Conflict gate, by party.**
  * No check gives REQUIRED, with no case row.
  * A newer check with hidden matches and no confirmation gives UNCONFIRMED.
  * CONFLICT_CANNOT_ACT recorded on the won prospect gives CANNOT_ACT.
  * STALE after an email change, an added phone, a name change, or a company renamed after its check.
  * A change only in the name's letter case is not stale, as `personNameKey` intends.
  * A client whose front-office link is pending gives REQUIRED. The database refuses result-null and unconfirmed-with-result rows outright.
* **Races.**
  * CANNOT_ACT recorded among 5 simultaneous openings: no case after the check.
  * open-case and New case sent at once on an OPEN offer, 3 times: one case each time, New case 409 OFFER_OPEN.
  * 25 openings with different keys: 25 cases, 25 distinct numbers, 1.5 s.
  * One key sent 10 times at once: 1 row, one id.
  * The key reused for another client: 409.
  * Plan limit with 2 slots and 8 openings at once: exactly 2 cases, 2 `case.opened`, 2 audit lines, the rest `PLAN_LIMIT_REACHED`.
* **Body.**
  * Unknown fields, `clientId`, `__proto__` and an extra key under `principal` give 400, each named.
  * A typed principal that is not the client, including a letter-case variant, gives 422 PRINCIPAL_NOT_CLIENT. The same name, or the same name with spaces, is accepted.
  * Zero-width and RTL-override characters in the principal or the reference give 400.
  * The reference: one that looks like a case number gives 400, more than 80 characters gives 400, non-English text (Arabic, CJK) gives 201. A person client's name in Arabic and CJK opens a case (201).
  * A non-JSON, `null` or array body gives 400.
  * A random combination gives 404. An unreleased one ("High-wage position") and a retired one give 409.
  * A staff or unknown `clientActor` gives 400. A firm B representative or officer gives 400. `earlier` on a program with no route gives 400.
* **Company client.**
  * An ended contact, another company's contact, no contact, or a typed name gives 422.
  * A contact ended while the opening runs gives 422 (the re-check inside the transaction).
  * The unreleased Corporate program gives 422 PROGRAM_NOT_OFFERED.
  * A live contact opens a case; its id in upper case also opens.
* **Browser.**
  * New case is reached by Tab and opened with Enter, and the focus lands on the panel's heading.
  * Tab order: Program, Open, Cancel.
  * A double click sends 1 request and opens 1 case.
  * The STALE refusal shows as `role=alert` and takes the focus, in the server's words.
  * Opening again after the fix, with the same panel key, opens the case.
  * READ_ONLY staff see no button.
  * Reloading with the panel open sends nothing.
  * At 375, 1024 and 640x400 px (200 % zoom of 1280x800): no sideways scroll and axe clean on the panel. Controls are at least 36 px tall.
  * No page errors.

Not run: the production restart (the builder's P1), and CHANGED as a separate case (it takes M1's code path).

Verdict: Changes 77d454ca554657ad4007990b241643898d894a12
