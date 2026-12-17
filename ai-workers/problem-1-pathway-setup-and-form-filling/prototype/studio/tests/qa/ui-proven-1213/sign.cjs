// PL-13 walk as the client on a phone (375×812, touch): emailed link → code → consent → sign → pay step. Read only what is seen.
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const [port, out, token, email, run = "1"] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
let pass = 0, fail = 0;
const step = (n, ok, d) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  sign ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 300) : ""}`); };
const inbox = async () => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(email)}`)).json().catch(() => ({}))).messages ?? []);
const shot = (p, n) => run === "1" ? p.screenshot({ path: `${out}/PL-13-walk-${n}.png` }) : null;
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.route(/stripe\.com|boldsign\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const words = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
  const axe = async (n) => { const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; step(`axe at ${n}: no violation (any impact)`, v.length === 0, v.map((x) => `${x.id}/${x.impact}/${x.nodes.length}`)); };
  try {
    let t = Date.now(); await p.goto(`${BASE}/sign/${token}`); await p.locator("[data-sign-state]").first().waitFor();
    step("open the emailed link: what you sign, the fee and the first step are on the page", /retainer agreement to sign/.test(await words()) && /Send me a code/.test(await words()), { ms: Date.now() - t });
    const state0 = await p.locator("[data-sign-state]").first().getAttribute("data-sign-state");
    if (state0 !== "to_pay" && state0 !== "signed") {
      const before = (await inbox()).length;
      const send = p.getByRole("button", { name: "Send me a code" });
      const sb = await send.boundingBox(); step("primary 'Send me a code' is at least 44 px tall at 375 (UXL-09, P-795)", sb.height >= 44, sb);
      await send.tap(); await send.tap({ timeout: 1500 }).catch(() => {});   // a double tap
      const code = p.getByLabel("Code from the email"); await code.waitFor();
      await p.waitForTimeout(1500);
      const sent = (await inbox()).length - before;
      step("double tap on 'Send me a code' sends one code email (not two)", sent === 1, { emails: sent });
      await shot(p, "1-code"); await axe("code asked");
      await code.fill("12 34 56"); await p.getByRole("button", { name: "Confirm code" }).tap(); await p.waitForTimeout(800);
      const w = await words();
      step("messy input '12 34 56' (spaces): refused only as a wrong code, in words on the field, the typed value kept (UXL-13, BIC-13)", /code is not right|not right/i.test(w) && (await code.inputValue()).length > 0, { val: await code.inputValue(), msg: w.match(/[^.]*not right[^.]*\./i)?.[0] });
      await shot(p, "2-wrong-code");
      let c = ""; for (let i = 0; i < 20 && !c; i++) { const all = await inbox(); c = all.slice(0, Math.max(0, all.length - before)).map((m) => m.body.match(/\b(\d{6})\b/)?.[1]).find(Boolean) ?? ""; if (!c) await p.waitForTimeout(500); }
      // reload mid-action: is the code step kept?
      await p.reload(); await p.locator("[data-sign-state]").first().waitFor(); await p.waitForTimeout(500);
      const afterReload = await words();
      step("reload mid-step: the page says where the client is (code step kept, or Send me a code again)", /Code from the email|Send me a code/.test(afterReload), afterReload.slice(200, 420));
      if (!(await p.getByLabel("Code from the email").count())) { const b2 = (await inbox()).length; await p.getByRole("button", { name: "Send me a code" }).tap(); await p.getByLabel("Code from the email").waitFor(); for (let i = 0; i < 20; i++) { const all = await inbox(); const m = all.slice(0, Math.max(0, all.length - b2)).map((m) => m.body.match(/\b(\d{6})\b/)?.[1]).find(Boolean); if (m) { c = m; break; } await p.waitForTimeout(500); } }
      await p.getByLabel("Code from the email").fill(run === "2" ? c.slice(0, 3) + " " + c.slice(3) : c); await p.getByRole("button", { name: "Confirm code" }).tap(); if (run === "2") { await p.waitForTimeout(1500); const ok2 = await p.getByRole("checkbox").count(); step("UXL-13: the right code typed as \"123 456\" (a space) is accepted", ok2 === 1, (await words()).match(/[^.]*not right[^.]*\./)?.[0] ?? "accepted"); if (!ok2) { await p.getByLabel("Code from the email").fill(c); await p.getByRole("button", { name: "Confirm code" }).tap(); } }
      await p.getByRole("checkbox").waitFor({ timeout: 15000 });
      step("the emailed code confirms; step 2 'Agree to sign electronically' shows", true);
      await p.getByRole("button", { name: "Continue to sign" }).tap(); await p.waitForTimeout(400);
      const w2 = await words();
      step("Continue without the tick: told what to do, on the box, in plain words", /Tick the box/.test(w2), w2.match(/[^.]*Tick the box[^.]*\./)?.[0]);
      await shot(p, "3-consent-error"); await axe("consent with its error");
      const cb = await p.getByRole("checkbox").boundingBox(); step("QA-924: consent checkbox ≥ 24 px", cb.width >= 23.5 && cb.height >= 23.5, cb);
      const cont = await p.getByRole("button", { name: "Continue to sign" }).boundingBox(); step("primary 'Continue to sign' ≥ 44 px tall at 375", cont.height >= 44, cont);
      await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Continue to sign" }).tap();
      await p.locator("[data-signing-frame]").waitFor({ timeout: 15000 });
      const frame = p.frameLocator("[data-signing-frame]"); await frame.getByRole("button", { name: "Sign" }).waitFor({ timeout: 15000 });
      await shot(p, "4-signing-frame");
      const fw = await p.evaluate(() => { const f = document.querySelector("[data-signing-frame]"); const r = f.getBoundingClientRect(); return { w: r.width, h: r.height, scrollW: document.documentElement.scrollWidth }; });
      step("signing frame fits the phone (no sideways scroll)", fw.scrollW <= 376, fw);
      await frame.getByRole("button", { name: "Sign" }).tap();
      await p.locator("[data-sign-state='to_pay'], [data-sign-state=signed]").first().waitFor({ timeout: 30000 }).catch(() => {});
      if (!(await p.locator("[data-sign-state='to_pay'], [data-sign-state=signed]").count())) { await p.reload(); await p.locator("[data-sign-state]").first().waitFor(); }
    }
    const w4 = await words();
    step("after signing: the same link shows the pay step with the invoice and amount, one Pay button", /2\. Pay/.test(w4) && /INV-/.test(w4) && (await p.getByRole("button", { name: /^pay/i }).count()) === 1, w4.slice(0, 320));
    await shot(p, "5-pay-step"); await axe("pay step");
    const pb = await p.getByRole("button", { name: /^pay/i }).boundingBox(); step("primary Pay ≥ 44 px tall at 375", pb && pb.height >= 44, pb);
    await p.goBack(); await p.waitForTimeout(800); await p.goForward().catch(() => {}); await p.waitForTimeout(800);
    step("back then forward: the page still shows the pay step (no re-signing offered)", !/Send me a code/.test(await words()) || /Pay/.test(await words()), (await words()).slice(0, 200));
    // a second tab on the same link
    const p2 = await ctx.newPage(); await p2.goto(`${BASE}/sign/${token}`); await p2.locator("[data-sign-state]").first().waitFor();
    step("a second tab on the same link shows the same state (signed, to pay)", /Pay/.test(await p2.locator("body").innerText()), (await p2.locator("[data-sign-state]").first().getAttribute("data-sign-state")));
    // wrong token
    const p3 = await ctx.newPage(); await p3.goto(`${BASE}/sign/${token.slice(0, -3)}abc`); await p3.waitForTimeout(2000);
    const w5 = (await p3.locator("body").innerText()).replace(/\s+/g, " ");
    step("a broken link says so in plain words and what to do", /not|expired|ask|contact/i.test(w5), w5.slice(0, 300));
    await p3.screenshot({ path: `${out}/PL-13-walk-6-broken-link.png` }).catch(() => {});
    step("no page error", errs.length === 0, errs);
  } catch (e) { step("walk ran to the end", false, String(e).slice(0, 300)); }
  await b.close(); console.log(`sign run ${run}: ${pass} pass, ${fail} fail`);
})();
