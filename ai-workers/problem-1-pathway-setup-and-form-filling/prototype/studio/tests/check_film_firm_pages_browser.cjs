// FILM-FIRM-PAGES (Lead 3, 15 Dec): QA-1308, QA-1312 and QA-1315 (qa explore film-path, 15 Dec) on the film's firm pages,
// walked as the Sample firm's Owner at 1440 and 390 px on an isolated golden copy (the film's copy), never :4400. The check
// makes the copy golden itself first (tools/demo-golden.sh, about 10 minutes; a second run sweeps nothing), so the suite
// runner's isolated copy is enough. Run from prototype/:
//   zsh studio/tools/isolated.sh screens_ffp 4445 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && node studio/tests/check_film_firm_pages_browser.cjs 4445
// Each line passes once its finding is fixed and failed on main 63f5ecde (the bug):
//   QA-1308 Plan and billing asks nothing of the billing provider on open (no GET …/billing/change-plan) and shows no
//           provider words; Change plan is on; only a press reads it, and a refusal is said then (or the panel opens).
//           Home's "Set up billing" is never Done while Plan and billing still asks for the address or the tax numbers.
//   QA-1312 Home's tasks: no line reads "on Firm"; none is Overdue on the golden copy.
//   QA-1315 Settings: no menu group holds one entry of its own name; across the side menu and the hub, "Security",
//           "Notifications" and "Help & support" each appear once.
// Round 3 (Lead 4, 15 Dec, the fresh review of d6bc3c449f), each failed on that head first:
//   I-1  Home's "Set up billing" words never say "trial" to a firm Plan and billing shows Active.
//   N-3  on a copy with no billing provider the press asks nothing (no request, no console error) and says so in words.
//   N-4  those words say nothing of a "server".
//   N-2  no "Security & your data" left in the app's code or its module-card rows; IR-4's row names the billing rule.
//   Q4   one "Firm" heading on the Settings page (the side menu's group); the hub's group is named by what it holds.
// Read-only on the copy (a press of Change plan reads; it changes nothing). Recording mode on (IR-1). US$0: no model call.
const { chromium } = require("playwright");
const shell = require("./lib/shell.cjs");   // UI-3a: the user menu holds My account (Notifications, Help & support)
const launchLib = require("../acceptance/lib/launch-options.cjs");   // the shared launch options (finds the installed browser)
const PORT = process.argv[2] || "4445";
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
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
/** Every file under dir whose name passes keep. */
const walk = (dir, keep) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const f = path.join(dir, e.name);
  return e.isDirectory() ? (e.name === "node_modules" || e.name === "dist" ? [] : walk(f, keep)) : keep(e.name) ? [f] : [];
});

(async () => {
  // Set-up: the film's copy is the golden copy (pr-suites' CI copy starts plain; CI run 49621494370, part 4: no copy on
  // the port, so the walk had nothing to read). demo-golden.sh refuses any copy that is not a local demo copy.
  console.log(`setting up: the golden demo copy on :${PORT} (tools/demo-golden.sh)…`);
  try { execFileSync("bash", [path.join(__dirname, "..", "tools", "demo-golden.sh"), PORT], { stdio: "inherit", timeout: 25 * 60_000 }); }
  catch (e) { console.log(`FAIL  set-up: tools/demo-golden.sh on :${PORT} (${e.status ?? e.message}); nothing walked`); process.exit(1); }
  const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    // ------------------------------------------------------------------------------------------ N-2 (static)
    const root = path.join(__dirname, "..");
    const code = [...walk(path.join(root, "web/src"), (n) => /\.(tsx?|md)$/.test(n)), ...walk(path.join(root, "api/src"), (n) => /\.(ts|md)$/.test(n))];
    const old = code.filter((f) => fs.readFileSync(f, "utf8").includes("Security & your data")).map((f) => path.relative(root, f));
    ok("N-2", `no "Security & your data" left in web/src or api/src (code, comments, module-card rows)`, old.length === 0, old.join(", "));
    const ir4 = fs.readFileSync(path.join(root, "api/src/platform/MODULE.rows/IR-4.md"), "utf8");
    ok("N-2", "IR-4's module-card row names the billing item's rule (the address and the tax numbers, not ACTIVE alone)", /tax numbers/.test(ir4) && /address/.test(ir4), ir4.slice(0, 120));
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
      const consoleErrors = [];
      p.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
      const ready = await p.evaluate(async () => { const t = JSON.parse(sessionStorage.getItem("xr-staff-session") || "{}").token;
        const r = await fetch("/api/platform/billing", { headers: { authorization: `Bearer ${t}` } }); return (await r.json()).planChangeReady === true; });
      const active = /\bActive\b/.test(onOpen);
      await button.click();
      const after = await Promise.race([
        p.locator("[data-change-note]").waitFor({ timeout: 20_000 }).then(() => "note"),
        p.getByRole("dialog", { name: "Change plan" }).waitFor({ timeout: 20_000 }).then(() => "panel"),
      ]).catch(() => "nothing");
      const note = after === "note" ? words(await p.locator("[data-change-note]").innerText()) : "";
      ok("QA-1308", `the press answers: the panel, or the refusal in words with focus on it @${w}`,
        after === "panel" || (after === "note" && note.length > 0 && await p.evaluate(() => !!document.activeElement?.querySelector("[data-change-note]"))), `${after}: ${note.slice(0, 90)}`);
      ok("N-3", `with no billing provider the press asks nothing (no change-plan request, no console error); with one it reads once @${w}`,
        ready ? reads.length === 1 : reads.length === 0 && consoleErrors.length === 0, `ready=${ready}, reads=${reads.length}, console errors=${consoleErrors.length}`);
      ok("N-4", `the refusal's words say nothing of a server @${w}`, after !== "note" || !/server/i.test(note), note.slice(0, 120));
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-billing-pressed@${w}.png`, fullPage: true });
      if (after === "panel") await p.keyboard.press("Escape");
      const asks = (await p.locator("[data-address-missing], [data-tax-needed], [data-tax-address-first]").count()) > 0;
      await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
      const section = await p.locator("[data-firm-ready]").count(), item = p.locator('[data-firm-ready-item="billing"]');
      const homeDone = section === 0 ? true : await item.count() ? (await item.getAttribute("data-firm-ready-done")) === "yes" : null;
      const itemWords = section && await item.count() ? words(await item.innerText()) : "";
      ok("I-1", `Home's "Set up billing" never says "trial" to a firm Plan and billing shows Active @${w}`, !active || !/trial/i.test(itemWords), `active=${active}: ${itemWords.slice(0, 120)}`);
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
      // UI-4b (#7786): below 768 px the side menu is in the drawer the header's "Open menu" opens.
      if (w < 768) { await p.locator("header [data-menu-button]").click(); await p.locator("[data-menu-drawer] nav[data-nav-group]").first().waitFor({ timeout: 10_000 }); }
      const groups = await p.locator("nav[data-nav-group]:visible").evaluateAll((ns) => ns.map((n) => ({
        label: (n.getAttribute("aria-label") || "").replace(/ sections$/, ""), entries: Array.from(n.querySelectorAll("a:not([data-nav-group-home])")).map((a) => a.innerText.trim()) })));
      // NAV-HOME-FIX (R1.80, the tech lead on #7525): the Work group's heading is itself the link to /home (data-nav-group-home);
      // it is the group's name, not an entry under it, so it is not counted as one.
      const echo = groups.filter((g) => g.entries.includes(g.label));
      ok("QA-1315", `no side-menu group holds an entry of its own name @${w}`, groups.length > 0 && echo.length === 0, groups.map((g) => `${g.label}: ${g.entries.join(", ")}`).join(" / ").slice(0, 200));
      const heads = await p.locator("[data-settings-hub] h2").allInnerTexts();
      const firmHeads = [...groups.map((g) => g.label), ...heads.map((h) => h.trim())].filter((h) => h === "Firm");
      ok("Q4", `one "Firm" heading on the Settings page (side-menu groups and hub groups together) @${w}`, firmHeads.length === 1, `side: ${groups.map((g) => g.label).join(", ")}; hub: ${heads.join(", ")}`);
      const links = await p.locator("nav[data-nav-group]:visible a, [data-settings-hub] a:visible").evaluateAll((as) => as.map((a) => a.innerText.trim()));
      // UI-3a (#7789): My account's entries (Notifications, Help & support among them) are in the user menu; it is counted too.
      if (w < 768) await shell.closePhoneMenu(p);
      await shell.openUserMenu(p);
      links.push(...await p.locator(`${shell.SEL.userMenu} [data-account-section]`).evaluateAll((as) => as.map((a) => a.innerText.trim())));
      await shell.closeUserMenu(p);
      const times = (re) => links.filter((t) => re.test(t)).length;
      const n = { security: times(/\bSecurity\b/), notifications: times(/^Notifications\b/), help: times(/^Help\b/) };
      ok("QA-1315", `side menu, user menu and hub together: Security, Notifications and Help & support once each @${w}`, n.security === 1 && n.notifications === 1 && n.help === 1, JSON.stringify(n));
      await p.screenshot({ path: `${process.env.SHOTS || "/tmp"}/ffp-settings@${w}.png`, fullPage: true });
      await c.close();
    }
  } finally { await b.close(); }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
