const S = "/home/user/xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio";
const { chromium } = require(S + "/node_modules/playwright"); const fs = require("fs");
const css = process.argv[2] ? fs.readFileSync(process.argv[2], "utf8") : "";
(async () => { const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
 const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true })).newPage();
 const F = "890dd2bd-9ab8-4eee-ba30-b87d1489f77b"; const out = {};
 for (const [k, path, who] of [["S-A", "/", "user-A"], ["S-B", "/structure", "user-A"], ["S-C", "/cases", "user-O"], ["S-D", `/cases/${F}`, "user-O"], ["S-E", `/cases/${F}/questionnaire`, "user-P"]]) {
  await p.goto("http://localhost:4466"); await p.evaluate((a) => localStorage.setItem("xr-actor", a), who);
  await p.goto("http://localhost:4466" + path); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1200);
  if (css) { await p.addStyleTag({ content: css }); await p.waitForTimeout(300); }
  out[k] = await p.evaluate(() => {
   const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
   const panels = [...document.querySelectorAll("main [class~='border'][class*='rounded']")].filter((e) => vis(e) && e.getBoundingClientRect().height > 60 && e.getBoundingClientRect().top < innerHeight);
   const res = panels.map((pn) => { const s = new Set(); for (const e of pn.querySelectorAll("*")) { if (!vis(e)) continue; if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) s.add(getComputedStyle(e).fontSize); } return [...s].sort(); });
   return { panels: res.length, over3: res.filter((x) => x.length > 3).length, max: Math.max(0, ...res.map((x) => x.length)), worst: res.sort((a, b) => b.length - a.length)[0] };
  });
 } console.log(JSON.stringify(out)); await b.close(); })();
