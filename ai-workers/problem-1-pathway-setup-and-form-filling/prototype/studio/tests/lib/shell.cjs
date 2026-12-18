// UI-SHELL-TESTS (UI-SHELL-POLISH concept §8 rows UI-1b and UI-3): the one place the checks read the staff shell's moving
// parts: Sign out, the My account entries, the staff side menu, and the "where am I" line (crumbs and Back). Each helper
// works against TODAY's UI, so the suite stays green on main. When UI-1b moves the crumbs into the page header and UI-3
// moves My account and Sign out into the user menu, only these bodies change, never the checks that call them.
//
// Today: Sign out is a button in the frame's <header>; My account and Work entries are links in the side menu
// ([data-staff-menu] from 768 px, [data-staff-menu-small] rows below it; only one of the two is drawn); the line is
// [data-where="<area>"] with Back ([data-where-back]), the path (nav[aria-label="Path"]) and the other area
// ([data-where-area]).

const WIDE = "[data-staff-menu]";
const NARROW = "[data-staff-menu-small]";

// ------------------------------------------------------------------------------------------------------------ Sign out
/** The staff shell's Sign out control (the header's, exact name, so "Sign out everywhere" never counts). */
const signOutControl = (page) => page.locator("header").getByRole("button", { name: "Sign out", exact: true });
/** Signs out as a person does. Strict: exactly one Sign out in the header (the click fails on none or two). */
async function signOutViaUserMenu(page, opts = {}) { await signOutControl(page).click(opts); }
/** How many Sign out controls the page offers (exact name, anywhere on the page: a 0 means none at all). */
const signOutCount = (page) => page.getByRole("button", { name: "Sign out", exact: true }).count();
/** Whether the shell's Sign out is shown to the person. */
const signOutShown = (page) => signOutControl(page).first().isVisible();

// ------------------------------------------------------------------------------------------------------ My account
/** A My account entry (data-account-section) in the wide side menu: strict, one per address. */
const accountSection = (page, path) => page.locator(`${WIDE} [data-account-section="${path}"]`);
/** The entry as shown at any width (the wide column or the narrow rows), first of those shown. */
const visibleAccountSection = (page, path) => page.locator(`[data-account-section="${path}"]:visible`).first();
/** Opens a My account entry as a person does: the wide menu's entry when that menu is shown (strict), else the narrow
 *  rows' entry. `opts` go to the click (timeout, modifiers). */
async function openAccountSection(page, path, opts = {}) {
  if (await page.locator(WIDE).isVisible()) await accountSection(page, path).click(opts);
  else await visibleAccountSection(page, path).click(opts);
}
/** Waits until the My account entry is there to open (the menu has loaded for the signed-in person). */
async function waitForAccountSection(page, path, timeout = 60_000) { await visibleAccountSection(page, path).waitFor({ timeout }); }
/** How many entries for this address the wide menu holds (0 or 1). */
const accountSectionCount = (page, path) => accountSection(page, path).count();

// ------------------------------------------------------------------------------------------------------ Staff menu
/** The staff side menu's box: the wide column, or `{ narrow: true }` the rows drawn below 768 px. */
const staffMenu = (page, opts = {}) => page.locator(opts.narrow ? NARROW : WIDE);
/** Whichever staff menu is shown at this width (the wide column from 768 px, the rows below). */
const shownStaffMenu = (page) => page.locator(`${WIDE}:visible, ${NARROW}:visible`);
/** A link of the wide staff menu by its address (a Work, Clients, Corporate, Firm, My account or Demo entry). */
const staffMenuLink = (page, path, opts = {}) => staffMenu(page, opts).locator(`a[href="${path}"]`);
/** Waits until the staff menu is drawn (the frame has the signed-in person). */
async function waitForStaffMenu(page, timeout = 60_000, opts = {}) { await staffMenu(page, opts).first().waitFor({ timeout }); }
/** What the staff menu offers, read from the page: its groups (data-nav-group, aria-label) and, in order, every link with its
 *  words, address and list (account: data-account-section, work: data-work-link, home: the group's heading link).
 *  `{ narrow: true }` reads the rows below 768 px; `{ visibleOnly: true }` keeps only the groups and links shown. */
async function readStaffMenu(page, opts = {}) {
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
  return page.locator(`${WIDE} [data-nav-group]:visible, ${NARROW} [data-nav-group]:visible`).evaluateAll((ns) => ns.map((n) => n.getAttribute("data-nav-group")));
}

// ------------------------------------------------------------------------------------------------- Crumbs and Back
/** The "where am I" line (`area`: only the line of that area, e.g. "studio", "cases", "outside"). */
const whereLine = (page, area) => page.locator(area ? `[data-where="${area}"]` : "[data-where]");
/** The line's path (the crumbs). */
const crumbTrail = (page) => page.locator('[data-where] nav[aria-label="Path"]');
/** Waits until the line is drawn. */
async function waitForCrumbs(page, timeout = 30_000) { await whereLine(page).first().waitFor({ timeout }); }
/** Reads the line as a person sees it: the area it belongs to, the crumbs' words (links and plain words, in order), the
 *  first crumb link's address, every crumb's place (data-place), Back's name (null: no Back), the other area's link words
 *  (null: none) and the line's whole text. `{ count }` is how many lines the page draws (0: none). */
async function readCrumbs(page) {
  const line = whereLine(page);
  const count = await line.count();
  if (!count) return { count: 0, area: null, crumbs: [], links: [], places: [], back: null, backTo: null, other: null, text: "" };
  return { count, ...(await line.first().evaluate((el) => {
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
/** Goes Back one level as a person does (strict: exactly one Back). */
async function goBack(page, opts = {}) { await backLink(page).click(opts); }
/** The link to the other area (staff: "Cases" from Content, "Content" from Cases for a Studio person). */
const otherAreaLink = (page) => page.locator("[data-where-area]");

module.exports = {
  signOutControl, signOutViaUserMenu, signOutCount, signOutShown,
  accountSection, visibleAccountSection, openAccountSection, waitForAccountSection, accountSectionCount,
  staffMenu, shownStaffMenu, staffMenuLink, waitForStaffMenu, readStaffMenu, staffMenuGroups,
  whereLine, crumbTrail, waitForCrumbs, readCrumbs, whereText, backLink, goBack, otherAreaLink,
};
