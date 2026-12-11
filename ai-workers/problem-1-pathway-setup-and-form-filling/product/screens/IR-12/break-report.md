# IR-12 build: break report (exact head f219563e9fbd3fc6fa0e3c85c47ad9dfc5b9e7cb)

Breaker: a fresh agent that did not build the screen. Scope: concept BR-1 to BR-8 and §6 (the "What gets built" list). Items on the "Not built" line are not findings (a real HTTP 404 status, client error reports, the BR-8 demo link, the `/trust` link, moving every Content prefix).
How I ran it: an isolated copy `screens_ir12b` on :4443 (`PLATFORM_IDENTITY=local`, never :4400), Sample firms seeded and a local staff session made as `check_ir12_front_door_browser.ts` does, Playwright Chromium at 1440, 1024 (`720` and `320` stand in for 200 % zoom) and 400 px, axe WCAG 2.2 A/AA. Live AI off, US$0, no priced button. The web build served was the one made before the PR-body commit (it has no `referenceOf`, so it is this head's app code). The copy is stopped. Scripts are in the scratchpad, not the repository.
Note: during the pass the shared checkout moved on to 321216424b ("review round 1"). Findings 1, 2 and 3 are changed there **in source only** (not run in a browser here). The verdict is for f219563e9f.

## Findings

**1. Major: the error page's reference line prints secrets from the address (BR-7, "never … a message from the code"; a security point, Unconfirmed: no counsel).**
Steps: open `/_throw?token=SECRET123#frag` on a local copy.
Expected: a reference that people can safely quote to support.
Actual: `Reference: 2026-12-07 23:45:48 UTC · /_throw?token=SECRET123#frag (quote this to support)`. `ErrorPage` prints `at`, which is the tab's whole path (`workspace.tsx` TabBoundary → `error-page.tsx` line 18 at this head). If a client's signing page `/sign/<token>` or pay page `/money/pay/<token>` crashes (both are PUBLIC and render inside TabBoundary), the client is asked to send their single-use link token to support. On 321216424b, `referenceOf()` in `front-door/root.ts` removes this.

**2. Major: Cases and Clients do not use the one not-found body (BR-6: "Content's, Cases' and Clients' inner `*` use the same body with their own way back").**
At this head, `web/src/runtime/cases.tsx:89` and `runtime/clients.tsx:77` still show the old `<Notice title="Page not found">…Back to cases/clients</Notice>`. They have no address, no "It may have moved…" sentence and no `data-not-found`. The concept's touch list names both files, but this PR does not change either one. The browser check tests only Content's inner `*`, so it misses this. Fixed in source on 321216424b (its I1).

**3. Minor: the not-found page's tab title stays after you leave it (BR-6 tab title).**
Steps: signed out, open `/nope` and press Sign in. You land on `/home` and the browser tab still reads "Page not found · ExpatReady". `not-found-page.tsx`'s effect sets the title and never puts it back. On local `/_throw`, the not-found page draws first (while `/api/demo/status` is pending), so the error page then shows under the tab title "Page not found · ExpatReady". The error page never sets a title of its own. 321216424b resets the title on leaving (I2). The `/_throw` flash and the missing error-page title remain there.

**4. Minor: the front door can sit in a workspace tab as a "ghost" (BR-3: "has no workspace tab"; BR-5 m2).**
Steps: use a browser with no stored person (the P-484 (3) Configuration author, which is the default on every demo copy) and kept tabs `[/content, /]`, for example from before the move or from this route: `/content`, then Ctrl-click Program structure, then type `/zzz`, click "Go to the home page", then type `/structure`.
Expected: no tab for `/`.
Actual: the Content strip shows `["Immigration programs", "Programs"]` (or "ExpatReady"). Clicking that tab draws the marketing landing in the workspace. The strip then disappears, so the other open items are hidden until you type a Content address. The kept list keeps `{"path":"/"}`. `personAreaOf` treats `/` as public, but `load()`, `move()` and the kept-list filter (`workspace.tsx` ~105-138) do not leave it out the way they leave out `SIGN_LINK`. For a chosen Content person this holds: the `/` tab turns into `/content` and no second tab appears.

**5. Minor: `/_throw` breaks on purpose on a non-local copy when the demo status is not exactly 404 (concept Q2: "refused … on any other copy").**
`useDemoOn()` (`lib/api.ts:72`) checks `status !== 404`. When `/api/demo/status` was answered with 500, 502 or 403, `/_throw` showed the error page. Answered with 404, or with a network failure, it showed the not-found page (held). In production DEMO-OFF answers 404, so this happens only when the API is failing behind the load balancer (502/503). It is harmless, but the route is not refused there.

**6. Minor: the error page sends the Configuration author to the landing.**
With no stored person, a crash in Content (for example `/_throw` after `/content`) offers "Go to the home page" → `/` → the landing, not `/content`. The top-level not-found page does the same (`/content` → `/zzz` → "Go to the home page" → landing). This follows BR-1b as written (no person = signed out at `/`), but the author is taken out of the tool they were working in. Raised for the Lead to note; not a failure of a rule.

**7. Minor: `/content/` (trailing slash) opens Programs, but the "Immigration programs" menu item is not marked current and the tab title is "ExpatReady · Content", not "Immigration programs · …".** The menu match in `App.tsx` is `p === "/content"`, and `NavLink end`. `/content//` behaves the same way.

## What held
* BR-1 order, with no network wait: firm session → `/home`; the mark alone → `/home` (sign-in card, one `/session/refresh`); firm session plus unknown person → `/home`; mark plus unknown person → `/home`; console session (also with a Content person) → `/system/firms`; unknown person → `/sign-in?unknown=1`; Content person → `/content`; case person → `/cases`. A signed-in staff member never saw the landing in any run. The mark is cleared on 401 (`session.ts:148`) and on sign-out (`:99`, `:226`), so a stale mark does not lock a visitor out of the landing.
* The query is kept: `/?q=a&b=%2F` → `/content?q=a&b=%2F`. `/?q=x` and `/#door-notes` signed out stay on the landing. `/#…` for a Content person → `/content` (the hash is dropped, and the concept promises only the query).
* Back: `/pricing` → `/` → `/content`, then Back → `/pricing`, Forward → `/content`. The same for staff (`/home`). There was no loop between `/` and `/content` in any run, including a pushState to `/` with popstate inside Content.
* Kept tabs for a Content person: `[/content, /]` with `/` active gave one tab at `/content` and no ghost; `[/structure, /]` gave Structure plus Immigration programs and no duplicate.
* BR-3: the landing made zero `/api/` requests at 1440 and 400 px, and opened with every `/api/**` request aborted.
* BR-6: `/no-such`, `/CONTENT`, `/%63ontent`, `/contentx`, `/index.html` and a 3,000-character path with non-Latin text show the not-found page. There is no sideways scroll at 400, 720 or 320 px (`break-all`). "Go to your home" points to `/home` (staff), `/content` (Content person) and `/cases` (case person). `//` signed out shows the landing, and for a Content person goes to `/content`. `/c` and `/library/nope` show the not-found body inside Content.
* BR-7: there is no stack, no code message and no file name in the page HTML (only in the console). Reload and the home link come first and second in Tab order. The home link is right while signed in (`/content`, `/home`, `/cases`). Moving on clears the error.
* BR-4/BR-2: `check_ir12_root_links.ts` 24/24 and `check_ir12_claims.ts` 9/9 (run on the checkout). A grep of `api/src` found no email, link or redirect that sends anyone to `/` expecting Content (`publicLink` callers use `/invitation…` and `/settings/…`; `first-owner.ts:62` `link("/")` is only a check that a public address is set; firm hosts never serve `/`, `web-address/host.ts`).
* Keyboard and axe: no WCAG 2.2 A/AA violation on the landing (400 px), not-found (signed out, signed in, inside Content, 400 px long path) or error page. Every link on the landing is reachable by Tab, each with a visible ring. The footnote "1" is 4×13 px, which passes target-size under the inline exception. axe's best-practice `region` flag is on IR-2a's Sample ribbon, not IR-12.

Breaker: Changes f219563e9fbd3fc6fa0e3c85c47ad9dfc5b9e7cb
