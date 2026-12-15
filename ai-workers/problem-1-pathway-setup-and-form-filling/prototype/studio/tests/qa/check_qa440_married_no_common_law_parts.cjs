// QA-440 (close by evidence, sweep S3, 15 Dec): on the finished story's Visitor visa family case, the principal is
// Married, so the client questionnaire asks no part of IMM 5409 (the common-law declaration: its full name part, its
// "life insurance that names their partner" question), for the principal or the parents. Screens only, as Client A.
// Run on an isolated copy with PLATFORM_IDENTITY=local after Demo > Load the finished story:
//   BASE=http://localhost:4471 node tests/qa/check_qa440_married_no_common_law_parts.cjs [--scan]
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:4471";
const BAD = /common-law union|Statutory declaration|Other documentary evidence|life insurance/i;
(async () => {
  let fails = 0; const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"} ${m}`); if (!c) fails++; };
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  for (const width of [400, 1024, 1440]) {
    const p = await (await b.newContext({ viewport: { width, height: 900 } })).newPage();
    await p.goto(`${BASE}/home`); await p.getByLabel("Firm key").fill("sample-firm");
    await p.getByLabel("Work email").fill("representative@sample-firm.example.com");
    await p.getByRole("button", { name: "Sign in", exact: true }).click(); await p.waitForTimeout(2500);
    await p.goto(`${BASE}/cases`); await p.getByRole("link", { name: /SAMPLE-VV-FAMILY-1/ }).click();
    await p.getByRole("button", { name: /Hand to Client A/ }).first().click();
    await p.getByText(/parts done/).first().waitFor();
    const list = await p.locator("main").innerText();
    ok(/105 of 105 parts done/.test(list), `${width}px: the parts list reads "105 of 105 parts done"`);
    ok(!BAD.test(list), `${width}px: no common-law declaration part in the parts list`);
    await p.locator("button").filter({ hasText: /^Personal details \(1 of 8\)/ }).first().click();
    const marital = await p.getByLabel(/Current marital status/).first().evaluate((s) => s.options[s.selectedIndex]?.text);
    ok(marital === "Married", `${width}px: the principal's marital status reads Married (${marital})`);
    if (process.argv.includes("--scan") && width === 1440) {
      // every part of the principal, opened in turn
      await p.goBack(); await p.getByText(/parts done/).first().waitFor();
      const n = await p.locator("button").filter({ hasText: /Done$/ }).count(); let seen = 0, hit = [];
      for (let i = 0; i < Math.min(n, 30); i++) {
        await p.locator("button").filter({ hasText: /Done$/ }).nth(i).click(); await p.waitForTimeout(800);
        const t = await p.locator("main").innerText(); seen++; if (BAD.test(t)) hit.push(i);
        await p.goBack(); await p.getByText(/parts done/).first().waitFor();
      }
      ok(hit.length === 0, `1440px: ${seen} parts opened (the principal's and her parents'), none asks a common-law declaration question ${hit.join(",")}`);
    }
    await p.context().close();
  }
  await b.close(); console.log(fails ? `${fails} FAIL` : "all PASS"); process.exit(fails ? 1 : 0);
})();
