# Build brief · R1.43 FO-3s6 · Google calendar bound on the servers, and the partial-grant notice · READY for Lead 39's approval

Written with the concept (`concept-draft.md`) and its fresh challenge (`challenge.md`) in this folder; Lead 39 approves the concept (P-223 (4)), adds the FO-3s6 row to BACKLOG.md (the row text is below) and hands this brief to a lane. Design-only lane, P-931: no app code written here.

<!-- brief:fo3s6 -->
```text
/next screens FO-3s6
Item: R1.43
Model: Opus 5.5, effort: medium
Starts when: the concept is approved by the tech lead. App code waits for: none (R1.43; no open PR touches the touch list at 2a48711c3, 6 Dec).
Row (proposed for BACKLOG.md, FO-3s6, screens): "Bind the Google calendar adapter (FO-3s2) on every server that has the Google client pair and the secret-box key ring, so a person on staging connects their real Google calendar on My account → Calendar; a permission unticked on Google's page comes back as its own notice. Concept: screens/FO-3s6/concept-draft.md (+ challenge.md, Lead response)."
Read first: screens/FO-3s6/concept-draft.md (BR-1..BR-5, §5 copy, §6 tests), challenge.md and its Lead response; calendar/adapter.ts, features/front-office-calendar.ts, features/platform-mailbox.ts gmailFor (the pattern to copy), calendar/google.adapter.ts l.82-96, calendar/routes.ts l.112-127.
Touch (all under prototype/studio/; nothing else):
  * api/src/front-office/calendar/adapter.ts (bind GoogleCalendarAdapter off local when client pair + ring + an https publicOrigin() are set; redirect = publicOrigin() + /api/public/calendar/callback, never the localhost fallback; providers ["GOOGLE"]; else NOT_BOUND as now)
  * api/src/features/front-office-calendar.ts (pass the google pair to makeCalendarBinding)
  * ports/calendar.port.ts (CalendarRefusedCode gains "SCOPES_MISSING", appended; shared contract: say so on the PR's first line)
  * tests/check_fo3s2_google_adapter.ts (l.223: the unticked-scope case now expects SCOPES_MISSING; challenge M1)
  * api/src/front-office/calendar/google.adapter.ts (the missing-scope refusal uses SCOPES_MISSING; one line)
  * api/src/front-office/calendar/routes.ts (callback: SCOPES_MISSING -> ?calendar=partial)
  * web/src/modules/front-office/booking/my-calendar/contract.ts (WORDS.back.partial, concept §5 text) and my-calendar-page.tsx (its header comment's outcome list only)
  * new tests/check_fo3s6_google_binding.ts; one step added to tests/check_fo3s5_calendar_browser.ts
  * api/src/front-office/MODULE.rows/FO-3s6.md, web/src/MODULE.rows/FO-3s6.md (module card rows, P-712)
Not in this row (do not redo): FO-3s1/2/4/5 (merged #4985, #5322), FO-3s45-n (its own row), PF-19gg (the shared Google grant on disconnect), FO-3s3 Microsoft (R1.43-later, P-916), production's Google client (founder step, P-580).
Duplicate check: read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG.md (FO-3s*, R1.43), history/BACKLOG-done-*.md, the 42 open PRs' titles and file lists (gh api, 6 Dec ~16:0x IST: only #3421 touches api/src/main.ts, not on this list), main's code (calendar/, platform/oauth/, features/), qa/BUGS.md; none. Check again before the first push.
Done when (each line names its test; a pass and a fail each):
  1. tests/check_fo3s6_google_binding.ts exits 0: env test + Google pair + ring + https STUDIO_PUBLIC_URL -> a GoogleCalendarAdapter, providers ["GOOGLE"], redirect = that origin + callback path; STUDIO_PUBLIC_URL unset or http off local -> NOT_BOUND (never a localhost redirect); pair without ring -> NOT_BOUND.
  2. same test: env production with no Google pair -> NOT_BOUND; the fake is never returned off local.
  3. same test: a recorded token reply missing calendar.events -> callback 303 to /account/calendar?calendar=partial and no fo_calendar_connection row; full scopes -> connected.
  4. same test: off local the stored token is AES-GCM ciphertext from the key ring, never the fake box's.
  5. tests/check_fo3s5_calendar_browser.ts exits 0 with the new step: ?calendar=partial shows the §5 notice, axe-core clean, Dismiss returns focus; its 23 earlier steps still pass.
  6. run-suites.sh --changed origin/main..HEAD exits 0; graph.mjs --check exits 0; count-any.mjs --against origin/main shows no rise.
  7. Manual, US$0, once staging has STUDIO_PUBLIC_URL and the redirect address on its Google client (concept Q2, founder steps): J-43 C1-C3 walked on staging with the Google test user, on an account with no mailbox connected; one evidence line in the PR. Not a merge blocker while those steps are open: say so in the PR, and that production waits on PF-19gg.
Stop rule: stop after 3 tries on the same failing test and ask the tech lead ("Question for the tech lead" PR comment); at most two review rounds before asking the Lead.
Breaker: yes (outside service, tokens, OAuth door). Size: 1 PR, ~200 lines.
Decisions: P-570 (calendar sync is Build), P-621 and P-916 (Google first; Outlook is R1.43-later), P-931 (Track T), P-580 (founder's browser for Google console steps), P-223 (4) (Lead approval after a fresh challenge).
Do it yourself: git, gh api (REST; GraphQL is refused in cloud lanes), the repo's tools/ scripts (lane.sh, task-spec.py, pr-body-check.py, run-suites.sh, isolated.sh), the skills next, screen-build, verify. Report each step to the current Lead (current-lead.sh).
```
<!-- /brief:fo3s6 -->
