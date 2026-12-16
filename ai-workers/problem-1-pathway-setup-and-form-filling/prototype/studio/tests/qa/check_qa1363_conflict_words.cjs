// qa capability retest QA-1363 (16 Dec): the film's conflict check (scene 3) must say what was searched in plain words,
// with no note about our build ("not connected", "not built here", "not searched yet") and no legal tag meant for us
// ("Unconfirmed: no counsel", "SOR/2022-128", "our rule") (EXPERIENCE §5). Panel before, dialog, panel after.
// FAILS while QA-1363 is open. Recording mode on (IR-1). Saves one "No conflict" check per walk, so run it on an
// isolated golden copy, never :4400:
//   zsh tools/isolated.sh qa_r1363 4474 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_r1363 4474 stop' EXIT && bash tools/demo-golden.sh 4474 && node tests/qa/check_qa1363_conflict_words.cjs 4474 [shots-dir]
// US$0: no model call.
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const fs = require("fs");
const PORT = process.argv[2] || "4474";
const SHOTS = process.argv[3] || "";
const RUN = process.env.QA1363_RUN || "";
const BASE = `http://localhost:${PORT}`;
const BAD = [/not connected/i, /not built/i, /not searched yet/i, /Unconfirmed/i, /no counsel/i, /SOR\/2022/i, /our rule/i, /\bdemo\b/i];
const results = [];
const ok = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const bad = (t) => BAD.filter((r) => r.test(t)).map((r) => String(r));

async function signIn(actorId) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const v = await r.json(); return { token: String(v.token || ""), role: v.role || v.staff?.role || v.member?.role || "" };
}

async function walk(b, label, actorId, width) {
  const { token, role } = await signIn(actorId);
  if (!token) { ok(`${label}: sign in`, false, `no token for ${actorId}`); return; }
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, locale: "en-CA" });
  await c.addInitScript((t) => { localStorage.setItem("xr-demo-recording", "on"); sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await c.newPage();
  const shot = async (n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${RUN}${label}-${n}.png`, fullPage: true }); return `${RUN}${label}-${n}.png`; };
  await p.goto(`${BASE}/front-office/pipeline?recording=on`, { waitUntil: "networkidle" });
  await p.getByText("Daniel Haddad").first().waitFor({ timeout: 30_000 });
  await shot("a-pipeline");
  await p.getByText("Daniel Haddad").first().click(); await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 });
  const panel = p.locator("[data-conflict-panel]"); await panel.waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle");
  await panel.scrollIntoViewIfNeeded();
  const before = (await panel.innerText()).replace(/\s+/g, " ");
  const s1 = await shot("b-panel-before");
  ok(`${label}: panel before the check has no build note or legal tag (role ${role || "?"})`, !bad(before).length, `${bad(before).join(" ") || before.slice(0, 220)}; ${s1}`);
  await panel.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
  const dlg = p.getByRole("dialog", { name: "Run a conflict check" }); await dlg.locator("[data-searched]").waitFor({ timeout: 15_000 });
  const dtext = (await dlg.innerText()).replace(/\s+/g, " ");
  const searched = (await dlg.locator("[data-searched]").innerText()).replace(/\s+/g, " ");
  const s2 = await shot("c-dialog");
  ok(`${label}: dialog says what was searched, no build note or legal tag`, !bad(dtext).length && searched.trim().length > 10, `searched: "${searched.slice(0, 200)}"${bad(dtext).length ? "; bad: " + bad(dtext).join(" ") : ""}; ${s2}`);
  await dlg.getByLabel("No conflict").check(); await dlg.getByRole("button", { name: "Save check" }).click(); await dlg.waitFor({ state: "detached", timeout: 15_000 });
  await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
  const after = (await panel.innerText()).replace(/\s+/g, " ");
  const s3 = await shot("d-panel-after");
  ok(`${label}: panel after the check (result) has no build note or legal tag`, !bad(after).length && /no conflict/i.test(after), `${bad(after).join(" ") || after.slice(0, 220)}; ${s3}`);
  const page = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  ok(`${label}: rest of the prospect page has no "not connected"/"not built here"`, !/not connected|not built/i.test(page), `${s3}`);
  fs.appendFileSync(`${SHOTS || "/tmp"}/texts.txt`, `== ${label}\nBEFORE: ${before}\nDIALOG: ${dtext}\nAFTER: ${after}\n`);
  await c.close();
}

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : launch.launchOptions({ headless: true }));
  try {
    // QA1363_ORDER=staff walks the Case officer first, so the panel before any check is read for Staff too.
    const staff = ["staff-1024", process.env.STAFF_ACTOR || "user-O", 1024];
    const owner = [["owner-1440", "user-R", 1440], ["owner-390", "user-R", 390]];
    for (const [l, a, w] of process.env.QA1363_ORDER === "staff" ? [staff, ...owner] : [...owner, staff]) await walk(b, l, a, w);
  } catch (e) { ok("walk", false, String(e).slice(0, 400)); }
  await b.close();
  const f = results.filter((x) => !x).length;
  console.log(`${f ? "FAIL" : "PASS"}  QA-1363: ${results.length - f}/${results.length} checks`);
  process.exit(f ? 1 : 0);
})();
