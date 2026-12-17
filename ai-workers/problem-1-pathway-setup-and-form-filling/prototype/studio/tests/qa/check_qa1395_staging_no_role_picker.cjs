// QA-1395 (qa after-merge 17 Dec 21:00 IST; P-1045, PF-123): staging is the product, so no page offers the simulated role
// picker. Signed out, read only: nothing is clicked, typed or submitted, no sign-in is made.
//   R1 /sign-in on staging is not "Who are you today?" and names no simulated person (fails on main 3c297eaf2's staging);
//   R2 the firm sign-in (/home, signed out) shows Email and Password and no picker (passes today);
//   R3 /sign-up shows the trial form or a calm "opens soon" note, never "not open here" (QA-1374; passes today).
// Each at 1440 and 390 px. Run: node studio/tests/qa/check_qa1395_staging_no_role_picker.cjs [base-url]
// (default https://app.staging.lab.expatready.com; the session's network must allow that host). Never :4400.
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "https://app.staging.lab.expatready.com").replace(/\/$/, "");
if (/:4400\b/.test(BASE)) { console.error("refused: never the shared demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name, good, detail) => { if (good) pass++; else fail++; console.log(`${good ? "PASS" : "FAIL"}  ${name} — ${detail}`); };
(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  try {
    for (const width of [1440, 390]) {
      const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
      const read = async (path) => {
        await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
        await page.waitForTimeout(500);
        return { h1: (await page.locator("h1").first().innerText().catch(() => "")).trim(), text: (await page.locator("body").innerText()).replace(/\s+/g, " ") };
      };
      let r = await read("/sign-in");
      ok(`R1 ${width} /sign-in offers no simulated role picker`, !/Who are you today|Simulated people|Pick a role/i.test(r.text), `h1 "${r.h1}"`);
      r = await read("/home");
      const fields = await page.locator("input:visible").evaluateAll((es) => es.map((e) => (e.labels?.[0]?.innerText || e.type || "").trim()));
      ok(`R2 ${width} signed out /home is the firm sign-in`, /Sign in to your firm/i.test(r.h1) && fields.some((f) => /email/i.test(f)) && fields.some((f) => /password/i.test(f)) && !/Who are you today/i.test(r.text), `h1 "${r.h1}", fields ${JSON.stringify(fields)}`);
      r = await read("/sign-up");
      ok(`R3 ${width} /sign-up is the form or a calm note`, !/not open here/i.test(r.text) && (/open soon/i.test(r.text) || (await page.locator("input:visible").count()) >= 3), `h1 "${r.h1}"`);
    }
  } finally { await browser.close(); }
  console.log(`check_qa1395_staging_no_role_picker: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
