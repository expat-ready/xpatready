# Break report: R1.62 PF-4ps (b3), round 1 (client portal Home and Case page)

PR #5491 (draft), branch `claude/funny-albattani-jhev3f`, commit 5744c49055b98688b210e566c7b1a3d56e421395. Scope: concept §4 "Home", "Case page", BR-1, BR-2, BR-7, BR-8 (PF-4ps = the client portal shell and the staff Portal access panel; R1.62 = "a client signs in and sees only their own cases and the progress stream with 'last update'"). Not built (§6b) is not a finding.

**How tested.** Isolated copy `brb3` on :4485 (`AI_LIVE=off PLATFORM_IDENTITY=local`, US$0), stopped at the end. Sample fixture as `tests/check_pf4ps_portal_home_browser.ts`: Clients A (3 cases, one closed, one with a hostile title), B (2 cases), D (no case) of sample-firm, C of sample-solo; invite, activate, "Tell the client" through the APIs. Playwright with Chromium.
**Bundle pinning.** During the run another session edited `case-page.tsx` and `home-page.tsx` in the shared working tree (uncommitted) and rebuilt the shared `web/dist`. So every browser result below comes from a bundle built from `git archive 5744c49` (hash `index-C9PvgjWp.js`), served through Playwright routing. API results are unaffected.

## Findings

**Major 1: a client paused mid-session gets "We couldn't load this. Try again." over and over, never "Your access is paused" (BR-6, concept §4 States).**
Steps: Client B signs in and stays on Home. The Owner sends `POST /api/platform/clients/<B>/portal/suspend {reason}`. B clicks a case card.
Expected: the Paused page in the server's words ("Your access to the portal is paused. Contact your firm.").
Actual: the Case page shows h1 "We couldn't load this" and "We couldn't load this. Try again." **Try again** gives the same page again, and 8 s later it is unchanged. Clicking "← Your cases" draws Home with both sections as "We couldn't load this. Try again." Only a full reload shows "Your access is paused".
Cause: `/api/portal/cases`, `/cases/:id` and `/stream` answer 401 `CLIENT_PAUSED`. `portalApi` keeps the token (KEEPS_SESSION), and b3's reads send every non-404 refusal to `ReadFailed`, which shows only `loadFailed`/`noAnswer` and drops the code. The gate's `/me` is not read again on Home→Case navigation, because PortalGate stays mounted across the two routes. Files: `web/src/modules/portal/case-page.tsx:37-39`, `home-page.tsx:76-81,142,155`. `FIRM_NOT_AVAILABLE` (also in KEEPS_SESSION) takes the same path by code reading; not walked. Revoke mid-session works (the closed-account words show), because a non-kept 401 ends the session.

**Minor 1: some portal addresses under `cases` open the staff Studio shell instead of "We can't find that case" (BR-1 "malformed", BR-2).**
Steps: signed in as Client A, open `/portal/sample-firm/cases`, `/portal/sample-firm/cases/`, `/portal/sample-firm/cases/x/y`, or `/portal/sample-firm/cases/%2E`. The browser normalises `%2E` to `/cases/`.
Expected: the Not found page (or Home).
Actual: page titled "ExpatReady · Content" with the demo staff shell ("Prototype · demo workspace", "Acting as" persona list). It calls staff APIs (`/api/runs`, `/api/session` 200; `/api/draft`, `/api/review-queue` 500). No client data appears. `routes.tsx:15-16` has no catch-all under `/portal/:firmKey/`. `/portal/<firm>/nope` (from b2) behaves the same way.

**Minor 2: a malformed percent-escape in the case id gives a blank page.**
Steps: open `/portal/sample-firm/cases/%E0%A4%A`.
Expected: "We can't find that case" (BR-1; BR-6 "never a blank page").
Actual: empty page, `pageerror: URIError: URI malformed`, no API call. Cause: the shared workspace tab code `web/src/components/workspace.tsx:56` (`guess` → `decodeURIComponent`) also runs on portal paths. Not a file in this PR, but this PR's route exposes it.

**Minor 3: after a successful "Try again", keyboard focus lands on `<body>`.**
Steps: abort `/api/portal/cases` (or `/stream`) once, load Home, Tab to **Try again**, press Enter.
Expected: focus moves to the section heading or another named point (§4 "focus to it on each page or state change").
Actual: `document.activeElement` is BODY, because the button unmounts and a screen-reader user loses their place. `/me`'s retry (from b2) does return focus to the h1. Code: `home-page.tsx:76-81`.

**Minor 4: the Case page's "Opened"/"Closed" day uses the device's zone, but update days use the firm's zone (BR-7 spirit).**
Steps: set a case's `created_at` to 2026-03-10 23:30 America/Toronto (the firm's zone), then open its Case page with the browser zone set to Asia/Tokyo.
Actual: "Opened 11 Mar 2026". The same page's update at 23:59 firm time reads "10 Mar 2026". In Toronto or Honolulu it reads 10 Mar. Code: `home-page.tsx:61` (`instantWords`, which its comment says is deliberate because the cases read carries no firm-zone day). The concept's "opened/closed date" names no zone. The tech lead should choose; recommend the firm's zone, as the client sees it beside the firm's update days.

**Nit 1:** after a portal visit, the staff workspace keeps the portal path with the case UUID (not the number) in sessionStorage `xr.workspace.v1:local` (`{"path":"/portal/sample-firm/cases/<uuid>","title":"Sign in"}`), and it outlives portal sign-out in that tab. Cause: `workspace.tsx`, outside this PR. BR-2 says the planes never mix.
**Nit 2:** a case id of about 20,000 characters makes the server answer 431 to the HTML request ("This page isn't working"). This is a server header limit, outside the PR. A 5,000-character id draws Not found correctly.
**Nit 3:** `case-page.tsx:49` hard-codes "Stage" and "Not shown yet" outside the copy object (§5: words in copy). The back link reads "← Your cases", so screen readers announce the arrow.

## What held
* **BR-1 by address (API and UI).** These ids got 404 "No such case." with the identical Not found page and the same tab title "Your case · <firm>": Client B's id (also uppercase), another firm's id, `abc`, `{uuid}`, no-dash UUID, `uuid%20`, `%00`, `..%2F..%2Fme`, `..%252Fme`, a 5,000-character id, SQL text, emoji, and an encoded `<script>`. The page took nothing from the address, and the case stream was not read for a wrong id. The client's own id works uppercase and with a trailing slash. Raw `/cases/../me` is normalised by the client to `/me`; the SPA always encodes the id.
* **No leak of Client B's number.** It is in no `/api/portal/*` answer and on no page, tab title or aria tree. An update on A's record tagged with B's case reads "General". B's own update never reaches A. A sample-solo session on sample-firm addresses is ended on the server too (`/me` 401 afterwards) and shows Sign in.
* **Sign-out then Back.** `["portal"]` is emptied (`data-portal-answers=0`). Back stays on Sign in, then about:blank, and no case number shows. Staff token on `/api/portal/cases|stream` gets 401; client token on the staff "Tell the client" API gets 401. The stream answers `Cache-Control: no-store`.
* **Hostile text is plain text.** `<img onerror>`, `<script>`, and `<b>` in updates and in a case title did not run (no dialog, no `img`/`script` in `main`). The server refuses bidi-control characters (422). Arabic and Japanese show with `dir=auto`. A 2,000-character single word, a 40-line update and 400 words each fold with "Show all", with no sideways scroll at 375, 512 (about 200 % zoom at 1024) or 320 px.
* **BR-7.** "Last update" is the newest delivered update. An update at 23:59 firm time shows the firm's day in every device zone. "No updates from <firm> yet." appears with no date line.
* **Loading, empty, error.** Loading shows skeletons with no early "No cases" or "No updates". Empty (Client D) shows "Your firm hasn't opened a case for you yet." Network failure on `/cases`, `/stream` or `/me` shows "We couldn't reach the portal…" with **Try again**, which recovers. A 500 on the case read or the case stream shows its error in place.
* **Many.** 63 cases and 30 more updates: Home makes 3 reads (`me`, `cases`, `stream`), settles in about 0.5 s, shows 20 updates (the cap), and does not scroll sideways at 375.
* **Keyboard and screen reader.** On Home, Tab from h1 goes to the cards, then "Show all"; the focus ring is visible (`ring` 2 px). Enter opens a case and focus is on its h1; browser Back puts focus on Home's h1. Each card's link name is "title Open number · Stage". axe WCAG 2.2 A/AA found 0 violations at 375 on Home, an open case, a closed case and Not found.

Verdict: Fail 5744c49055b98688b210e566c7b1a3d56e421395
