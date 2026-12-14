// PL16C1-FIELD-ERROR (QA-1124; EXPERIENCE §2.10 [M] "errors … on the field"; P-1012). Done when: on Shared library ›
// Fields › <field>, a refused Accept of a client wording shows the server's reason under the box, the box has
// aria-invalid="true" and is described by the message, focus is on the box, and no toast carries it (pass). On main
// 7fa915cc9 (the reason a toast only) the check FAILS at the wait for the reason at the field; typing clears it; a valid wording still saves; axe-core 0 violations of
// any impact in the panel at 1440, 1024 and 375 px. US$0, configured checkpoint, live AI off. Never the demo.
//   zsh studio/tools/isolated.sh screens_pl16c1 4461 start && tsx studio/tests/check_pl16c1_field_error.ts 4461 xr_studio_screens_pl16c1
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A", FIELD = "person.birth_country";
// A wording this run has not saved before (a re-run on the same copy would find it accepted and Accept disabled).
const GOOD = `Where were {you} born (check ${Date.now() % 100000})?`;
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);

const has = sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'`) !== "0";
const loaded = has ? { status: 200 } : await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }

// What the field shows: the reason (under the box), the box's state, where focus is, and any toast with the same words.
const look = (page: Page) => page.evaluate(() => {
  const panel = document.querySelector("[data-client-words]")!;
  const box = panel.querySelector("input") as HTMLInputElement;
  const note = document.getElementById(box.getAttribute("aria-describedby") ?? "-");
  const toasts = [...document.querySelectorAll("[data-toaster] > *")].map((n) => (n as HTMLElement).innerText);   // the Toaster (components/frame.tsx)
  return { invalid: box.getAttribute("aria-invalid"), note: note?.innerText ?? "", noteInPanel: !!note && panel.contains(note), focused: document.activeElement === box, below: !!note && note.getBoundingClientRect().top >= box.getBoundingClientRect().bottom, toasts, value: box.value };
});

const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
  await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), AUTHOR);
  await page.goto(`${BASE}/library/fields/${encodeURIComponent(FIELD)}`);
  const panel = page.locator("[data-client-words]");
  await panel.waitFor({ timeout: 30_000 });
  const box = panel.getByLabel(/The question as the client reads it/);
  const accept = panel.getByRole("button", { name: /Accept/ });

  const long = `Where were {you} born ${"in the country ".repeat(5)}please tell us now?`;
  await box.fill(long); await accept.click();
  await panel.locator('[role="alert"]').waitFor({ timeout: 15_000 });
  const a = await look(page);
  ok("PL16C1 too long: the server's reason is under the box, in the panel", /20 words/.test(a.note) && a.noteInPanel && a.below, a);
  ok("PL16C1 too long: the box is aria-invalid and described by the reason", a.invalid === "true" && /20 words/.test(a.note), a);
  ok("PL16C1 too long: focus is on the box, and the words typed are kept", a.focused && a.value === long, a);
  ok("PL16C1 too long (fail case on main: toast only): no toast carries the reason", !a.toasts.some((t) => /20 words/.test(t)), a.toasts);
  await page.screenshot({ path: "var/pl16c1-field-error-long-1440.png" }).catch(() => undefined);

  await box.fill("Where were {him} born?");
  const cleared = await look(page);
  ok("PL16C1 typing clears the reason and the invalid mark (the hint is back)", cleared.invalid === null && !/Keep it to/.test(cleared.note) && /At most 20 words/.test(cleared.note), cleared);
  await accept.click();
  await panel.locator('[role="alert"]').waitFor({ timeout: 15_000 });
  const b = await look(page);
  ok("PL16C1 unknown {slot}: its reason is under the box, the box invalid and focused, no toast with it", b.invalid === "true" && /\{/.test(b.note) && b.noteInPanel && b.focused && !b.toasts.some((t) => /in braces/.test(t)), b);
  await page.screenshot({ path: "var/pl16c1-field-error-slot-1440.png" }).catch(() => undefined);

  for (const width of [1440, 1024, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const axe = await new AxeBuilder({ page }).include("[data-client-words]").analyze();
    ok(`PL16C1 axe-core at ${width} px with the error shown: 0 violations of any impact in the panel`, axe.violations.length === 0, axe.violations.map((v) => `${v.id}:${v.impact}`));
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await box.fill(GOOD); await accept.click();
  await page.locator('[data-client-words="ACCEPTED"]').waitFor({ timeout: 15_000 });
  const c = await look(page);
  const stored = sql(`select q.client_words_status||'|'||q.client_question_text from section_question q where q.canonical_field_key='${FIELD}' and q.client_words_status='ACCEPTED' order by q.client_words_at desc nulls last limit 1`);
  ok("PL16C1 a valid wording still saves: Accepted on the screen and in the database, no error left", (await panel.getAttribute("data-client-words")) === "ACCEPTED" && stored === `ACCEPTED|${GOOD}` && c.invalid === null, { stored, c });
  await ctx.close();
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
