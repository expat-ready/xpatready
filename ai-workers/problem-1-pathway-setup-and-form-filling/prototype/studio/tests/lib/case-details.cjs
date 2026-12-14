// PL-22-K5 (founder A631): the case page folds its IDs (case number, reference, CICC number), the release, the client line,
// the case team, the employer link, the household's question counts and the notes line into Details, closed by default.
// A suite that reads or uses them opens Details first, as a person would (one click on its summary; the browser keeps it
// open for that case afterwards). Waits for the case page's Details; already open → nothing happens.
async function openCaseDetails(page, timeout = 60000) {
  const d = page.locator("[data-case-details]").first();
  await d.waitFor({ state: "attached", timeout });
  if (!(await d.evaluate((e) => e.open))) await d.locator("summary").first().click();
  await page.locator("[data-case-details][open]").first().waitFor({ state: "attached", timeout: 5000 });
}
module.exports = { openCaseDetails };
