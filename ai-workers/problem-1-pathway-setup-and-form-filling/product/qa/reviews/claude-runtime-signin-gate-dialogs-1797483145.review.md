# Review: claude/runtime-signin-gate-dialogs-1797483145 (R1.80 STRAY-SIGNIN-GATE follow-up, G8)

Round 1. Head `b38e4f3356ce655e8728c411a64ccc46069599c1`, base origin/main `3b09ce895f`. Read: `git diff origin/main...HEAD` only
(the test `prototype/studio/tests/check_stray_signin_gate_browser.ts` and the PR body), checked against
`api/src/core.ts` (ConfigReadGuard, `studioSessionRequest`, `refuseActorHeader`) and `web/src/runtime/cases.tsx`.
I did not rerun the browser test: both Important findings come from reading the routes and the code, not from a run.
Risk: test only (no money, permissions, schema or CI change), so REVIEW.md §5 does not apply.

**2 Important, 3 Nit, 0 Pre-existing**

## Important

**I1. The `/cases/clients` › "Open a case for …" step can never run: it goes to an address that sends you back to `/cases`.**
Bug class: test proves nothing (an optional branch that can never run).
* `tests/check_stray_signin_gate_browser.ts:202` goes to `/cases/clients?client=user-P`. The case area's routes have no
  `?client=` page. `web/src/runtime/cases.tsx:79` is `<Route path="clients" element={<Navigate to="/cases" replace />} />`,
  so the tab lands on the case list. The client page is `clients/:clientKey` (`cases.tsx:80`), and that is the only place
  `[data-client-open-case]` is drawn (`cases.tsx:419`, which draws it whenever the page draws for staff).
* Result: `offered` is always false and `dialog2` is `null`. The check then passes on `frame2`, which the `/cases` list
  draws too. `r2` records no `path`, so the output hides the redirect.
* The PR body (`pr-body.md:25`) blames the skip on the copy ("On this fresh copy, `/cases/clients` offered no Open a case
  for …"). That is wrong: no copy can ever offer it from this address. The test's header (`:21-25`) and "What and why"
  also say this dialog is covered. It is not. The Lead asked about "other case-area dialogs", and this dialog is one of them.
* Fix: go to `/cases/clients/user-P`. Make the button and the dialog required (`offered && dialog2`), not optional, and
  put `path` in `r2`. Add `/cases/clients/user-P` to G8's signed-out list as well, because the client page has its own
  Open a case dialog. Then correct `pr-body.md:25`.

**I2. Nothing checks that the tab is back on G2's case address after G8, so the PR body's G7 claim is not proved.**
Bug class: a wait whose result is thrown away (breaks the "every wait fails loudly" rule).
* `:226-227` waits for `[data-staff-name]`, turns a timeout into `false` and drops the result. That breaks the rule in
  the test's own `:89` (Lead 7 on #7491: "a wait fails loudly … every caller asserts it").
* G7 (`:271-276`) clicks "Cases" and checks only `r.path.startsWith("/cases")`, which holds whatever page the tab
  started from. If the return to `/cases/${CASE}` fails or lands somewhere else, G7 still passes, but it no longer tests
  "a session ended elsewhere while a case page was open". The PR body ("After G8 the tab returns to G2's case address, so
  G7 still moves on from inside the case area") is therefore a claim that no check backs.
* Fix: record the wait's result and the path, and assert them, e.g.
  `ok("G8 … back on ${at} for G7", back && new URL(p.url()).pathname === at, …)`, or fold them into G7's own
  precondition.

## Nit

**N1. `refusedOffLocal` (`:72-82`) differs from `core.ts` at three edges.** Bug class: a test copy of the server's rule
that has drifted from it.
* It refuses a call with `x-actor` and no session on `/api/runtime/*` routes that declare permission keys. The server
  lets those through to the platform guard first (`core.ts:171`), and that guard answers with its own 401, not this text.
* It answers 401 with the refusal text where the server first answers 403 "Not for a link session" to a Bearer header
  off `/api/link` (`core.ts:172`).
* It matches `platform|front-office` in any letter case; the server's check is case-sensitive (`core.ts:168`).

All three are harmless today. The signed-in G8 calls carry `x-staff-session` and pass `CASE_SIDE`, and the first two
only make the check stricter: the signed-out failing-first evidence could show the text in a case where staging would
show a different 401. One comment line naming these differences is enough. Everything else matches: the
`/api/link|health` skip, `CASE_SIDE` with `x-staff-session`, `studioSessionRequest`'s `NOT_STUDIO`/`CASE_SIDE` sides, the
platform/system/portal early returns, the problem body and its exact text. Playwright lower-cases header names, so the
`h["x-actor"]` lookups hold.

**N2. The PR body's failing-first line (`pr-body.md:29`) contradicts itself.** It says "fails 2/58 before it stops", and
then says G1 fails on *each* Content address plus three G8 addresses, which is far more than 2 failures. Paste the exact
`PASS/FAIL` summary line from the mutated run.

**N3. The header comment (`:24-25`) says "/clients › a client › Open a case for … open their dialogs".** On `/clients`
the control is the client record's "New case" panel (`[data-new-case]`, `web/src/runtime/clients.tsx:247`), not a dialog
named "Open a case for …", and it is optional (`hasClient`). Use the page's own words and say that it runs only when the
copy holds a client, as the PR body already does.

## The five points asked
1. **Fidelity of `refusedOffLocal`:** faithful apart from the edges in N1. It refuses nothing that would make an
   assertion meaningless: `/api/demo/status` is handled before it, and `/api/platform` session calls fall through.
   G1's `refused: true` under the mutated gate shows the page really displays the mock's text.
2. **Route order:** Playwright runs routes in reverse order of registration. `**/api/demo/status` (`:124`) is registered
   after `**/api/**` (`:118`), so it answers first with 404. `fallback()` hands every other call to the earlier route and
   then to the network. G6's page-level `p.route` on sign-out (`:256`) takes precedence over the context routes, and that
   path is never refused anyway. Correct.
3. **Checks that can pass without testing anything:** the `/cases/clients` part always does, and the PR body gives the
   wrong reason (I1). The `/clients` › New case part does on a copy with no clients, and the PR body says so honestly
   (`hasClient: false`). The signed-in `/cases` › Open a case check is real: `listed`, `dialog` and the absence of
   "Could not load the released combinations" are required, and that text exists (`cases.tsx` dialog). The signed-out
   addresses are real: `?open=` is the dialog's own address (`cases.tsx:164-168`).
4. **G7:** the intent is kept, but nothing checks that the tab is back on the case address (I2).
5. **PR body:** no personal names ("desk 3", "the tech lead" and "Lead 8" are roles). It is inaccurate at
   `pr-body.md:25` (I1) and `:29` (N2). The note about the "Client login that answers" select being left out is clear,
   and correctly sent to the tech lead.

## Questions (left-out work, P-582)
* The "Client A (simulated)" / "Client B (simulated)" select is still offered when signed in off a local copy
  (`cases.tsx:361`). The PR names it and sends it to the tech lead. It needs an X-row or the STRAY-PICKER-SESSION row so
  that it is not lost.

Reviewer: Changes b38e4f3356ce655e8728c411a64ccc46069599c1
