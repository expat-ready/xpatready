// UI-6 (UI-SHELL-POLISH §2.3, §8): the case page header keeps its one filled button for the case's next step and puts every
// other action under "More actions". A suite that uses one of them opens the menu first, as a person would, then picks the
// entry once it is ready (an entry is disabled while what it needs is still being read).
//   clickCaseMoreAction(page, "new-case-from")   the entry's data-case-more-item key
async function clickCaseMoreAction(page, key, timeout = 30000) {
  const more = page.locator("[data-case-more]").first();
  await more.waitFor({ timeout });
  const item = page.locator(`[data-case-more-item="${key}"]`).first();
  for (let i = 0; i < 20; i++) {
    if (!(await item.isVisible().catch(() => false))) await more.click();
    await item.waitFor({ timeout: 5000 });
    if ((await item.getAttribute("data-disabled")) === null) { await item.click(); return; }
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
  }
  throw new Error(`More actions › ${key} stayed disabled`);
}
// The entries "More actions" offers, read with the menu open (Radix mounts them only then; review of #7634, Must 1): [] when
// the page has no "More actions" at all. The menu is closed again before it returns.
async function caseMoreItems(page) {
  const more = page.locator("[data-case-more]").first();
  if (!(await more.count())) return [];
  await more.click();
  await page.locator("[data-case-more-item]").first().waitFor({ timeout: 5000 }).catch(() => {});
  const keys = await page.locator("[data-case-more-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-case-more-item")));
  await page.keyboard.press("Escape");
  return keys;
}
module.exports = { clickCaseMoreAction, caseMoreItems };
