// QA-875 (qa capability R1.117, 5 Dec 2026): the invite email's link, /system/accept-invite#token=…, opens the firm
// Studio's shell (Content, Configure, "Acting as" the demo personas) instead of a console page about the invite. Fails
// while open; passes once the link opens our console's accept-invite page (PF-117 part 3) or at least a console page.
// Run from prototype/: zsh studio/tools/isolated.sh qa117 4471 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local
//   && tsx studio/tests/qa/qa_r117_qa875.ts 4471     (never :4400; GET only; no model call, US$0)
import { chromium } from "playwright";
import { recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4471);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
await page.goto(`http://localhost:${PORT}/system/accept-invite#token=${"x".repeat(43)}`);
await page.waitForLoadState("networkidle");
const text = await page.locator("body").innerText();
ok("QA-875 (SA-7-5): the invite link does not open the firm Studio's shell", !/Acting as/.test(text) && !/Program structure/.test(text), text.slice(0, 160));
ok("QA-875 (SA-7-5): the invite link's page speaks about the invite", /invite/i.test(text), text.slice(0, 160));
await browser.close();
process.exit(summary() ? 1 : 0);
