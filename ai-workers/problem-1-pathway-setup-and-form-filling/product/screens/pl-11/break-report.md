# PL-11 break report, round 1 (screens), WCAG 2.2 AA pass and /accessibility statement

Head: `657947e0e024e7741211e24337347169e5c22ef7` (branch claude/jolly-thompson-1arfve). Isolated copy `break_pl11` on :4459 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped at the end. US$0, no model call.
Scope: the PR's "What gets built": the check `tests/check_pl11_a11y.ts`, the statement page, its route and the footer link. A defect on a listed page counts here only when it is a WCAG 2.2 A/AA failure that the check says it covers but misses.

Baseline: `check_pl11_a11y.ts 4459 xr_studio_break_pl11` gave **154/154 passed, exit 0** (same as the PR). axe printed no minor or moderate notes either.

## Findings

### M1 (Major). The check runs only in light mode, so it misses a serious contrast failure on the case screen (1.4.3)
* Steps: open `/cases/:id` as the case officer in a browser whose OS asks for dark mode (`colorScheme: "dark"`, no stored choice; `web/index.html:8` follows `prefers-color-scheme`). Run the check's own axe pass (same TAGS).
* Expected: 0 serious, as the done-when says for "every demo-script screen at both widths", and as the statement's "We aim for WCAG 2.2 AA" implies.
* Actual: `serious color-contrast`: the case index's current link "Overview" (`a[data-case-index-link="overview"]`, `bg-primary/10 text-primary`) is **1.39:1** at 1440 px and 1.56:1 at 375 px (#113c5e on #142331, 13 px). In dark mode `--color-primary` is a 22 % tint (`rgba(6,148,255,0.22)`), so the text can barely be seen (screenshot taken: the word is almost invisible). Source: `web/src/runtime/case-index.tsx:88`.
* Why the check passes: every context is made with `colorScheme: "light"` (`tests/check_pl11_a11y.ts:220`), and nothing sets `xr-theme`. Dark mode is not one of the statement's known exceptions.
* The other 13 listed pages (staff, client and portal) and the statement showed 0 axe issues in dark mode at both widths. The defect is older than this PR, but the PR's claim that the pass is complete does not hold without it.

### m1 (Minor). The dialogs and menus on the listed pages are never opened, and one of them breaks the "0 serious" claim
* Pipeline › a card's "Move to…" opened with Enter, then axe: `serious aria-hidden-focus` (10 nodes: header "Sales home", Find, Notifications, the views and source filters, the board) at 1440 and 375 px. The cause is the Radix modal menu's hide-others (`modules/front-office/sales/prospect-actions.tsx:71-72`). While the menu was open, Tab stayed inside it (12 Tabs, focus stayed on "Engaged"/"Qualified"), and Escape gave focus back to its button. So people are barely affected, and this is mostly an axe flag. The check measures each page only as it loads, so it cannot see this.
* Case › "Case team", closed with Escape or its close button: focus goes to `<body>` and the next Tab starts again at "Cases home" (2.4.3 focus order) at 1440, 375 and 320 px. The dialog is mounted only while open, with `open` always true (`runtime/team.tsx:75,95`), so Radix has no trigger to give focus back to. The cost is small: the button is about stop 15. Every other dialog I opened gave focus back correctly.

### m2 (Minor). Following "Accessibility" from a footer opens the statement at the bottom, not the top
* Steps: at 375 px on `/pricing`, focus the footer link "Accessibility" and press Enter.
* Expected: the statement opens at its top, with its h1 in view.
* Actual: scrollY is 727 (the page's maximum) and the h1 is 557 px above the viewport. From `/legal/terms` it is 631 and from `/status` 245. At 1440 px it is 147 (the h1 is cut). Focus is on `<body>`. Other pages have this too, but the security overview page fixes it with `window.scrollTo(0, 0)` and the statement page does not (`statement-page.tsx:13`).
* Deep link `/accessibility?from=x#a11y-known`: the page draws but does not scroll to "Known exceptions" (scrollY stays 0). Minor.

### m3 (Minor). The check has paths that pass without testing anything
* `if (await sendCode.count())` (`check_pl11_a11y.ts:349`): if the link's "Send me a code" button were renamed, the code page's axe pass, its walk and its A4 paste check would all be skipped, and no line would fail. `if (portalCase)` (`:377`) does the same for the portal case page.
* `h1()` with no name (`:226`) accepts any h1. A "not found" or "not allowed" page would be checked in place of the real screen. Only 4 pages pin the h1's name.
* The link's consent card (the first screen after the code) is never opened. Consent is posted through the API instead (`:360`), so a client page the statement says is checked is never axed or walked.
* A3's "visible" test is `width > 0 && height > 0` (`:87`). A 1 px clipped `sr-only` control that takes focus counts as visible. A2 uses `elementFromPoint`, which ignores a covering element with `pointer-events:none` (the toaster's container has that style). Neither hole produced a failure on this run.
* A4 sends a synthetic paste and checks only `defaultPrevented`. It never checks that the pasted value stays in the field.

### m4 (Minor). The statement cannot be reached from some public pages
* `/trust`, `/trust/security` and `/sign-up/verify` have no public footer, so they have no link to `/accessibility`. Yet the statement names Trust as one of the public pages it checked. Every page with the footer (Pricing, Sign up, the 3 legal pages, Status, the front door, `/`, not found) has the link, and it opens in the same tab.

## What held
* Statement, light and dark, at 1440, 640x450 (200 %), 320x640 and 320x256 (400 %): axe found 0 issues. No horizontal scroll (scrollWidth equals the viewport). It also passed with WCAG 1.4.12 text spacing.
* Statement as a signed-in Owner, as a client actor (`user-P`) and with no session: the same page, with no staff controls. The title is "Accessibility statement · ExpatReady". `/accessibility/` and `/Accessibility` both open it. Back goes to `/pricing` and Forward returns.
* Screen-reader tree: banner, main, "Path" nav, an article named by its h1, 4 named regions with h2s, a "Site" nav, and every link named. Keyboard: 8 stops, each with a visible 2 px outline, in a sensible order. No trap.
* A focused control is never hidden (2.4.11). I checked this beyond the check's forward walk: a Shift+Tab walk from the page end on all 9 staff, case and set-up pages at 1440 and 375 px, plus forward and back at 320x256 and 720x450 on the case, questionnaire, Home, prospect and statement pages. I also checked with the workspace strip shown (2 open tabs) and inside 8 dialogs or panels (Help, Notifications, Run a check, Log a call, Withdraw, Revoke, Case team, Fill from documents). No stop was 50 % or more covered. Focus never left an open dialog.
* Reflow at 320 px on all 16 listed pages, signed in where needed: no horizontal scroll. The staff menu at 375 px shows as inline links, not a drawer, so there is no menu to hide focus.
* The signing page, beyond what the check covers: the code step and the "Agree to sign electronically" step both had 0 axe issues and no hidden focus at 375 and 1440 px.
* The link's code field takes "123 456": spaces are allowed and it has no maxLength (`runtime/link-page.tsx:109`).
* A6, the built-in mutation, fails as it should. The IR-13 footer list change is one line.

Verdict: Changes 657947e0e024e7741211e24337347169e5c22ef7
M1 (Major): in dark mode (the OS default for many people) the case index's current link "Overview" has 1.39:1 contrast. That is a serious WCAG 1.4.3 failure on a demo screen, and the check misses it because it pins `colorScheme: "light"` (`check_pl11_a11y.ts:220`).

## Round 2 (head `404b01ecc141cc1a28ef2dcef15722e110d30246`)
Read only `git diff 657947e0..404b01ec` and the PR body's "Review round 1, breaker" answers. Isolated copy `break_pl11` on :4459 (AI_LIVE=off), stopped at the end. US$0. Baseline: `check_pl11_a11y.ts 4459 xr_studio_break_pl11` gave **249/249 passed, exit 0**, including 50 dark-theme axe lines (25 pages x 2 widths).

### m5 (Minor). In dark mode, keyboard focus on the case index links cannot be seen (2.4.7 Focus Visible, AA). The dark pass cannot see this.
* Steps: `/cases/:id` as the case officer, `colorScheme: "dark"`, Tab onto "Overview" (the current link) or onto any other case index link. Read the computed style and take a screenshot.
* Expected: a visible focus indicator, as in light mode (a faint ring, about 1.5:1).
* Actual: `outline: none`, and the only cue is `focus-visible:ring-primary/40`. In dark mode `--color-primary` is itself a 22 % tint (`tokens.css:167`), so the 3 px ring is 8.8 % blue: about **1.15:1** against the strip (#182634). In the screenshot the focused "Overview" looks the same as when it is not focused. Source: `web/src/runtime/case-index.tsx:87`, the line next to the M1 fix. The same `ring-primary/<n>` pattern is used in 7 other places, including the Back link on every page that has one (`components/frame.tsx:72`) and two links on the case page (`runtime/cases.tsx:536,549`).
* Why the check misses it: axe does not test whether focus can be seen, and A3's "visible" test only checks for a box with a size. The issue is older than this PR. It is not in the done-when list (axe, 2.4.11, 2.5.8, 3.3.8). It is reported because the PR now claims a dark-mode pass, and the statement says "We aim for WCAG 2.2 AA".
* Related nit (1.4.1 Use of Color): in dark mode the current link stands out from its neighbours by colour only. Its background tint works out to 2 % (`bg-primary/10` of a 22 % colour), and its text is 1.34:1 against the other links' muted text (light mode: 1.16:1, with a visible 10 % tint). Screen readers get `aria-current`. Listed, not scored.

### n1 (nit). The statement's own footer link does not scroll to the top
* On `/accessibility`, scrolled to the bottom (375 px), pressing the footer's "Accessibility" link changes nothing: scrollY stays 727 (the maximum). The effect runs only on mount (`statement-page.tsx:13-19`, `[]` deps), and the route does not remount. This is the m2 symptom in one edge case. It does not affect reaching the statement from any other page.

### What held (round 2)
* **M1 fixed.** The current link is `text-text-link`: rgb(5,78,156) in light mode and rgb(42,161,255) in dark, at 1440 and 375 px. axe on the index is clean in all of these states: at rest, hover (`hover:bg-text/5`), keyboard focus, and after clicking another section, which moves `aria-current`. Mutation: in the live page I swapped the class back to `text-primary`. axe then gives `serious color-contrast` in dark mode and nothing in light mode, so the old defect is caught only by the new pass, as claimed.
* **The dark pass really evaluates dark styles.** Setting `data-theme="dark"` changes the computed colours: `index.html` and `tokens.css` key dark mode only on that attribute, nothing uses `prefers-color-scheme` in CSS, and the only JS that reads the theme is the toggle's icon. I also ran dark axe on pages and states the check does not open: `/c/:id` overview and Forms tab for two other combinations, where the "Next" sign's `text-primary` in `setup-strip.tsx:23` and `before-forms.tsx:16` would fail in dark mode if drawn; `/programs`; `/home`; the Case team dialog open; and the same dialog with a refused save showing its field error. All 0 serious or critical. I found no other serious dark-mode axe issue.
* **m1 fixed (Case team focus return).** I tested as the firm admin (`user-R`), opening with the keyboard. Escape, the footer "Close" button (keyboard and mouse) and the header X button all put focus back on "Case team", and the next Tab goes on to the next control. Saves never close the dialog: Assign and Change keep it open (`team.tsx:89-91`, `onDone` only resets fields). So "a save that closes" does not exist. After a successful Assign, its button is gone and focus moves to the dialog itself, still inside it. A refused save ("Say why the representative changes", 400) keeps focus on the submit button with the error under its field. Closing after either save also returned focus to "Case team".
* **m2 fixed (statement scroll).** From the footer at 375 px: scrollY 0, h1 at 170 px. `#a11y-known` scrolls there, and the section starts at 163 px, below the 56 px sticky header. `#%61%31%31%79-known` (percent-encoded) works too. A malformed `#%E0%A4%A` (decode throws, caught), `#nope`, an empty `#` and `#<img src=x onerror=alert(1)>` all open at the top, with no script run and no page error. `#a11y-h` puts the h1 at 72 px, below the header. Back from `/legal/terms` restores the earlier position (611) instead of forcing the top, and forward then back gives the same. A hash set inside the page and an SPA push to `/accessibility#a11y-known` both scroll correctly.
* **m3 fixed as answered.** The page list fails if any page is skipped. The `sendCode` and `portalCase` paths are now FAIL lines, not silent skips. The 3 signing steps are walked.
* m1's Pipeline "Move to…" `aria-hidden-focus` and m4 (pages without a public footer) are answered as follow-ups, outside the touch list. Accepted; not counted again.

Verdict: Approve 404b01ecc141cc1a28ef2dcef15722e110d30246
No Blocker or Major. m5 (invisible focus ring in dark mode) is Minor and older than this PR: it suits the follow-up row the PR proposes for shared focus styles.
