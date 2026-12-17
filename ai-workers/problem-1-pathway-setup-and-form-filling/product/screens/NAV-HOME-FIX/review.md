# NAV-HOME-FIX (R1.80, staff navigation): review, round 1

PR #7525, branch claude/nifty-hamilton-d2jhlk, head e079a7adc4eb18afab7009a7692cf2913082412a, whole diff against origin/main.
Reviewer: fresh context, did not build it. Isolated copy :4491 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400. US$0.

**2 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes). Fix PR: fixes the root cause (each frame's `home`), not a symptom.

## Runs on this head
* `check_demo_ready_nav.ts 4491`: 0 misses, exit 0 (logo → /home from Home, Prospects, Bookings, Leads, Clients, Cases, Studio, Settings; "Work" heading a link to /home). Exit 1 on main was not re-run here (PR body: exit 1, 9 misses on 43eeac77e8). The case page was not walked: the fresh copy's /cases has no case link (the check says INFO).
* `check_adopt05_nav_shell_browser.ts`: 43/43, BR-1 `dupes:[]` at 1024 and 375 px, so /home appears once. `check_adopt03_error_boundary_browser.ts`: 88/88.
* My own walk, Owner (user-R), 390 and 1440 px, /home /tasks /clients /cases /front-office/leads /front-office/pipeline /content /platform/settings: logo href /home on all 8; axe WCAG 2.2 A/AA clean on all 16; no sideways scroll; no console or page error.
* "Work" heading: one link per width (`a[data-nav-group-home]`, `data-account-section="/home"`); on /home `aria-current="page"` and the highlight, elsewhere neither; Tab reaches it (6th stop at 390, 5th at 1440) with the 3 px focus ring, Enter opens /home; accessible name "Work" inside landmark "Work" (1440) / "Work sections" (390).
* Sales "Elsewhere": Home, Clients, Cases in the side column (1440) and in the link row (390, wraps, no scroll).
* Signed out: /front-office/leads logo → /front-office/leads (sign-in card), kept as the rule says; /home shows the sign-in card.

## Findings
1. **Important** — link name says the wrong place (bug class: accessible name mismatch; WCAG 2.4.4 Link Purpose). `web/src/components/frame.tsx:138` names the logo `${title} home`, so after this PR a signed-in person's logo is announced "Sales home" (`sales-frame.tsx:87`) and "Content home" (`App.tsx:155`) but opens the firm's Home (/home). Before the PR the name matched the place. A screen-reader user hears one place and lands on another. Fix: one line in `components/frame.tsx:138`, e.g. `aria-label={home === "/home" ? "Your firm home" : \`${title} home\`}` (the words the firm frame already uses signed out), or a `homeLabel` prop. The name still ends in " home", so DEMO-READY's locator still matches. `components/frame.tsx` is outside the brief's five files: ask the tech lead on the PR before you touch it.
2. **Important** — a Done-when claim no test proves (bug class: test proves nothing). PR body: "Leads pages reach Home, Clients and Cases". DEMO-READY's Leads/Pipeline row passes on `links to /home on the page > 0` (`check_demo_ready_nav.ts:62-63`), and the logo alone is such a link now. Delete both `ELSEWHERE` maps (`sales-frame.tsx:66, 97`) and every check still passes; nothing names Clients or Cases. Fix: assert `[data-elsewhere-link]` = /home, /clients, /cases visible on /front-office/leads at 390 and 1440 px, and that clicking Cases opens /cases, in an existing Sales frame suite (FO-9s or the BK-3 frame check) or a new check. Do not change `check_demo_ready_nav.ts`. Ask the tech lead which file, since it is outside the brief's Touches.
3. **Nit** — dead branch (bug class: unreachable code). `modules/platform/frame.tsx:114` draws `<TasksCount>` on the heading when `e.count === "tasks-badge"`. Only Tasks has that count, and Tasks is never the group's home entry, so no badge can land on "Work" today. Either drop it or keep it with a comment that it follows the entry.
4. **Nit** — first-paint flash (bug class: loading state). `sales-frame.tsx:87` keys on `who` (`me.data`), so while `useMe()` loads a signed-in person's logo points to /front-office/leads for a moment. The check waits 1.5 s, so it does not see this. Keying on `token || who` would hold /home from the first paint. Small; leave it if the Lead prefers.

## Things I checked and did not raise
* who vs token: `who` drives `home`, `workspace` and `menu` together, so a refused or expired token falls back to the signed-out home with the sign-in card. Consistent.
* Studio with no case person: `casePerson = !!me && me.area !== "studio"`, so no session → /home. On staging, Studio is a staff area: /home shows the sign-in card, and RouteBoundary's "Go to your home" (`components/frame.tsx:155`) → /home is sensible (ADOPT-03 88/88). A case person keeps /content plus the "not your page" notice, as the brief says.
* Tests that clicked a link named "Home": I grepped `tests/` and `acceptance/` and none is left besides the 7 changed. "Content home" locators (`check_ir1_recording_browser.ts:77,225`, `check_demo_menu_browser.ts:47`) match by name only and still find the logo. If finding 1 renames it to "Your firm home", those three locators must follow.
* Specs that expect Studio's home to be /content: only ADOPT-03:69, which the PR changes.

## D1–D20 (this change only)
D1 task done: met (logo and Work reach /home everywhere). D2 next step: met. D3 words: met ("Elsewhere" is new but plain). D4 feedback/state: met (active heading). D5 data: N/A (no write). D6 errors: met (ADOPT-03). D7 a11y: partly (finding 1). D8 sizes: met (390/1440, no scroll). D9 speed: met. D10 look: met (team look, heading matches its group). D11–D16: N/A for a nav fix. D17, D20: simulated only. D18 tests: partly (finding 2). D19 scope: met (5 files + named test locators).

## BIC (EXPERIENCE.md §6)
N/A: a staff navigation fix, not a case-side screen.

## Graph (P-86)
`graph.mjs` ran (exit 0). GRAPH.md lists no row for this item: no new page or API route.

## Could not check
A real screen reader (finding 1 comes from the code and the label string). DEMO-READY exiting 1 on main (taken from the PR body). The case-page row (no case on a fresh copy). Staging itself.

Reviewer: Changes e079a7adc4eb18afab7009a7692cf2913082412a
