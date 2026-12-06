import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [, , url, out, width = "1440", actor = "", token = "", tokKey = "xr-staff-session"] = process.argv;
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: +width, height: +width < 600 ? 812 : 900 } });
if (actor) await c.addInitScript((a) => localStorage.setItem("xr-actor", a), actor);
if (token) await c.addInitScript(([k, t]) => sessionStorage.setItem(k, JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })), [tokKey, token]);
const p = await c.newPage(); await p.goto(url, { waitUntil: "networkidle" }).catch(e=>console.log(e+"")); await p.waitForTimeout(800);
await p.screenshot({ path: out, fullPage: !process.env.VIEW, type: "jpeg", quality: 60 });
console.log("TITLE:", await p.title(), "URL:", p.url()); console.log((await p.locator("body").innerText()).slice(0, 3000)); await b.close();
