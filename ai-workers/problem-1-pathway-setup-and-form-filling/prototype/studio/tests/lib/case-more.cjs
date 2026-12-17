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
module.exports = { clickCaseMoreAction };
