# PF-26s ("Export personal data" on a record): concept addendum, choice (a)

Runtime lane, 4 Dec. The tech lead (Lead 17) chose (a) of `challenge.md` (the "not ready" note beside this file): a small
addendum, one fresh challenge, the Lead's approval (P-223 (4)), then one PR (about 300 lines planned; 400-450 after the challenge, §8.12). Parent design: R1.34's
shape, `screens/PF-26/shape.md` part 6 and journey j_34. Nothing here changes the API (parts 1-2 on main); the screen
only reads it. No board: this is two buttons and one dialog on existing pages, in existing components.

## 1. Job
A staff member who holds `agent/data-export:request` and can see the person asks, from the person's lead or prospect
page, for that one person's data export, says why, and later downloads it (AG-2-93; SA-11-36, SA-11-40). The server
decides who is offered it (`GET …/people/:personId/exports/allowed`); the screen never guesses from keys.

## 2. Where it goes
* A **"More"** button at the end of the header row of `front-office/sales/lead-page.tsx` and `prospect-page.tsx`
  (after the number), `Button variant="outline" size="sm"`, `aria-label="More actions: <name>, <number>"`. It opens a
  Radix dropdown through `MenuRoot` (`components/ui/menu-root.tsx`, PF-31: open only while its workspace tab shows), the
  same pattern as the prospect's `MoveMenu`. For now it holds one item, **"Export personal data"**. The header is the
  place because the action is about the person, not the sales work (the prospect's "Actions" panel holds stage moves).
* The person: the lead's `person.id`; the prospect's `person.id`. A prospect with `person: null` shows no button.
* New files under `web/src/modules/front-office/person-export/` (`export-menu.tsx`, `export-dialog.tsx`, `api.ts`),
  one import and one element on each page. No "More" menu exists on main (`challenge.md` point 1), so this addendum
  draws it; later actions on a record join the same menu.

## 3. When the button shows (the server's answer to `exports/allowed`, asked once on page load, cached per person)
| Answer | Button | Item |
|---|---|---|
| 200 | shown | "Export personal data", enabled |
| 503 `NOT_AVAILABLE_YET` (the person may be exported by this user; not every module has its exporter yet) | shown | "Export personal data", enabled; it opens the dialog in its "Not available yet" state (below) |
| 403 (no key) / 404 (cannot see the person) | not shown | — (j_34 step 5: a Reception user sees no action) |
| still loading | not shown | — (no flash of a button that then goes) |
| any other answer or network error | not shown | — the record page itself works; the error is not the user's to act on. Named as a Minor gap: no retry. |

The 503 order holds on main: `allowed()` checks the person (404) before the module gate (503), and the key guard (403)
runs before both (`service.ts` `allowed`), so a 503 only reaches a user who would be offered the action.

## 4. The dialog (the platform `Dialog` from `components/ui/controls`, as `staff/step-up.tsx` uses it; focus returns to "More" on close)
Title "Export personal data: <name>". States, words from shape.md part 6 and the API's own problem titles:
* **Not available yet** (503): `Notice tone="info"` with the API's title and detail ("Not available yet" · "One person's
  data export opens once every part of the product adds its data to it."); only a "Close" button; no reason field.
  A 503 on Send (the gate closed between page load and Send) lands here too.
* **Ask:** one paragraph: "The file holds every part of the product's data about this one person. Asking for it is
  logged." A required **Why** field: a one-line input (the API takes "one line of ordinary text", at most `REASON_MAX` = 300
  characters, `service.ts` `RequestBody`; `maxLength` 300 on the input). Sample hint: "For example: the person asked
  for their data". Empty → the platform's "This is required." on the field before any call; every other refusal
  (odd characters, no letters) shows the API's own field message on the field. "Send" and "Cancel".
  AG16-60: when the lead carries `possibleMatch`, the dialog shows "Possible match: <line>" (the lead page's own words)
  so the user can export that record too. The prospect page has no possible-match field on main; nothing shown there.
* **Preparing export…** after Send (the API returns the export, `state: QUEUED`); the dialog may be closed; the page
  shows the same line under the header while the latest export of this person by this user is QUEUED, polling
  `GET …/exports/:id` every 5 s while the page is open.
* **Download (expires <date>)** when READY: a link to `…/exports/:id/download` (date in the firm's date format).
* **Export failed** + "Try again" when FAILED (no file offered); "Try again" opens the Ask state.
* **This download has expired** + "Request again" when EXPIRED, or when the download answers 410.
On page load the line under the header shows the latest of `GET …/exports` (this user's exports of this person;
the API lists only the requester's), so a user coming back sees where their export is.

## 5. Gap named, not built
**Client and past-client records** get the same menu when their record screen exists: main has no person or client
record page (`front-office/routes.tsx`; `challenge.md` point 2). j_34 step 1 opens "Client B's record"; j_34 therefore
waits for that screen, for the exporters (`front-office.services`, `case-side`, `client-money`) and CS-X1. This PR does
not complete R1.34 (`Completes:` none) and does not write `qa/built/R1.34.md`.

## 6. Tests (Done when)
`tests/check_pf26s_export_browser.ts` (Playwright, the lane's own isolated copy, live AI off):
1. A Case Manager on a lead with `allowed` 200 (registry filled by the test's own fake exporters through the module
   seam, or the 503 path below) sees "More › Export personal data"; empty Why → "This is required."; Send → "Preparing
   export…". Fails if the button is missing or Send goes without a reason.
2. On main as it is (503), the item opens "Not available yet" with the API's words and no reason field.
3. Seeded `platform_person_export` rows for this user and person show "Download (expires …)", "Export failed" + "Try
   again", "This download has expired" + "Request again" (the states the 503 gate hides).
4. A Reception user (no key) sees no "More"; a Case Manager with `view.own` on another's lead sees no "More".
5. Keyboard only (Enter/Space opens, arrows move, Esc closes, focus returns), axe-core clean, 375/1024/1440.
Stop after 3 tries on any one test.

## 7. Size
About 300 lines: menu ~50, dialog ~120, api ~30, two page lines, browser test ~100. Over the row's 250 because the menu
is new (`challenge.md`).

## 8. Changes after the fresh challenge (challenge.md, "Fresh challenge of concept-addendum.md"; all 13 taken)
These override §2-§7 where they differ.
1. **Download (Blocker 1):** not a plain link (the staff API needs the Bearer header, `platform/session.ts:89`). The
   "Download" button fetches `…/exports/:id/download` with `staffToken()` and saves the blob, the pattern of
   `front-office/booking/calendar/agreement.tsx:85-93`. 410 → the expired state; 409 → the API's title; any other
   failure ("FILE_MISMATCH" 500 included) → "Could not download the export. Please try again."
2. **Test 1 (Major 2):** no route registers fake exporters on a running server, so test 1 stubs `exports/allowed` (200)
   and the POST (the QUEUED view) with Playwright `page.route`, and its name says "stubbed". The real API answers are
   tests 2 (503) and 4 (403); the real row is the API suite's (`check_pf26_person_export.ts`).
3. **503 by code (Major 3):** `NOT_AVAILABLE_YET` → "Not available yet"; `NOT_STARTED` → "Export failed" + "Try again";
   any other 503 → the API's title.
4. **Status line (Major 4):** `role="status"` so "Preparing…" turning into "Download…" or "Export failed" is announced.
5. Dialog focus returns to "More"; `MenuRoot modal={false}` as `MoveMenu` uses it.
6. No Reception role on main: test 4's no-key user is a Case Officer (the API test's own no-key user); j_34's
   "Reception" maps to it. Test 4's "view.own on another's lead" is dropped as tautological; the 404 stays the API suite's.
7. Seeded rows: under the firm's scope, a fresh person per run (rows cannot be deleted); the READY row's download is
   checked with a stored file, or the test asserts the line only, said in the test.
8. Dates: no firm date format on main; the sales module's own date label (`sales/time.ts`).
9. **Stuck QUEUED:** past `createdAt` + 30 min (the API's `STALE_MS`) the line shows "Export failed" + "Try again" and
   polling stops. The poll reads the list (`GET …/exports`, the same query as the line), every 5 s, only while the state
   is QUEUED and the workspace tab shows.
10. The Why is trimmed before the required check; API field errors come from `fields.reason`.
11. Possible match wording: "Possible match: <line>. That record is exported from its own lead." Nothing more.
12. **Size:** about 400-450 lines, not 300 (status line on two pages, fetch-and-save, code-mapped refusals, a 5-test
    browser check). One screen part; no split. The PR states it.
