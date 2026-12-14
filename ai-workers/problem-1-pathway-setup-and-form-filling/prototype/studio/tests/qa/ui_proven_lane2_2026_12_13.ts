// qa, M3 scoring lane 2 (P-1009, 13 Dec): measures the 8 lane-2 UI screens at 1440, 1024 and 375 px (and 720 px for
// 200 % zoom of 1440) for EXPERIENCE.md §6 (BIC) and §7 (UXL): screenshots, axe-core WCAG 2.2 A/AA, sideways scroll,
// primary-button count, target sizes, type sizes, headings, icon buttons without a name, unchunked ids, a 25-stop Tab walk
// with visible focus. Writes metrics.json and shots/ under the report folder. Read-only on its copy; never the demo.
//   zsh studio/tools/isolated.sh qa_l2 4471 start AI_LIVE=off PLATFORM_IDENTITY=local  (configured checkpoint loaded)
//   tsx studio/tests/qa/ui_proven_lane2_2026_12_13.ts 4471 <out dir>
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page, type BrowserContext } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4471), OUT = process.argv[3] ?? "/tmp/ui-lane2";
if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
mkdirSync(join(OUT, "shots"), { recursive: true });

const api = async (path: string, actor: string) => (await fetch(`${BASE}/api${path}`, { headers: { "x-actor": actor } })).json() as Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const caseId: string = (await api("/runtime/cases", "user-O")).cases.find((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1").id;
const staffToken = async (actorId: string) => ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) })).json()) as { token?: string }).token ?? null;

type Screen = { row: string; name: string; path: string; actor?: string; staff?: string; wait: string; after?: (p: Page) => Promise<void> };
const SCREENS: Screen[] = [
  { row: "PL-8", name: "Public status page", path: "/status", wait: "h1" },
  { row: "PL-9b", name: "Help centre", path: "/help", wait: "h1" },
  { row: "PL-9a", name: "Help tip on the case page (open)", path: `/cases/${caseId}`, actor: "user-O", wait: "[data-help-tip]", after: async (p) => { await p.locator("[data-help-tip]").first().click(); await p.locator("[data-help-panel]").waitFor({ timeout: 15_000 }); } },
  { row: "PL-11", name: "Accessibility statement", path: "/accessibility", wait: "h1" },
  { row: "PL-16c-2", name: "Client country field from the release's list", path: `/cases/${caseId}/questionnaire?part=8`, actor: "user-P", wait: "input[list]" },
  { row: "PL-16c-1", name: "Shared library field, client wording", path: "/library/fields/person.birth_country", actor: "user-A", wait: "[data-client-words]" },
  { row: "PL-17", name: "Client questionnaire, part 1", path: `/cases/${caseId}/questionnaire?part=1`, actor: "user-P", wait: "form" },
  { row: "PL-22-K4", name: "Program structure", path: "/structure", actor: "user-A", wait: "main h1" },
  { row: "PL-22-K5", name: "Case home", path: `/cases/${caseId}`, actor: "user-O", wait: "[data-case-details]" },
  { row: "ADOPT-05", name: "Staff shell (Team page, Owner)", path: "/platform/team", staff: "user-R", wait: "nav[data-nav-group]" },
];
const WIDTHS: [number, number][] = [[1440, 900], [1024, 768], [375, 812], [720, 450]];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const measure = (p: Page) => p.evaluate(() => {
  const vis = (e: Element) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const main = document.querySelector("main") ?? document.body;
  const prim = [...main.querySelectorAll("button, a, [role=button]")].filter((e) => vis(e) && /\bbg-primary\b/.test(e.className.toString()) && /text-primary-foreground/.test(e.className.toString()) && !(e as HTMLButtonElement).disabled && e.getAttribute("aria-disabled") !== "true");
  const panels = [...main.querySelectorAll("section, [data-slot=card], form, aside, details")].filter(vis);
  const perPanelMax = Math.max(0, ...panels.map((s) => prim.filter((b) => b.closest("section, [data-slot=card], form, aside, details") === s).length));
  const inter = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex='0']")].filter(vis);
  const inlineLink = (e: Element) => e.tagName === "A" && !!e.closest("p, li") && (e.closest("p, li")!.textContent ?? "").trim().length > (e.textContent ?? "").trim().length + 3;
  const small = inter.filter((e) => { const r = e.getBoundingClientRect(); return (r.height < 24 || r.width < 24) && !inlineLink(e) && !(e as HTMLInputElement).type?.match(/checkbox|radio/); })
    .map((e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 30)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
  const primH = prim.map((e) => Math.round(e.getBoundingClientRect().height));
  const sizes = new Set<string>(); const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let words = 0, asterisks = 0; const longIds: string[] = [];
  while (tw.nextNode()) { const t = tw.currentNode, e = t.parentElement; const txt = (t.textContent ?? "").trim(); if (!e || !txt || !vis(e)) continue; sizes.add(getComputedStyle(e).fontSize);
    const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) words += txt.split(/\s+/).length;
    for (const m of txt.match(/\b(?=[A-Z0-9-]*\d)[A-Z0-9]{8,}\b|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{20,}\b/g) ?? []) longIds.push(m);
    if (/^\*$|\s\*$/.test(txt)) asterisks++; }
  const iconNoTip = [...main.querySelectorAll("button, [role=button]")].filter((e) => vis(e) && !(e.textContent ?? "").replace(/[^\p{L}\p{N}]/gu, "").length && !e.getAttribute("title") && !e.getAttribute("aria-describedby")).map((e) => e.getAttribute("aria-label") ?? "(no name)");
  const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis).map((h) => Number(h.tagName[1]));
  const skips = heads.filter((h, i) => i > 0 && h > heads[i - 1] + 1).length;
  const reds = [...main.querySelectorAll("*")].filter((e) => vis(e) && /text-(text-)?danger|bg-danger|border-danger/.test(e.className.toString())).map((e) => (e.textContent ?? "").trim().slice(0, 40));
  return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, h1: document.querySelectorAll("h1").length, heads: heads.join(""), headingSkips: skips,
    primary: prim.length, primaryLabels: prim.map((e) => (e.textContent ?? "").trim().slice(0, 40)), primaryPerPanelMax: perPanelMax, primaryHeights: primH,
    smallTargets: small.slice(0, 12), smallCount: small.length, typeSizes: [...sizes].sort(), wordsFirstView: words, longIds: [...new Set(longIds)].slice(0, 8), asterisks, iconNoTip, reds: reds.slice(0, 6), redCount: reds.length,
    lang: document.documentElement.lang };
});

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const results: Record<string, unknown>[] = [];
for (const s of SCREENS) {
  for (const [W, H] of WIDTHS) {
    const ctx: BrowserContext = await b.newContext({ viewport: { width: W, height: H }, reducedMotion: "reduce" });
    await ctx.addInitScript("window.__name = (f) => f");   // tsx keepNames wraps named arrows in __name inside evaluate
    if (s.actor) await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), s.actor);
    if (s.staff) { const t = await staffToken(s.staff); await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, t); }
    const p = await ctx.newPage(); const errs: string[] = [];
    p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 160)); });
    const t0 = Date.now(); let ready = true;
    await p.goto(BASE + s.path);
    await p.locator(s.wait).first().waitFor({ timeout: 60_000 }).catch(() => { ready = false; });
    await p.locator("[data-slot=skeleton]").first().waitFor({ state: "detached", timeout: 20_000 }).catch(() => {});
    const settleMs = Date.now() - t0; await p.waitForTimeout(800);
    if (s.after && W !== 720) await s.after(p).catch((e) => errs.push(`after: ${String(e).slice(0, 120)}`));
    const m = await measure(p);
    const tag = `${slug(s.row)}-${slug(s.name)}-${W}`;
    if (W !== 720) { await p.screenshot({ path: join(OUT, "shots", `${tag}.png`) }); if (W !== 1024) await p.screenshot({ path: join(OUT, "shots", `${tag}-full.png`), fullPage: true }); }
    let axe: { id: string; impact: string | null | undefined; n: number; target: string }[] = [];
    if (W !== 720) axe = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: String(v.nodes[0]?.target) }));
    // Tab walk at 1440 (keyboard-complete, visible focus, focus not hidden under a sticky bar: WCAG 2.4.7, 2.4.11)
    const tabs: string[] = [];
    if (W === 1440 && !s.after) {
      await p.locator("body").click({ position: { x: 1, y: 1 } }).catch(() => {});
      for (let i = 0; i < 25; i++) { await p.keyboard.press("Tab"); tabs.push(await p.evaluate(() => { const e = document.activeElement as HTMLElement | null; if (!e || e === document.body) return "(body)";
        const s = getComputedStyle(e), fv = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== "none" && s.boxShadow !== "") ; const r = e.getBoundingClientRect();
        const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 8))));
        const covered = r.top >= 0 && r.top < innerHeight && !!top && top !== e && !e.contains(top) && !top.contains(e);
        return `${e.tagName.toLowerCase()}:${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 28)}${fv ? "" : " [NO-FOCUS-RING]"}${covered ? " [COVERED]" : ""}`; })); }
    }
    results.push({ row: s.row, screen: s.name, width: W, ready, settleMs, errors: [...new Set(errs)].slice(0, 5), ...m, axe, tabs });
    console.log(`${s.row} ${s.name} @${W}: ready=${ready} ${settleMs}ms sideways=${m.sideways} primary=${m.primary}(max/panel ${m.primaryPerPanelMax}) small=${m.smallCount} sizes=${m.typeSizes.length} words=${m.wordsFirstView} axe=${axe.map((a) => `${a.id}:${a.impact}`).join(",") || "0"} errs=${errs.length}`);
    await ctx.close();
  }
}
await b.close();
writeFileSync(join(OUT, "metrics.json"), JSON.stringify(results, null, 1));
