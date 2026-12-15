// QA-1141 (qa explore client link 13 Dec; minor sweep E4, 15 Dec): keyboard focus after "Add an entry" and after
// "Remove" on a list part (Education history) stays in the list, never drops to the page (BODY). The 13 Dec check's step
// opens the part by a computed ?part= number that no longer matches the order; this one walks ?part=1.. until the
// Education history part with "Add an entry" shows. Fails while the finding is open; passes when fixed. US$0.
//   zsh studio/tools/isolated.sh qa_x 4473 start --ttl 30 && tsx studio/tests/runtime/setup_visitor_visa.ts 4473 xr_studio_qa_x &&
//   tsx studio/acceptance/lib/setup_vv_m3.ts 4473 xr_studio_qa_x && tsx studio/tests/qa/minor-sweep-e4/check_qa1141_list_focus.ts 4473 xr_studio_qa_x
import { chromium } from "playwright";
import launchLib from "../../../acceptance/lib/launch-options.cjs";
import { openCase, needVisitorVisa, yearsAgo, PORT } from "../../../acceptance/lib/m3.ts";
const c = await openCase(needVisitorVisa(), [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }] as Parameters<typeof openCase>[1]);
const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem("xr-actor", "user-P"); } catch { /* private window */ } });
const p = await ctx.newPage();
let found = 0;
for (let n = 1; n <= 60 && !found; n++) {
  await p.goto(`http://localhost:${PORT}/cases/${c.id}/questionnaire?part=${n}`); await p.waitForLoadState("networkidle");
  const h = (await p.locator("h1, h2").allInnerTexts()).join(" | ");
  if (/education/i.test(h) && await p.getByRole("button", { name: /^Add an entry$/ }).count()) found = n;
}
if (!found) { console.log("STOP  no Education history part with 'Add an entry' found in parts 1-60"); await b.close(); process.exit(2); }
const focused = () => p.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName}${e.textContent ? ":" + e.textContent.trim().slice(0, 30) : ""}` : "none"; });
await p.getByRole("button", { name: /^Add an entry$/ }).focus(); await p.keyboard.press("Enter");
await p.getByRole("button", { name: "Remove" }).first().waitFor({ timeout: 10_000 }); await p.waitForTimeout(800);
const afterAdd = await focused();
await p.getByRole("button", { name: "Remove" }).first().focus(); await p.keyboard.press("Enter");
await p.getByRole("button", { name: "Keep" }).waitFor({ timeout: 10_000 }); await p.waitForTimeout(800);
const afterRemove = await focused();
const okAdd = !afterAdd.startsWith("BODY"), okRemove = afterRemove.startsWith("BUTTON:Keep");
console.log(`${okAdd ? "PASS" : "FAIL"}  QA-1141: after Enter on "Add an entry" focus is in the new entry, not the page — part ${found}, focus ${afterAdd}`);
console.log(`${okRemove ? "PASS" : "FAIL"}  QA-1141: after Enter on "Remove" focus is on "Keep" in the confirm — focus ${afterRemove}`);
await b.close(); process.exit(okAdd && okRemove ? 0 : 1);
