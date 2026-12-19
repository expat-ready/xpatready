# Break report: UI-3a, the user menu and the side menu's groups that fold (UI-SHELL-POLISH §2.1 "Collapsible groups", §2.2 user menu)

Head `ee6c49191a`, branch `claude/ui-shell-f-ui3a-user-menu`, PR #7789. Isolated copy `ui3abrk` on :4691 (`tools/isolated.sh … AI_LIVE=off PLATFORM_IDENTITY=local`; stopped afterwards; never :4400). Sample firm only, US$0. Probes are Playwright scripts in `/tmp/claude-0/s/055750421295/scratchpad/brk3a-scripts/probe{1..6}.mjs` (run with `node <script> <mode>`). Shots are in `/tmp/claude-0/s/055750421295/scratchpad/brk3a/`.
Changes to the isolated database only (to get a role with the fewest sections, and a long name): Second Sample Representative was set to `SALES_INTAKE` only (21 keys, no Notifications or Help key). Front office got the display name "Maximiliana Alexandrovna Konstantinopoulou-Vanderbilt-Šťastná" and four roles (Owner · Admin · Case Manager · Billing and finance).
Scope: concept §2.1 "Collapsible groups" and "Fewer entries" (My account moves out of the side menu), and §2.2 user menu. Not checked: UI-3b (Leads in the shell) and UI-4b's header and drawer (found only where UI-3a's menu meets them).

## Findings

### Major
**M1. With the phone drawer open, picking an entry in the user menu leaves the new page unable to scroll.**
Steps (390 × 844, Owner): on Home, tap Open menu (the drawer opens). Tap the avatar; the user menu opens above the drawer. Tap Availability (mouse, or Enter by keyboard).
Seen: Availability opens in a new workspace tab ("Open items (1)"). The drawer is gone, but `<html style="overflow: hidden">` stays on. The page is 1856 px tall and a wheel scroll of 600 px leaves `scrollY` at 0, so everything below Tuesday (the page's Save included) cannot be reached by scrolling. Only browser Back to Home clears it.
Expected: the page scrolls as it does after any other move. Control case: pick a drawer entry (Cases) from the same state and `overflow` is `""`, with no extra workspace tab.
Evidence: `node probe3b.mjs usermenu /account/availability` → `{"tag":"after entry","url":"/account/availability","overflow":"hidden",…,"strip":["Home","Open items (1)"]}` and `scrollY before=0 after wheel=0 docH=1856 vh=844`. Control: `node probe3b.mjs drawer /cases` → `"overflow":""`. Shots: `brk3a/drawer-then-usermenu-entry-390.png`, `brk3a/drawer-then-user-menu-entry-kbd-390.png`.
Likely cause: the user menu's content is marked `data-workspace-open="menu"` (`web/src/modules/platform/user-menu.tsx:40`), so the entry opens a new workspace tab. Home's tab stays mounted, hidden, with its drawer open. The drawer's scroll lock (`menu-drawer.tsx:81-85`) only lifts on that tab's own route change or when the drawer closes. UI-3a makes this path reachable, because the header's user menu stays usable while the drawer is open.

### Minor
**m1. A group closed in the phone drawer still shows open in the side column after widening, until a reload.**
Steps: at 390, open the drawer and close "Clients and cases" (stored `{"clients":false}`). Press Escape, then widen to 1440.
Seen: the side column shows `clients:open`. After a reload it shows closed.
Expected: one state in this browser (concept §2.1, "kept in this browser").
Evidence: `node probe2.mjs groups rest` → `G drawer after closing Clients: … clients:closed … stored={"clients":false}` then `G widened to 1440, side column: work:open clients:open …`. Shot: `brk3a/drawer-toggle-then-widen-1440.png`.
Cause: the side column and the drawer each call `useNavOpen` (`frame.tsx:192`). The side column stays mounted and reads storage only once (`nav-group-toggle.tsx:133`). The `storage` event fires only in other windows.

**m2. After choosing a user-menu entry with Enter, focus lands on `<body>`.**
Steps (1440 and 390): Tab to the avatar, press Enter, then Enter on Profile.
Seen: `/account` opens, the menu closes, and `document.activeElement` is BODY. The next Tab starts again from the top of the document.
Expected: focus on the new page (its heading) or back on the menu button (WCAG 2.4.3).
Evidence: `node probe1.mjs kbd` → `KBD 1440 Enter on Profile: url=/account menu=0 focus=BODY||…` (same at 390). Also `DRAWER pick entry from user menu: … focus=BODY`.

**m3. The Work chevron for the current group is disabled with no reason given and no visual cue.**
Steps: on Home or Tasks, Tab to "Work entries".
Seen: `aria-disabled="true"`, `title=""`, opacity 1, cursor default. Enter does nothing, and nothing says why.
Expected: the same help the other group toggles give ("Work: the page you are on is in this group").
Evidence: `node probe6.mjs` → `Work chevron on Home: {"dis":"true","title":"","label":"Work entries","opacity":"1","cursor":"default"}`. Code: `nav-group-toggle.tsx:153` (chevron only, no `title`) versus `:160` (has the title).

**m4. A long name or role is cut off, and only a hover tooltip shows it in full; the open menu never repeats who is signed in.**
Steps: sign in as the long-name person at 1440, then at 390.
Seen at 1440: the name needs 443 px and gets 176 px. The role "Owner · Admin · Case Manager · Billing and finance" is cut too. The full text is only in `title`, which a touch or keyboard user never sees.
Seen at 390: only the avatar "MK" shows, and the open menu starts at "Your profile and hours". Nothing breaks the layout (header `scrollWidth` 1440 and 390).
Expected: concept §2.2 asks for name and role. A heading in the menu with the whole name and role would keep it readable at every width.
Evidence: `node probe2.mjs resize` → `LONG 1440: {"btn":252,…,"name":"443/176","role":"Owner · Admin · Case Manager · Billing and finance"}`. Shots: `brk3a/long-name-1440.png`, `brk3a/long-name-390-open.png`.

**m5. The menu entry and group say "Help and support", but the page it opens is headed "Help & support".**
Steps: open the user menu and choose Help and support.
Seen: the page's h1 is "Help & support". Concept §2.2 also writes "Help & support".
Expected: the same words in the menu and on the page.
Evidence: `node probe1.mjs roles` → `owner /platform/support -> … h1="Help & support"`. Code: `user-menu-groups.ts:73`.

## What held
* **Who sees which entry.** For Owner, Case Officer, Admin+Billing (four roles) and Sales / Intake (fewest keys), the menu equals `userMenuGroups(keys)`. The Owner and Case Officer each get 8 entries in 4 groups, plus Sign out. Sales / Intake gets 6 entries: no Notifications group, no Help group, no Tasks entry in the side menu. Every entry opened its page with no 403 or 404 from the API and no "not found" text. No My account entry is left in the side column. Shots: `brk3a/role-*-1440-open.png`.
* **Keyboard.** Enter, Space and ArrowDown on the button open the menu with focus on Profile. ArrowUp on the first entry and ArrowDown on the last stay put (no wrap, as Radix does by default). Home and End work. Typing "s" moves to Sign out without choosing it. Escape closes the menu and returns focus to the button, whether it was opened by mouse or keyboard. Tab inside the open menu keeps focus there. Tab order at 1440: home link, Find, bell, Help, user menu, Work…; at 390: Open menu, home, bell, user menu.
* **Phone drawer.** The user menu opens above the open drawer (z 50, not inert). The first Escape closes only the menu (focus back on the avatar); the second closes the drawer (focus on Open menu). With the drawer open, Tab cycles through the drawer and the header only. Tapping Open menu while the user menu is open closes the menu and opens the drawer.
* **Mouse.** A click outside closes the menu. A double click on the button leaves it closed and consistent (`aria-expanded=false`).
* **Resizing.** Going 1440 → 1024 → 768 → 767 → 390 → 1440 with the menu open, it stays anchored under the button at every width with no sideways scroll.
* **200 % zoom (640 × 400 at DPR 2).** The menu scrolls inside itself and End brings Sign out into view. The Owner's menu is 480 px tall at 1440 × 900, with no scroll.
* **axe (WCAG 2.2 AA).** 0 problems with the menu open: Owner and Sales at 1440 and 390, drawer plus menu at 390, 200 % zoom, and the long name at 390.
* **Group toggles.**
  * Defaults: Work, Clients and cases and Firm open; Corporate closed.
  * The current group cannot close, including Firm on `/platform/settings`, `/settings/billing` and `/platform/team`, and Corporate on `/corporate/employers`.
  * A choice is remembered after a reload. Seven quick clicks and a double click end in a consistent state. Space and Enter toggle.
  * Garbage in storage (`"no"`, `__proto__`) and `null` are ignored.
  * With storage blocked, nothing crashes; the choice is lost on the next move, as the code comment says.
* **Sign out from the menu.**
  * A slow call shows "Signing out…" disabled and sends one call only.
  * A failed call (network abort) still signs out here.
  * A second tab of the same browser shows the sign-in card after the first tab signs out.
  * Back or a reload with the menu open closes it.

Not proven: syncing groups across tabs through the `storage` event, and Sign out from a second tab whose menu was open. A new tab can't resume a stand-in sign-in (it shows the sign-in card), so both tabs could not be signed in at once. A really expired token was not tested either: I faked the 401 in the browser, so the server's cookie was never involved. The PR's PF-4br W10 check covers that case.
Worktree note: `git status` shows SIGNIN-LANDING screenshots modified. None of my commands write there; this report is the only file I wrote.

**Verdict: changes needed: 1 Major (M1: a page you can't scroll after choosing a user-menu entry with the phone drawer open) and 5 Minor; everything else held.**
