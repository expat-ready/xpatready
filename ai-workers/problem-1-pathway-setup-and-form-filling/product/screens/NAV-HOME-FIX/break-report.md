# NAV-HOME-FIX (R1.80): break report

Round 1: PR #7525 at head `e079a7adc4eb18afab7009a7692cf2913082412a` (round 2 below). The breaker did not build this change.
Isolated copy `brk` on :4492 (`isolated.sh brk 4492 start --ttl 40 AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400.
Local sign-in `POST /api/platform/session/local` for user-R (Owner / Representative), user-O (Case officer) and user-F (Front office). The token went into sessionStorage `xr-staff-session`. Simulated Studio people were set with localStorage `xr-actor`.
Headless Chromium (`chromiumOptions`) at 390, 767, 768, 1024 and 1440 px. 200 % zoom was emulated as 720×450 and 512×384. US$0, live AI off, nothing saved.
Scripts and screenshots are scratch only and are not committed.

**Round 1 verdict (e079a7adc4): Changes.** The demo path works: the Owner on Sales or Studio clicks the logo and lands on /home.
Two Major findings remain. The Studio logo's target depends on the **simulated Studio person**, not on the **firm sign-in**, so the rule "a signed-in staff person's logo always opens /home" fails in both directions.

## Round 1 findings (full text: this file at `7e90bf2f94`)
- **M1 (Major):** signed in as a firm person, with the Studio's simulated person a firm person (user-R or user-O), the logo on /content opened /content, not /home. Cause: `App.tsx` keyed the logo on the simulated person (`casePerson`), not on the firm sign-in.
- **M2 (Major):** a Studio person with no firm sign-in (user-A or user-B) was sent by the logo to the "Sign in to your firm" card, and browser Back was the only way back. Same cause as M1.
- **m1 (Minor):** the logo was named "<area> home" (`components/frame.tsx:138`) but opened the firm's /home.
- **m2 (Minor):** one place has three names: "Work" in the firm menu, "Home" in Sales Elsewhere and "Staff home" in the Studio.
- **m3 (Minor):** at 390 and 767 px, Home, Clients and Cases sat inside `nav "Sales pages"`. On desktop, "Elsewhere" is a `<p>`.

## Round 1: what held
- **Sales signed in** (Owner, Case officer, Front office at 390–1440 px): the logo opens /home and Elsewhere shows Home, Clients and Cases.
- **Sales signed out, or with a bogus or ended token:** the logo is /front-office/leads and no Elsewhere links show.
- **Back after the logo:** returns to the page the logo was clicked on.
- **Work heading:** marked current only on /home, and exactly one visible copy at every width.
- **Keyboard:** Work has a 3 px focus ring and Enter opens /home.
- **200 % zoom** (720 and 512 CSS px): no horizontal scroll.
- **Case person on a Studio address with no token:** the logo is /content, with no flash of /home.

## Round 2: head `7e90bf2f94ed86dc94136e254814e71f5f58878d`
Copy `brk2` on :4502 (`AI_LIVE=off PLATFORM_IDENTITY=local`), Chrome headless; scratch scripts only. The PR's own `check_nav_home_fix_browser.ts` and DEMO-READY's `check_demo_ready_nav.ts` both exit 0 here.
**Verdict for this SHA: Approve.** M1 and M2 are fixed. m1 is fixed. m3 is fixed on phones. No new Blocker or Major.

### Re-tests
- **M1 fixed.** Firm sign-in plus simulated user-A, B, R, O or F on /content: the logo is `/home`, named "ExpatReady home", and a click lands on Home.
- **M2 fixed.** No sign-in, user-A or user-B: the logo is `/content`, named "Content home", and a click stays in the Studio.
- **Picker-made session** (no sign-in, user-A picks "Front office", so the picker signs in user-F and opens /home), then Back or reload /content: the logo is `/content`. This follows the rule that a picker session is not a firm sign-in (`useFirmFrame`). Picking user-A again ends the picker session and the logo stays `/content`.
- **Sign out from another tab:** the first tab's logo switches from `/home` to `/content` without a reload. The server refuses the old token (401).
- **Expired token:** the logo is `/content`. A token that runs out while the page is open switches the logo from `/home` to `/content` at expiry.
- **m1 fixed.** Every area names the logo by where it goes:
  - "ExpatReady home" → /home: Sales signed in; Studio signed in; firm frame on /home, /clients and /cases; signed-out /front-office/bookings and /home (both go to the firm sign-in, as before the PR).
  - "Sales home" → /front-office/leads: Sales signed out.
  - "Content home" → /content: Studio not signed in.
  - "Cases home" → /cases: the simulated Cases frame (user-O on /cases and /clients).
- **m3 fixed on phones (390 and 767 px).** `nav "Elsewhere"` holds only Home, Clients and Cases, and `nav "Sales pages"` holds no Elsewhere link. Tab order: Sales pages, then Home, Clients, Cases, then the page. No horizontal scroll at 390 or 767 px. At 768 px the row hides and the side menu shows the links.
- **Sales logo while the sign-in check loads** (`/api/platform/me` delayed 3 s):
  - Valid token: `/home` from first paint and never changes.
  - Refused token: `/home` during the wait, then `/front-office/leads` with no Elsewhere links.
  - `/me` answers 500, or the network fails: `/front-office/leads`.
- **Work heading:** the Tasks badge branch that was removed from `headLink` (`modules/platform/frame.tsx:114`) was dead code. The Tasks entry still draws its own badge (`frame.tsx:102`).

### Findings (round 2)
#### r2-m1 (Minor, carried over from m3): at 768 px and wider, Home, Clients and Cases are still inside `nav "Sales"`
- At 768 px the accessibility tree lists `navigation "Sales"` with Leads … Lead assignment, Home, Clients, Cases.
- "Elsewhere" is still a `<p>` (`sales-frame.tsx:65`), so a screen reader announces the three links as Sales pages.
- The PR's check is written for this layout: it looks for the links in `nav[aria-label="Sales"]` at 1440 px.
- Not on the demo path, so it does not block.

#### r2-m2 (Minor, not new): a Studio address held by a picker-made staff person loops back to itself
- Steps: no sign-in; in "Acting as", choose "Front office" (user-F). The picker signs in and opens /home. Then Back to /content.
- Actual:
  - The page says "This page is for the configuration people", and its link says "Open your cases" (/cases).
  - The logo is `/content`, so a click reloads the same page.
  - The person's own home (`simulated-people.ts:44`, `homeOf` = `/home`) is not offered.
- Before the PR, the logo also went to `/content` for this person (`casePerson`). The picker shows only on a local copy.
- Screenshot: scratch `picker-F-content.png`.

#### r2-m3 (Minor): the Studio logo trusts a stored token without checking it
- `App.tsx:149` uses `!!staffToken && !pickerMade(...)`. A refused or ended token that is still live locally gives the logo `/home` → "Sign in to your firm".
- Repro: put a token the server refuses in `xr-staff-session`, with `expiresAt` in the future, then open /content.
- Sales corrects itself once `/me` answers, but the Studio makes no staff call, so it never corrects.
- Low impact: the person was signed in to the firm, so the sign-in card is a fair place to land. A sign-out from another tab already updates the logo, as shown above.

### Not counted (outside this diff)
- Firm sign-in as the Owner, then choose "Front office" in the picker: the picker replaces the Owner's session with user-F's and the page stays on /content. Choosing user-A next ends that session, so the Owner is signed out.
- This is SE-2 picker behaviour that this PR does not touch, so it is recorded only.
- The m2 wording (the same place called "Work", "Home" and "Staff home") is unchanged (`App.tsx:181`, `sales-frame.tsx:33`), per the Lead's 10:3x ruling.
