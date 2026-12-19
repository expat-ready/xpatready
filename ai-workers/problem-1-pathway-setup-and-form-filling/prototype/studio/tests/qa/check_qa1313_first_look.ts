// QA-RETEST-FILM1-B round 4 (qa, 19 Dec; item R1.80): QA-1313's "first look at the Configurator", walked by screens as
// the Configuration author at 1440 and 390 px, read-only, a shot at each. Each line is one item of the row:
//   the combination cards show their whole path (no "…"); the combination page's place line starts Content › Retail;
//   a live Visitor visa never reads "no page offers this yet" or "its setup has changed since they were loaded";
//   Forms library never "Founder P-171"; no "Named by the sample loader" anywhere on the walk.
// "Smart questionnaire (SQR)" is the product's own name (PRODUCT.md, P-271), so it is not judged here (P-70).
// Golden copy (tools/demo-golden.sh). Sample data, live AI off, US$0. An isolated copy only, never :4400.
//   npx tsx tests/qa/check_qa1313_first_look.ts <port> <shots dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = process.argv[2] ?? "4476", SHOTS = process.argv[3] ?? "/tmp/qa1313-shots", BASE = `http://localhost:${PORT}`;
mkdirSync(SHOTS, { recursive: true });
const results: boolean[] = [];
const ok = (name: string, pass: boolean, detail: unknown = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : ` — ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)}`}`); };
const BAD = /no page offers this yet|its setup has changed since they were loaded|Founder P-171|Named by the sample loader/;

(async () => {
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  for (const width of [1440, 390]) {
    const W = `${width} px`;
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
    await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-A"); });
    const p = await ctx.newPage();
    try {
      await p.goto(`${BASE}/content`, { waitUntil: "networkidle" });
      await p.locator("[data-card-act]").first().waitFor({ timeout: 30000 });
      const texts = (await p.locator("[data-card-act]").evaluateAll((as) => as.map((a) => (a.parentElement as HTMLElement | null)?.innerText ?? ""))).map((t) => t.replace(/\s+/g, " "));
      await p.screenshot({ path: `${SHOTS}/qa1313-content-${width}.png` });
      ok(`QA-1313 (${W}): no combination card cuts its path with "…"`, texts.length > 0 && texts.every((t) => !/…/.test(t)), texts.filter((t) => /…/.test(t)).slice(0, 3).concat(texts.length ? [] : ["no card"]));
      const open = p.locator("[data-card-button][aria-label$=': Visitor visa']");
      await ((await open.count()) ? open.first() : p.locator("[data-card-button]").first()).click();
      await p.waitForURL(/\/c\//, { timeout: 30000 });
      await p.waitForTimeout(1500);
      const page = await p.locator("body").innerText();
      await p.screenshot({ path: `${SHOTS}/qa1313-combination-${width}.png`, fullPage: true });
      const place = (page.match(/Content\s*›[\s\S]{0,120}/)?.[0] ?? "no place line").replace(/\s+/g, " ");
      ok(`QA-1313 (${W}): the combination page's place line starts Content › Retail`, /^Content\s*›\s*Retail\s*›/.test(place), place.slice(0, 200));
      ok(`QA-1313 (${W}): the Visitor visa page has none of the row's demo or loader words`, !BAD.test(page), page.match(BAD)?.[0] ?? "");
      await p.goto(`${BASE}/library/forms`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1500);
      const lib = await p.locator("body").innerText();
      await p.screenshot({ path: `${SHOTS}/qa1313-forms-library-${width}.png` });
      ok(`QA-1313 (${W}): Forms library never reads "Founder P-171"`, !/Founder P-171/.test(lib) && /Founder's answer/.test(lib), lib.match(/Founder[^\n]{0,30}/)?.[0] ?? "no basis tag seen");
    } catch (e) { ok(`(${W}) the walk ran to the end`, false, String((e as Error)?.message ?? e)); }
    await ctx.close();
  }
  await browser.close();
  const failed = results.filter((x) => !x).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
