// FILM-FIRM-PAGES (Lead 3, 15 Dec): QA-1308, QA-1312 and QA-1315 (qa explore film-path, 15 Dec) on the film's firm pages,
// walked as the Sample firm's Owner at 1440 and 390 px on an isolated golden copy (the film's copy), never :4400:
//   zsh tools/isolated.sh scr_ffp 4445 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh scr_ffp 4445 stop' EXIT && bash tools/demo-golden.sh 4445 && node tests/check_film_firm_pages_browser.cjs 4445
// Each line passes once its finding is fixed and failed on main 63f5ecde (the bug):
//   QA-1308 Plan and billing asks nothing of the billing provider on open (no GET …/billing/change-plan) and shows no
//           provider words; Change plan is on; only a press reads it, and a refusal is said then (or the panel opens).
//           Home's "Set up billing" is never Done while Plan and billing still asks for the address or the tax numbers.
//   QA-1312 Home's tasks: no line reads "on Firm"; none is Overdue on the golden copy.
//   QA-1315 Settings: no menu group holds one entry of its own name; across the side menu and the hub, "Security",
//           "Notifications" and "Help & support" each appear once.
// Read-only on the copy (a press of Change plan reads; it changes nothing). Recording mode on (IR-1). US$0: no model call.
const { chromium } = require("playwright");
const launchLib = require("../acceptance/lib/launch-options.cjs");   // the shared launch options (finds the installed browser)
const PORT = process.argv[2] || "4445";
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const results = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}${detail ? `  (${detail})` : ""}`); };

async function signedIn(b, width) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
  await c.addInitScript(() => { if (!sessionStorage.getItem("ffp-init")) { localStorage.removeItem("xr-demo-recording"); sessionStorage.setItem("ffp-init", "1"); } });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
const words = (s) => (s || "").replace(/\s+/g, " ").trim();

(async () => {
  const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    for (const w of [1440, 390]) {
      const { c, p } = await signedIn(b, w);
      // ------------------------------------------------------------------------------------------ QA-1308
      const reads = [];
      p.on("request", (r) => { if (r.method() === "GET" && new URL(r.url()).pathname === "/api/platform/billing/change-plan") reads.push(r.url()); });
      await p.goto(`${BASE}/settings/billing`, { waitUntil: "networkidle" });
      await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 }); await p.waitForTimeout(500);
      const onOpen = words(await p.locator("main").innerText());
      const button = p.locator("[data-change-plan]");
      const quiet = reads.length === 0 && !/billing provider|not set up on this server|couldn't read your plan's billing/i.test(onOpen) && await button.count() === 1 && await button.isEnabled();
      ok("QA-1308", `Plan and billing on open: no change-plan read, no provider words, Change plan on @${w}`, quiet, `reads=${reads.length}`);
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-billing-open@${w}.png`, fullPage: true });
      await button.click();
      const after = await Promise.race([
        p.locator("[data-change-note]").waitFor({ timeout: 20_000 }).then(() => "note"),
        p.getByRole("dialog", { name: "Change plan" }).waitFor({ timeout: 20_000 }).then(() => "panel"),
      ]).catch(() => "nothing");
      const note = after === "note" ? words(await p.locator("[data-change-note]").innerText()) : "";
      ok("QA-1308", `the press reads the state once and answers: the panel, or the refusal in words with focus on it @${w}`,
        reads.length === 1 && (after === "panel" || (after === "note" && note.length > 0 && await p.evaluate(() => !!document.activeElement?.querySelector("[data-change-note]")))), `${after}: ${note.slice(0, 90)}`);
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-billing-pressed@${w}.png`, fullPage: true });
      if (after === "panel") await p.keyboard.press("Escape");
      const asks = (await p.locator("[data-address-missing], [data-tax-needed], [data-tax-address-first]").count()) > 0;
      await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
      const section = await p.locator("[data-firm-ready]").count(), item = p.locator('[data-firm-ready-item="billing"]');
      const homeDone = section === 0 ? true : await item.count() ? (await item.getAttribute("data-firm-ready-done")) === "yes" : null;
      ok("QA-1308", `Home's "Set up billing" agrees with Plan and billing (never Done while that page asks for something) @${w}`, homeDone !== null && !(homeDone && asks), `home done=${homeDone}, billing asks=${asks}`);
      // ------------------------------------------------------------------------------------------ QA-1312
      await p.locator("[data-home-tasks]").waitFor({ timeout: 30_000 });
      const tasks = await p.locator("[data-home-task]").evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
      ok("QA-1312", `Home's tasks never read "on Firm" @${w}`, tasks.every((t) => !/ on Firm\b/.test(t)), tasks.join(" | ").slice(0, 160));
      ok("QA-1312", `no Overdue task on the golden copy's Home @${w}`, tasks.every((t) => !/Overdue/.test(t)), `${tasks.length} task(s)`);
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-home@${w}.png`, fullPage: true });
      // ------------------------------------------------------------------------------------------ QA-1315
      await p.goto(`${BASE}/platform/settings`, { waitUntil: "networkidle" });
      await p.locator("[data-settings-hub]").waitFor({ timeout: 30_000 }); await p.waitForTimeout(400);
      const groups = await p.locator("nav[data-nav-group]:visible").evaluateAll((ns) => ns.map((n) => ({
        label: (n.getAttribute("aria-label") || "").replace(/ sections$/, ""), entries: Array.from(n.querySelectorAll("a")).map((a) => a.innerText.trim()) })));
      const echo = groups.filter((g) => g.entries.includes(g.label));
      ok("QA-1315", `no side-menu group holds an entry of its own name @${w}`, groups.length > 0 && echo.length === 0, groups.map((g) => `${g.label}: ${g.entries.join(", ")}`).join(" / ").slice(0, 200));
      const links = await p.locator("nav[data-nav-group]:visible a, [data-settings-hub] a:visible").evaluateAll((as) => as.map((a) => a.innerText.trim()));
      const times = (re) => links.filter((t) => re.test(t)).length;
      const n = { security: times(/\bSecurity\b/), notifications: times(/^Notifications\b/), help: times(/^Help\b/) };
      ok("QA-1315", `side menu and hub together: Security, Notifications and Help & support once each @${w}`, n.security === 1 && n.notifications === 1 && n.help === 1, JSON.stringify(n));
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-settings@${w}.png`, fullPage: true });
      await c.close();
    }
  } finally { await b.close(); }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
