# NAV-HOME-FIX (R1.80): break report

PR #7525 at head `e079a7adc4eb18afab7009a7692cf2913082412a`. The breaker did not build this change.
Isolated copy `brk` on :4492 (`isolated.sh brk 4492 start --ttl 40 AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400.
Local sign-in `POST /api/platform/session/local` for user-R (Owner / Representative), user-O (Case officer) and user-F (Front office). The token went into sessionStorage `xr-staff-session`. Simulated Studio people were set with localStorage `xr-actor`.
Headless Chromium (`chromiumOptions`) at 390, 767, 768, 1024 and 1440 px. 200 % zoom was emulated as 720×450 and 512×384. US$0, live AI off, nothing saved.
Scripts and screenshots are scratch only and are not committed.

**Verdict for this SHA: Changes.** The demo path works: the Owner on Sales or Studio clicks the logo and lands on /home.
Two Major findings remain. The Studio logo's target depends on the **simulated Studio person**, not on the **firm sign-in**, so the rule "a signed-in staff person's logo always opens /home" fails in both directions.

## Findings

### M1 (Major): a signed-in staff person on a Studio address gets a logo that loops to the same page, not /home
- Steps: sign in as the Owner (staff token). Set the Studio's simulated person to a firm person, for example "Representative" (user-R) or "Case officer" (user-O), using the header's "Acting as" picker or `localStorage xr-actor`. Open `/content`.
- Expected: the logo opens /home. The rule: "for a signed-in staff person the product logo always opens /home, from every area".
- Actual: the logo's href is `/content` and its name is "Content home". The page shows "This page is for the configuration people". Clicking the logo reloads that same page. The result is the same on a fresh load and after a client-side navigation from /home, for both user-R and user-O.
- Cause: `web/src/App.tsx:123` sets `casePerson` from the simulated actor (`session.data.actor.area`). `App.tsx:155` then uses `home={casePerson ? "/content" : "/home"}`. The firm session (`useStaffToken`) is never checked.
- DEMO-READY's check passes only because the default simulated person is the Configuration author (user-A).
- Screenshot: `tok-actor-user-R-content.png`.

### M2 (Major): a Studio person who is not signed in to a firm is sent by the logo to a firm sign-in card, with no way back except browser Back
- Steps: no staff token, `xr-actor` = user-A (Configuration author) or user-B (Approver). Open `/content` and click the logo.
- Expected: either a Studio home that this person can use (before the PR, `/content`; `simulated-people.ts:44` `homeOf` also gives `/content` for Studio people), or /home only when a firm session exists. The rule covers signed-in staff only.
- Actual: the logo opens `/home`, and that page shows "Sign in to your firm / These pages are for your firm's staff".
  - The header on that page has no Studio link, and the logo there points to /home again.
  - The crumb is "Work › Home".
  - Browser Back is the only way back to the Studio.
- Same cause as M1: `App.tsx:155` (`casePerson` false → `/home`).
- Not new: the Studio's existing "Elsewhere › Staff home" link (`App.tsx:176`) already led here. The change is that the logo, which is the Studio's own home control, now does too.
- Screenshot: `sim-user-A.png`.
- Suggested condition (for the builder to decide): `home={staffToken && !casePerson ? "/home" : "/content"}`, or `/home` whenever a staff token exists.

### m1 (Minor): screen-reader name of the logo no longer matches where it goes
- The logo's accessible name is `${title} home` (`web/src/components/frame.tsx:138`). On Sales it is "Sales home" and on Studio "Content home", but both now open the firm's /home.
- On /front-office/pipeline, the screen-reader link list has "Sales home → /home" and "Home → /home": two names for one destination, and one of them suggests the Sales start page.

### m2 (Minor): the same place has three names
- The firm side menu calls /home "Work". There is no link named "Home" any more: the ARIA tree's Work group is `link "Work" /home, Tasks, Leads …`.
- The Sales "Elsewhere" group calls it "Home" (`sales-frame.tsx:33`).
- The Studio calls it "Staff home" (`App.tsx:176`).
- The page's own h1 is "Home". A screen-reader user who searches the staff menu for "Home" finds nothing. Someone who moves from Sales to the firm frame has to learn that "Work" means the Home they just clicked.

### m3 (Minor): at 390 and 767 px, Home, Clients and Cases are mixed into the "Sales pages" row
- Steps: open `/front-office/leads` at 390 px.
- Home, Clients and Cases follow "Lead assignment" on the same wrapped line, with no "Elsewhere" label or separator.
- They sit inside `nav aria-label="Sales pages"` (`sales-frame.tsx:97`), so assistive technology announces them as Sales pages.
- On the desktop menu, "Elsewhere" is a `<p>` (`sales-frame.tsx:65`), not a heading or group. That matches the existing "Settings" label style, so it is noted only.
- Screenshot: `owner-390-_front_office_leads.png`.

## What held
- **Sales, signed in** (Owner, Case officer and Front office at 390, 767, 768, 1024 and 1440 px), on /front-office/leads, /front-office/pipeline and /front-office/settings/web-form:
  - The logo's href is `/home` and a click lands on /home.
  - "Elsewhere: Home, Clients, Cases" shows 3 visible links out of 6 rendered: the side menu from 768 px up, the rows at 767 px and below.
- **Sales, signed out** (/front-office/leads and /front-office/pipeline): the logo is `/front-office/leads` and no Elsewhere links show.
- **Session ending on Sales:**
  - Bogus token: the logo falls back to /front-office/leads, the sign-in card shows and there are no Elsewhere links.
  - Session ended by a newer sign-in, then a menu click: same result.
  - Sign out: same result.
- **Studio, Owner with the default simulated person** (all widths, /content and /library/fields): the logo is /home. Back after the logo returns to /content.
- **Back after the logo from /front-office/pipeline:** returns to Pipeline with its heading.
- **Work heading active state:**
  - /home and /home?tab=x: `aria-current="page"` and highlighted.
  - /tasks, /clients and other entries: not active.
  - /home/ (trailing slash) is not marked. NavLink `end` behaves the same way it did on the old Home entry, so this is not new.
- **Narrow rows below 768 px:** "Work" is the row's heading link, visible at 390 and 767 px. The side-menu copy is visible from 768 px. Exactly one copy of each is visible at every width.
- **Keyboard:**
  - Firm frame Tab order: logo, Find, bell, Help, Sign out, Work.
  - Work shows a 3 px ring when focused (`box-shadow … 0 0 0 3px`).
  - Enter opens /home.
  - On Sales, Tab reaches Elsewhere › Home after the Sales entries, and Enter opens /home.
- **200 % zoom** (720 and 512 CSS px) on /home, /front-office/leads and /content: no horizontal scroll (scrollWidth equals the viewport). The Work link and the Elsewhere links are reachable.
- **Tasks count badge:** checked by reading the code only, because the copy's 40-minute timer ran out before the live check. The badge is drawn by the Tasks entry (`account-sections.ts:10`, `frame.tsx:102`), which is still listed. The Home entry has no count, so the badge branch in `headLink` (`frame.tsx:114`) is never used and nothing is lost.
- **Case person on a Studio address without a staff token** (user-O, user-R, user-F, user-P): the logo stays `/content` from first paint, with no flash of /home. The "This page is for the configuration people" notice offers "Open your cases". This behaviour is not new.

Note: /front-office/bookings is a firm-frame area. Signed out, its logo opens /home ("Your firm home"). That was already the case before this PR and is not a finding.
