// UI-7 (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.3, §7, §8 row UI-7, §13 G8/G15;
// P-1078 look-OK, P-1059): Plan and billing drawn as design/mockups/billing-{1440,390}.png, walked as the Sample firm's
// Owner with recording on (the film's view), on an isolated copy (never :4400). Done-when, word for word as the checks:
//   B1 "one primary": the page header holds the page's only filled button, Manage plan and billing (the Owner's), at the
//      right of the title at 1440 and as the first full-width row at 390; nothing else on the page is filled;
//      fail: a second filled button planted in a card is caught by the same judge;
//   B2 "cards": the plan, the business address, the sales tax numbers and the invoices are each a card (white, 1 px border,
//      12 px corners, 24 px inside at 1440, 16 px at 390) with an 18 px / 600 heading;
//   B3 "Payment card On file / Not on file": the plan card has a Payment card row whose words follow the record's cardOnFile
//      (On file, Not on file) and a seats meter; no "Update card or pay" button where a card is on file and nothing is owed;
//   B4 "an empty state for invoices": with no invoices the card shows the empty state (icon, "No invoices yet.", one line);
//   B5 "crumb Settings": the trail starts at "Settings", a link to the hub (/platform/settings), and the title names the page. G8's parents-only
//      trail (no "Plan and billing" after it) is the frame's, UI-1b: PlatformFrame adds the page's own crumb on every page;
//   B6 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical at 1440 and 390; at 320 no sideways scroll.
// Sample firm and Sample staff only; US$0, no model call, live AI off, no Stripe call (the billing read is rewritten in the
// browser for B3's two states). Shots (deviceScaleFactor 1) to SHOTS if set: billing-1440.png, billing-390.png.
//   zsh studio/tools/isolated.sh screens_ui7 4451 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui7_billing_browser.ts 4451
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4451);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();

async function signedIn(b: Browser, width: number, billing?: Record<string, unknown>) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  if (billing) await p.route("**/api/platform/billing", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), ...billing } }); });
  return { c, p };
}
async function open(p: Page) {
  await p.goto(`${BASE}/settings/billing`, { waitUntil: "networkidle" });
  await p.locator("[data-billing-summary]").waitFor({ timeout: 20_000 });
  await p.locator("[data-invoices-empty], [data-invoice], [data-invoices-error]").first().waitFor({ timeout: 20_000 });
}

/** What B1, B2 and B5 judge, read from the page as it is drawn. */
const measure = (p: Page) => p.evaluate(() => {
  const primary = getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim();
  const probe = document.createElement("span"); probe.style.color = primary; document.body.append(probe); const primaryRgb = getComputedStyle(probe).color; probe.remove();
  const main = document.querySelector("main")!;
  const filled = [...main.querySelectorAll("button, a")].filter((e) => (e as HTMLElement).offsetParent !== null && getComputedStyle(e).backgroundColor === primaryRgb)
    .map((e) => ({ text: (e.textContent || "").trim(), inHeader: !!e.closest("[data-page-actions]"), ...(({ left, right, width, height, top }) => ({ left, right, width, height, top }))(e.getBoundingClientRect()) }));
  const head = document.querySelector("[data-page-scaffold]");
  const headBox = head?.getBoundingClientRect() ?? null;
  const cards = ["[data-billing-summary]", "[data-address-card]", "[data-tax-card]", "[data-invoices-card]"].map((sel) => {
    const e = document.querySelector(sel); if (!e) return { sel, found: false };
    const s = getComputedStyle(e), h = e.querySelector("h2"), hs = h ? getComputedStyle(h) : null;
    return { sel, found: true, radius: s.borderTopLeftRadius, border: s.borderTopWidth, pad: s.paddingTop, bg: s.backgroundColor, h2: hs ? `${hs.fontSize}/${hs.fontWeight}` : null };
  });
  const trail = [...document.querySelectorAll("nav[aria-label='Path'] a, nav[aria-label='Path'] span:not([aria-hidden])")].map((e) => (e.textContent || "").trim()).filter(Boolean);
  const title = document.querySelector("main h1")?.textContent?.trim() ?? null;
  return { filled, headLeft: headBox?.left ?? 0, headRight: headBox?.right ?? 0, cards, trail, title, hasHeader: !!head };
});
type M = Awaited<ReturnType<typeof measure>>;
const onePrimary = (m: M) => m.filled.length === 1 && m.filled[0].inHeader && /Manage plan and billing/.test(m.filled[0].text);
const cardsOk = (m: M, pad: string) => m.cards.every((c) => c.found && c.radius === "12px" && c.border === "1px" && c.pad === pad && c.bg === "rgb(255, 255, 255)" && c.h2 === "18px/600");
const trailOk = (m: M) => m.title === "Plan and billing" && m.trail[0] === "Settings";
/** A locator's words, or null when it is not on the page (main: the check fails, never stops). */
const txt = (p: Page, sel: string) => p.locator(sel).first().innerText({ timeout: 3_000 }).then((t) => t.trim(), () => null);
const axeBad = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length}`);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // --------------------------------------------------------------------------- 1440, a card on file (the mockup's state)
  {
    const { c, p } = await signedIn(b, 1440, { cardPayments: true, cardOnFile: true });
    await open(p);
    const m = await measure(p);
    ok("UI-7 B1: at 1440 the page header holds the one filled button, Manage plan and billing, at the right of the title", onePrimary(m) && Math.abs(m.filled[0].right - m.headRight) <= 1, m.filled);
    ok("UI-7 B2: at 1440 plan, address, tax numbers and invoices are cards (white, 1 px, 12 px corners, 24 px inside) with 18/600 headings", cardsOk(m, "24px"), m.cards);
    ok("UI-7 B3: card on file: the plan card says \"Payment card\" \"On file\" and shows the seats meter",
      (await txt(p, "[data-billing-card]")) === "On file" && (await p.locator("dt", { hasText: "Payment card" }).count()) === 1 && (await p.locator("[data-seats-meter]").count()) === 1);
    ok("UI-7 B3 (G15): card on file and nothing owed: no separate card button", (await p.locator("[data-stripe=card]").count()) === 0 && !/Update card or pay/.test(await p.locator("main").innerText()));
    ok("UI-7 B3: the note under the plan says Manage plan and billing changes the card, in this tab, and that the person comes back",
      (await txt(p, "[data-stripe-hint]")) === "To change the card or pay, use Manage plan and billing. It opens our payment provider's secure page in this tab. You come back here when you finish.");
    const empty = p.locator("[data-invoices-empty]");
    ok("UI-7 B4: no invoices: the Invoices card shows its empty state (icon, \"No invoices yet.\", one line)",
      (await empty.count()) === 1 && (await empty.locator("svg").count()) === 1 && /^No invoices yet\.\s*(Your first invoice appears here on \d{1,2} \w{3} \d{4}\.|Your invoices appear here once your firm is billed\.)$/.test((await txt(p, "[data-invoices-empty]")) ?? ""), await txt(p, "[data-invoices-empty]"));
    ok("UI-7 B5 (G8): the trail starts at \"Settings\" and the title names the page", trailOk(m) && (await p.locator("nav[aria-label='Path'] a", { hasText: "Settings" }).first().getAttribute("href", { timeout: 3_000 }).catch(() => null)) === "/platform/settings", { trail: m.trail, title: m.title });
    const bad = await axeBad(p);
    ok("UI-7 B6: axe finds 0 serious or critical at 1440", bad.length === 0, bad);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/billing-1440.png` });
    // B1 fail: the same judge on a second filled button planted in the plan card.
    await p.evaluate(() => { const x = document.querySelector("[data-page-actions] button, [data-stripe=portal]")?.cloneNode(true) as HTMLElement | undefined; if (x) document.querySelector("[data-billing-summary]")?.append(x); });
    ok("UI-7 B1 fail: a second filled button planted in a card is caught", !onePrimary(await measure(p)));
    await c.close();
  }
  // --------------------------------------------------------------------------- 1440, no card yet (a trial): the film's state
  {
    const { c, p } = await signedIn(b, 1440, { cardPayments: true, cardOnFile: false, status: "TRIAL" });
    await open(p);
    const m = await measure(p);
    ok("UI-7 B3: no card: the plan card says \"Payment card\" \"Not on file\"", (await txt(p, "[data-billing-card]")) === "Not on file");
    ok("UI-7 B1: no card: still one filled button; FILM-BILLING-WALK's [data-stripe=card] (Add a card) is on the page, outlined", onePrimary(m) && (await txt(p, "[data-stripe=card]")) === "Add a card", m.filled);
    // Review r1 N-1: with its own card button shown, the Owner is not told to use Manage plan and billing for the card.
    ok("UI-7 B3: no card: the note under the plan does not send the Owner to Manage plan and billing for the card",
      (await txt(p, "[data-stripe-hint]")) === "It opens our payment provider's secure page in this tab. You come back here when you finish.", await txt(p, "[data-stripe-hint]"));
    await c.close();
  }
  // --------------------------------------------------------------------------- 1440, the Owner owes something (review r1 I-2)
  for (const [name, patch] of [["overdue", { status: "OVERDUE", cardOnFile: true }], ["on payment hold", { status: "ACTIVE", firmStatus: "PAYMENT_HOLD", cardOnFile: true }]] as const) {
    const { c, p } = await signedIn(b, 1440, { cardPayments: true, ...patch });
    await open(p);
    const m = await measure(p);
    ok(`UI-7 B3 (G15): ${name} with a card on file: the Owner keeps "Update card or pay", outlined, and the header's one filled button`,
      onePrimary(m) && (await txt(p, "[data-stripe=card]")) === "Update card or pay" && !!(await p.locator("[data-stripe=card]").first().evaluate((e) => !!e.closest("[data-plan-actions]")).catch(() => false)), { filled: m.filled, card: await txt(p, "[data-stripe=card]") });
    await c.close();
  }
  // --------------------------------------------------------------------------- 1440, tax numbers not asked (review r1 I-1)
  {
    const { c, p } = await signedIn(b, 1440, { cardPayments: true, cardOnFile: true, taxNumbers: { asked: false, quebec: false, addressSaved: true, gstHstNumber: null, qstNumber: null, notRegistered: false, recorded: false, version: null, formats: { gstHst: "", qst: "" } } });
    await open(p);
    ok("UI-7 B2: tax numbers not asked (a firm outside Canada): no empty tax card", (await p.locator("[data-tax-card]").count()) === 0 && (await p.locator("[data-address-card]").count()) === 1);
    await c.close();
  }
  // --------------------------------------------------------------------------- 390
  {
    const { c, p } = await signedIn(b, 390, { cardPayments: true, cardOnFile: true });
    await open(p);
    const m = await measure(p);
    ok("UI-7 B1: at 390 the one filled button is the header's first full-width row, at least 44 px", onePrimary(m) && Math.abs(m.filled[0].width - (m.headRight - m.headLeft)) <= 1 && m.filled[0].height >= 44, m.filled);
    ok("UI-7 B2: at 390 the cards keep 16 px inside", cardsOk(m, "16px"), m.cards);
    const bad = await axeBad(p);
    ok("UI-7 B6: axe finds 0 serious or critical at 390", bad.length === 0, bad);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/billing-390.png` });
    await c.close();
  }
  // --------------------------------------------------------------------------- 320 (WCAG 1.4.10)
  {
    const { c, p } = await signedIn(b, 320, { cardPayments: true, cardOnFile: true });
    await open(p); await p.waitForTimeout(300);
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(`UI-7 B6: at 320 no sideways scroll (scrollWidth ${w})`, w === 320, w);
    await c.close();
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);
