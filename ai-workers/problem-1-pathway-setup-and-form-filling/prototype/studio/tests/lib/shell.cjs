// UI-SHELL-TESTS (UI-SHELL-POLISH concept §8 rows UI-1b and UI-3): the one place the checks read the staff shell's moving
// parts: Sign out, the My account entries, the staff side menu, and the "where am I" line (crumbs and Back). Each helper
// works against TODAY's UI, so the suite stays green on main. When UI-1b moves the crumbs into the page header and UI-3
// moves My account and Sign out into the user menu, only these bodies change, never the checks that call them.
//
// Today: Sign out is a button in the frame's <header>; My account and Work entries are links in the side menu
// ([data-staff-menu], shown from 768 px and first in the page; [data-staff-menu-small], the rows shown below it: both are in
// the page, one hidden by CSS).
// UI-1b (concept §2.3, §13 G8): the "where am I" band is gone. The crumbs are a row above the page's title, in PageScaffold's
// header (or, on a page not on the scaffold yet, drawn by the frame just above the title): still [data-where="<area>"], with
// Back ([data-where-back]), the path (nav[aria-label="Path"]) and the other area ([data-where-area]). The path lists the page's
// PARENTS ONLY: never the page itself (the title names it: readCrumbs' `title`), never a menu group; a top-level page with no
// Back and no other area draws no row at all (count 0).
// UI-4b: below 768 px the narrow menu is the content of the menu drawer, drawn only while it is open: the header's menu
// button ([data-menu-button], "Open menu" / "Close menu") opens it; openPhoneMenu does that, and the helpers below call it.

const WIDE = "[data-staff-menu]";
const NARROW = "[data-staff-menu-small]";
const MENU_BUTTON = "header [data-menu-button]";   // UI-4b: the phone menu drawer's button
const USER_MENU_BUTTON = "header [data-user-menu-button]";   // UI-3a: the user menu's button
const USER_MENU = "[data-user-menu]";   // UI-3a: the open user menu
/** The selectors themselves, for the few reads that need a string: an axe `include`, a query run inside the page
 *  (page.evaluate, waitForFunction) or a check's own helper that takes a box. Prefer the functions below. */
const SEL = Object.freeze({
  staffMenu: WIDE, staffMenuSmall: NARROW, menuButton: MENU_BUTTON, userMenuButton: USER_MENU_BUTTON, userMenu: USER_MENU,
  where: "[data-where]", whereBack: "[data-where-back]", whereArea: "[data-where-area]", crumbPath: 'nav[aria-label="Path"]',
});

// ------------------------------------------------------------------------------------------------------------ Sign out
// UI-3a: Sign out and the My account entries live in the user menu: the header's avatar button ([data-user-menu-button])
// opens a menu ([data-user-menu]) holding the account groups ([data-account-section] links) and Sign out ([data-sign-out]).
// The menu's content exists only while it is open.
/** The header's own Sign out button, in a frame that has no user menu (the Sales area's frame keeps one). */
const headerSignOut = (page) => page.locator("header").getByRole("button", { name: "Sign out", exact: true });
/** The control that offers Sign out: the header's user-menu button (one per signed-in firm page), or, in a frame with no
 *  user menu, the header's Sign out button. Its click opens the menu there; signOutViaUserMenu signs out either way. */
const signOutControl = (page) => page.locator(USER_MENU_BUTTON).or(headerSignOut(page));
/** UI-3a: once a menu opened by the keyboard has settled: focus is on one of its items and neither that item nor the
 *  menu's list of items changes over two animation frames (Radix moves focus into the menu over a frame or two after it
 *  draws; a key pressed in that instant lands on the first item again). Never a fixed wait. */
async function waitForMenuFocus(page, menu = USER_MENU, timeout = 5_000) {
  await page.waitForFunction(async (sel) => {
    const read = () => { const a = document.activeElement, m = document.querySelector(sel); return m && a?.getAttribute("role") === "menuitem" && m.contains(a) ? `${a.textContent}|${m.querySelectorAll('[role="menuitem"]').length}` : null; };
    const first = read(); if (!first) return false;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return read() === first;
  }, menu, { timeout, polling: 50 });
}
/** Opens the user menu as a person does, unless it is open; resolves once its content is drawn. */
async function openUserMenu(page, timeout = 30_000) {
  const btn = page.locator(USER_MENU_BUTTON);
  await btn.waitFor({ timeout });
  if ((await btn.getAttribute("aria-expanded")) !== "true") await btn.click();
  await page.locator(USER_MENU).waitFor({ timeout });
}
/** Closes the user menu with Escape, if it is open. */
async function closeUserMenu(page) {
  if (await page.locator(USER_MENU).count()) { await page.keyboard.press("Escape"); await page.locator(USER_MENU).waitFor({ state: "detached", timeout: 5_000 }).catch(() => {}); }
}
/** Signs out as a person does: opens the user menu, chooses Sign out (a frame with no user menu: its header's Sign out).
 *  Strict: exactly one user menu, or one Sign out, in the header. */
async function signOutViaUserMenu(page, opts = {}) {
  await signOutControl(page).first().waitFor({ timeout: opts.timeout ?? 30_000 });
  if (!(await page.locator(USER_MENU_BUTTON).count())) { await headerSignOut(page).click(opts); return; }
  await openUserMenu(page, opts.timeout);
  await page.locator(`${USER_MENU} [data-sign-out]`).click(opts);
}
/** How many Sign out controls the page offers: the user menu (it holds one Sign out) plus any button named Sign out
 *  elsewhere (a 0 means none at all). `{ exact: false }` also counts buttons whose name holds "Sign out". */
async function signOutCount(page, opts = {}) {
  return (await page.locator(USER_MENU_BUTTON).count()) + (await page.getByRole("button", { name: "Sign out", exact: opts.exact !== false }).count());
}
/** Whether the shell's Sign out is offered to the person (the user menu's button is shown). */
const signOutShown = (page) => signOutControl(page).first().isVisible();

// ------------------------------------------------------------------------------------------------------ My account
/** A menu entry (data-account-section) by address: in the wide side menu, or in the user menu while it is open. */
const accountSection = (page, path) => page.locator(`${WIDE} [data-account-section="${path}"], ${USER_MENU} [data-account-section="${path}"]`);
/** The entry as shown at any width (the side menu, the drawer or the open user menu), first of those shown. */
const visibleAccountSection = (page, path) => page.locator(`[data-account-section="${path}"]:visible`).first();
/** Whether the entry sits in the user menu (it opens the menu to look; leaves it open when it is there). */
async function inUserMenu(page, path, timeout) {
  if (!(await page.locator(USER_MENU_BUTTON).count())) return false;
  // The menu's entries are drawn just after the menu itself, and a page still mounting can close the menu at any moment
  // (TAB-ROW P1 at 390, 19 Dec). The entry counts as absent only when the menu is open, drawn, and does not hold it;
  // a menu that vanished meanwhile is opened again, at most twice more.
  for (let i = 0; ; i++) {
    await openUserMenu(page, timeout);
    const drawn = await page.locator(`${USER_MENU} [data-account-section]`).first().waitFor({ timeout: 10_000 }).then(() => true, () => false);
    if (await page.locator(`${USER_MENU} [data-account-section="${path}"]`).count()) return true;
    const stillOpen = drawn && (await page.locator(`${USER_MENU} [data-account-section]`).count()) > 0;
    if (stillOpen || i >= 2) {
      const held = await page.locator(`${USER_MENU} [data-account-section]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section"))).catch(() => []);
      if (held.length) console.log(`shell: the user menu does not hold ${path}; it holds ${held.join(", ")}`);
      await closeUserMenu(page); return false;
    }
    console.log(`shell: the user menu closed while looking for ${path}; opened again (${i + 1})`);
    await closeUserMenu(page).catch(() => undefined);
  }
}
/** Opens a menu entry as a person does: from the user menu when it is a My account entry, else the side menu's entry
 *  (strict), else, below 768 px, the drawer's. `opts` go to the click (timeout, modifiers). */
async function openAccountSection(page, path, opts = {}) {
  await page.locator(`${WIDE}:visible, ${NARROW}:visible, ${MENU_BUTTON}:visible, ${USER_MENU_BUTTON}:visible`).first().waitFor({ timeout: opts.timeout ?? 30_000 });
  if (await inUserMenu(page, path, opts.timeout)) {
    // A page still mounting from the last click can draw the header again and close the open menu (TAB-ROW P1 under
    // load, 19 Dec): a person opens it again, so the helper does too, at most twice more.
    for (let i = 0; ; i++) {
      try { await page.locator(`${USER_MENU} [data-account-section="${path}"]`).click({ ...opts, timeout: i < 2 ? 10_000 : (opts.timeout ?? 30_000) }); return; }
      catch (e) { if (i >= 2) throw e; console.log(`shell: the user menu closed before ${path} was chosen; opened again (${i + 1})`); await closeUserMenu(page).catch(() => undefined); await openUserMenu(page, opts.timeout); }
    }
  }
  if (await page.locator(WIDE).isVisible()) await page.locator(`${WIDE} [data-account-section="${path}"]`).click(opts);
  else { await openPhoneMenu(page, opts.timeout); await page.locator(`${NARROW} [data-account-section="${path}"]`).first().click(opts); }
}
/** UI-4b: below 768 px, opens the menu drawer as a person does (the header's "Open menu"), unless it is open; resolves once
 *  the menu in it is drawn. Does nothing where the side column shows (no menu button). */
async function openPhoneMenu(page, timeout = 30_000) {
  const btn = page.locator(MENU_BUTTON);
  if (!(await btn.isVisible())) return false;
  if ((await btn.getAttribute("aria-expanded")) === "true") return false;
  await btn.click();
  await page.locator(NARROW).first().waitFor({ timeout });
  return true;   // it was closed: a reader that only looks closes it again (closePhoneMenu)
}
/** UI-4b: closes the menu drawer with its own button ("Close menu"), if it is open. */
async function closePhoneMenu(page) {
  const btn = page.locator(MENU_BUTTON);
  if ((await btn.count()) && (await btn.getAttribute("aria-expanded")) === "true") await btn.click();
}
/** Waits until the entry is there to open (the menu has loaded for the signed-in person). A My account entry: the user
 *  menu is left open; below 768 px a side-menu entry: the drawer is left open, for the click that follows. */
async function waitForAccountSection(page, path, timeout = 60_000) {
  await page.locator(`${WIDE}:visible, ${MENU_BUTTON}:visible, ${USER_MENU_BUTTON}:visible`).first().waitFor({ timeout });
  if (await inUserMenu(page, path, timeout)) return;
  if (!(await page.locator(WIDE).isVisible())) await openPhoneMenu(page, timeout);
  await visibleAccountSection(page, path).waitFor({ timeout });
}
/** Every entry of the wide side menu, in order (for its addresses, or the nth entry). My account's are in the user menu. */
const accountSections = (page) => page.locator(`${WIDE} [data-account-section]`);
/** Every entry shown at this width (side menu, drawer, open user menu). */
const visibleAccountSections = (page) => page.locator("[data-account-section]:visible");
/** How many entries for this address the person is offered (0 or 1): the side menu's, else the user menu's (opened to
 *  count, closed again). */
async function accountSectionCount(page, path) {
  const side = await page.locator(`${WIDE} [data-account-section="${path}"]`).count();
  if (side || !(await page.locator(USER_MENU_BUTTON).count())) return side;
  const wasOpen = await page.locator(USER_MENU).count();
  await openUserMenu(page);
  const n = await page.locator(`${USER_MENU} [data-account-section="${path}"]`).count();
  if (!wasOpen) await closeUserMenu(page);
  return n;
}

// ------------------------------------------------------------------------------------------------------ Staff menu
/** The staff side menu's box: the wide column, or `{ narrow: true }` the menu drawn in the phone drawer below 768 px (UI-4b:
 *  only while the drawer is open; openPhoneMenu first). */
const staffMenu = (page, opts = {}) => page.locator(opts.narrow ? NARROW : WIDE);
/** Whichever staff menu is shown at this width (the wide column from 768 px, the open drawer's menu below). */
const shownStaffMenu = (page) => page.locator(`${WIDE}:visible, ${NARROW}:visible`);
/** A link of the wide staff menu by its address (a Work, Clients, Corporate, Firm, My account or Demo entry). */
const staffMenuLink = (page, path, opts = {}) => staffMenu(page, opts).locator(`a[href="${path}"]`);
/** Waits until the staff menu is drawn (the frame has the signed-in person). */
async function waitForStaffMenu(page, timeout = 60_000, opts = {}) {
  if (opts.narrow) { await page.locator(MENU_BUTTON).waitFor({ timeout }); await openPhoneMenu(page, timeout); }   // UI-4b: in the drawer
  await staffMenu(page, opts).first().waitFor({ timeout });
}
/** What the staff menu offers, read from the page: its groups (data-nav-group, aria-label) and, in order, every link with its
 *  words, address and list (account: data-account-section, work: data-work-link, home: the group's heading link).
 *  `{ narrow: true }` reads the rows below 768 px; `{ visibleOnly: true }` keeps only the groups and links shown. */
async function readStaffMenu(page, opts = {}) {
  const opened = opts.narrow ? await openPhoneMenu(page).catch(() => false) : false;   // UI-4b: the narrow menu is drawn in the open drawer
  try { return await readStaffMenuNow(page, opts); } finally { if (opened) await closePhoneMenu(page); }
}
async function readStaffMenuNow(page, opts) {
  const box = staffMenu(page, opts);
  if (!(await box.count())) return { count: 0, groups: [], links: [] };
  const read = await box.first().evaluate((root, visibleOnly) => {
    const shown = (e) => !visibleOnly || !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const link = (a) => ({ label: (a.textContent ?? "").trim(), href: new URL(a.href).pathname, account: a.getAttribute("data-account-section"),
      work: a.getAttribute("data-work-link"), home: a.hasAttribute("data-nav-group-home"), demo: a.hasAttribute("data-demo-link"),
      current: a.getAttribute("aria-current") });
    const groups = [...root.querySelectorAll("nav")].filter(shown).map((n) => ({ id: n.getAttribute("data-nav-group"), label: n.getAttribute("aria-label"),
      links: [...n.querySelectorAll("a")].filter(shown).map(link) }));
    return { groups, links: [...root.querySelectorAll("a")].filter(shown).map(link) };
  }, !!opts.visibleOnly);
  return { count: await box.count(), ...read };
}
/** The groups (data-nav-group) the shown staff menu draws, in order, from either menu. */
async function staffMenuGroups(page) {
  const opened = !(await page.locator(WIDE).isVisible()) && await openPhoneMenu(page).catch(() => false);   // UI-4b: read in the drawer, then closed again
  try { return await staffMenuGroupsNow(page); } finally { if (opened) await closePhoneMenu(page); }
}
async function staffMenuGroupsNow(page) {
  return page.locator(`${WIDE} [data-nav-group]:visible, ${NARROW} [data-nav-group]:visible`).evaluateAll((ns) => ns.map((n) => n.getAttribute("data-nav-group")));
}

// ------------------------------------------------------------------------------------------------- Crumbs and Back
/** The "where am I" line (`area`: only the line of that area, e.g. "studio", "cases", "outside"). */
const whereLine = (page, area) => page.locator(area ? `[data-where="${area}"]` : "[data-where]");
/** The line's path (the crumbs). */
const crumbTrail = (page) => page.locator('[data-where] nav[aria-label="Path"]');
/** Waits until the line is drawn. */
async function waitForCrumbs(page, timeout = 30_000) { await whereLine(page).first().waitFor({ timeout }); }
/** Reads the crumb row as a person sees it: the area it belongs to, the crumbs' words (the page's parents, in order), the
 *  crumb links, every crumb's place (data-place), Back's name (null: no Back), the other area's link words (null: none),
 *  the row's whole text, the page's title (`title`: the page's first h1) and the place's own name (`place`: the words the
 *  trail's last crumb showed before UI-1b, which name the browser tab; the frame keeps them on main[data-place-name]).
 *  `{ count }` is how many rows the page draws (0: none, a top-level page). */
async function readCrumbs(page) {
  const line = whereLine(page);
  const count = await line.count();
  const title = await page.locator("main h1").first().innerText({ timeout: 1000 }).then((t) => t.trim()).catch(() => null);
  const place = await page.locator("main[data-place-name]").first().getAttribute("data-place-name", { timeout: 1000 }).catch(() => null);
  if (!count) return { count: 0, area: null, crumbs: [], links: [], places: [], back: null, backTo: null, other: null, text: "", title, place };
  return { count, title, place, ...(await line.first().evaluate((el) => {
    const path = el.querySelector('nav[aria-label="Path"]');
    const parts = path ? [...path.querySelectorAll("a, span:not([aria-hidden])")] : [];
    const back = el.querySelector("[data-where-back]"), other = el.querySelector("[data-where-area]");
    return { area: el.getAttribute("data-where"), crumbs: parts.map((e) => e.innerText),
      links: parts.filter((e) => e.tagName === "A").map((a) => ({ label: a.innerText, href: a.getAttribute("href") })),
      places: parts.map((e) => e.getAttribute("data-place")).filter(Boolean),
      back: back ? back.getAttribute("aria-label") : null, backTo: back ? back.getAttribute("href") : null,
      other: other ? other.innerText.trim() : null, text: el.innerText };
  })) };
}
/** The line's whole text ("" when there is none). */
const whereText = (page) => whereLine(page).first().innerText().catch(() => "");
/** Back, one level up (Locator: for its name, count or focus). */
const backLink = (page) => page.locator("[data-where-back]");
/** Goes Back one level as a person does (strict: exactly one Back, above the page's title since UI-1b). */
async function goBack(page, opts = {}) { await backLink(page).click(opts); }
/** The link to the other area (staff: "Cases" from Content, "Content" from Cases for a Studio person). */
const otherAreaLink = (page) => page.locator("[data-where-area]");

module.exports = {
  SEL,
  signOutControl, signOutViaUserMenu, signOutCount, signOutShown, openUserMenu, closeUserMenu,
  accountSection, visibleAccountSection, accountSections, visibleAccountSections, openAccountSection, waitForAccountSection, accountSectionCount,
  staffMenu, shownStaffMenu, staffMenuLink, waitForStaffMenu, readStaffMenu, staffMenuGroups, openPhoneMenu, closePhoneMenu, waitForMenuFocus,
  whereLine, crumbTrail, waitForCrumbs, readCrumbs, whereText, backLink, goBack, otherAreaLink,
};
