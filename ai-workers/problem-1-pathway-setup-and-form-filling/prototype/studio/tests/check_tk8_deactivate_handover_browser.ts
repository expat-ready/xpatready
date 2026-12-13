// PF-29f part p5b (concept screens/tk-tasks/concept.md r2.1 BR-13, S6; AG-13-63; PF-29e; R1.75): Deactivate with the
// hand-over, walked in a browser on an isolated copy (its own database and port, never :4400), with the database read
// underneath. A pass and a fail for each:
//   (AG1-LEAVER, R1.75: the dialog now hands over all open work; its words are "open items", "Hand over and deactivate", "the Unassigned lists".)
//   TK8-P1  pure: the toast says the number the server moved ("5 open tasks", "1 open task", "No open tasks") and whom
//           to; fail: a missing or odd number reads "No open tasks", never "undefined";
//   TK8-1   BR-13: the Owner opens a person with 5 open and 2 done tasks → Deactivate shows "has 5 open tasks", the first
//           ones by title, the picker (active colleagues who see tasks: the receiver, never the leaver or a suspended
//           person) → Reassign and deactivate (a 6th task opened after the dialog read 5) → toast "<name> is deactivated. 6 open tasks moved to <receiver>." → the 6
//           are the receiver's, the 2 done keep the leaver, one plat.task.handover line each; fail: Reassign with no one
//           chosen is stopped on the picker (focus there), the person stays active, nothing moved;
//   TK8-2   BR-13 "Deactivate and leave them unassigned": 2 open tasks → no owner, toast "2 open tasks moved to Unassigned
//           tasks."; fail: a person with no open task gets today's Deactivate (reason only, no picker, no hand-over words); a
//           task given to them while that dialog is open is not left with them (break p5b M3): it moves to Unassigned
//           tasks and the toast says so;
//   TK8-3   BR-13: the choice survives "Confirm it's you" (the first send refused for an old sign-in; after signing in again
//           the same request, choice included, is sent once more and the 3 tasks move); fail: before the sign-in nothing
//           changed;
//   TK8-6   break p5b M2: the request re-sent after "Confirm it's you" is refused (the receiver suspended meanwhile) → the
//           dialog opens again with the reason kept and the server's words on the picker (focus there); nothing changed;
//   TK8-4   BR-13: a receiver suspended after the dialog opened is refused by the server on the picker's field (focus there),
//           the deactivation rolled back, nothing moved; PF-6's reason refusal still says the server's words;
//   TK8-5   access: axe 0 serious with the dialog open at 375, 1024 and 1440 px, no sideways scroll, every button whole inside the dialog; keyboard: Tab reaches the
//           picker, the reason and both buttons; no page error.
// Sample firm and Sample people only. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh tk8 4808 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_tk8_deactivate_handover_browser.ts 4808 xr_studio_tk8
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh tk8 4808 stop)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { fillWork, noneWorkToast, workToast } from "../web/src/modules/platform/tasks/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4808), process.argv[3] ?? "xr_studio_tk8"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
const signIn = async (actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const j = await r.json() as { token?: string; detail?: string };
  if (j.token) return j.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${j.detail}`); process.exit(2);
};

// ------------------------------------------------------------------------------------------------ pure (Node)
{
  // AG1-LEAVER: the toast covers all open work (the answer's `work`), not tasks alone.
  const t = workToast("Sample Ana", "Sample Ben"), u = workToast("Sample Ana", null), w = (moved: number, unassigned = 0) => ({ work: { to: null, moved, unassigned, needs: [] } });
  const got = [fillWork(t, w(5)).text, fillWork(t, w(1)).text, fillWork(u, w(0, 2)).text, fillWork(t, w(0)).text], odd = [fillWork(t, undefined).text, fillWork(t, { work: { moved: -1 } }).text, fillWork(t, { work: "3" }).text];
  ok("TK8-P1 BR-13: the toast names the server's number and whom to; fail: a missing or odd answer reads \"No open work\"",
    got.join("|") === "Sample Ana is deactivated. 5 open items moved to Sample Ben.|Sample Ana is deactivated. 1 open item moved to Sample Ben.|Sample Ana is deactivated. 2 open items moved to the Unassigned lists.|Sample Ana is deactivated. No open work moved to Sample Ben."
      && odd.every((o) => o.includes("No open work") && !o.includes("undefined"))
      && fillWork(noneWorkToast("Sample Ana"), w(0)).text === "Sample Ana was deactivated." && fillWork(noneWorkToast("Sample Ana"), w(0, 1)).text === "Sample Ana was deactivated. 1 open item given to them meanwhile moved to the Unassigned lists.", { got, odd });
}

// ------------------------------------------------------------------------------------------------ the copy: Sample people
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const R = sql("select id from platform_staff where actor_id = 'user-R'");
const tag = randomUUID().slice(0, 4);
const person = (key: string, role: string, status = "ACTIVE") => {
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${FA}', '${key}-${tag}@tk8.example.com', 'Sample ${key} ${tag}', 'tk8-${key}-${tag}', '${status}', now()) returning id`);
  rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${id}', '${role}', 'seed:tk8')`);
  return { id, name: `Sample ${key} ${tag}` };
};
const task = (assignee: string, title: string, status = "OPEN") => sql(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, completed_at, completed_by, cancel_reason, created_by)
  values ('${FA}', 'firm', '${title}', '${assignee}', 'staff:${R}', 'MEDIUM', '${status}', ${status === "COMPLETED" ? "now()" : "null"}, ${status === "COMPLETED" ? `'staff:${R}'` : "null"}, ${status === "CANCELLED" ? "'Not needed'" : "null"}, 'staff:${R}') returning id`);
const B = person("receiver", "CASE_MANAGER"), SUSP = person("suspended", "CASE_OFFICER", "SUSPENDED");
const L1 = person("leaver1", "CASE_OFFICER"), L2 = person("leaver2", "CASE_OFFICER"), L3 = person("leaver3", "CASE_OFFICER"), L4 = person("leaver4", "CASE_OFFICER"), L0 = person("nothing", "CASE_OFFICER");
const B4 = person("receiver4", "CASE_MANAGER"), L6 = person("leaver6", "CASE_OFFICER"), B6 = person("receiver6", "CASE_MANAGER");
const open1 = [1, 2, 3, 4, 5].map((n) => task(L1.id, `Leaver task ${n} ${tag}`)), done1 = [task(L1.id, `Done ${tag}`, "COMPLETED"), task(L1.id, `Cancelled ${tag}`, "CANCELLED")];
[1, 2].forEach((n) => task(L2.id, `Unassign ${n} ${tag}`));
[1, 2, 3].forEach((n) => task(L3.id, `Step-up ${n} ${tag}`));
task(L6.id, `Refused re-send ${tag}`);
task(L4.id, `Refused ${tag}`);
const owners = (ids: string[]) => sql(`select string_agg(coalesce(assignee_staff_id::text, 'none'), ',' order by created_at, id) from plat_task where id in (${ids.map((i) => `'${i}'`).join(",")})`);
const assigneesOf = (staff: string) => sql(`select count(*) from plat_task where assignee_staff_id = '${staff}' and status in ('OPEN', 'IN_PROGRESS')`);
const statusOf = (staff: string) => sql(`select status from platform_staff where id = '${staff}'`);
const tR = await signIn("user-R");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, tR);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** Opens the person's panel on the team page and the Deactivate dialog, and waits for its open-tasks read. */
const deactivate = async (p: Page, who: { id: string }) => {
  await p.goto(`${BASE}/platform/team?person=${who.id}`); await p.locator("[data-deactivate]").click({ timeout: 60_000 });
  await p.locator("[data-handover-count], [data-act-confirm]:not([disabled])").first().waitFor({ timeout: 30_000 });
};
const toast = (p: Page, text: string) => p.locator("[data-toaster]", { hasText: text }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
/** The cursor is on the element with this attribute within 2 s (it moves there in the frame after the answer is drawn). */
const focused = (p: Page, attr: string) => p.waitForFunction((a) => document.activeElement?.hasAttribute(a) ?? false, attr, { timeout: 2_000 }).then(() => true, async () => {
  console.log(`focus is on: ${await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? "none")}`); return false; });
const axe = async (p: Page, where: string) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id} ${v.nodes[0]?.target?.join(" ")}`);

try {
  // TK8-1: 5 open + 2 done → reassign to B
  const p = await tab(); await deactivate(p, L1);
  const count = await p.locator("[data-handover-count]").getAttribute("data-handover-count");
  const listed = await p.locator("[data-handover-first] li").allTextContents();
  const offered = await p.locator("[data-handover-to] option").allTextContents();
  await p.locator("[data-act-reason]").fill("Leaving the firm (Sample)");
  await p.locator("[data-handover-to]").selectOption("");   // AG1-LEAVER pre-selects a suggestion: clear it to check the stop
  await p.locator("[data-handover-confirm]").click(); await p.waitForTimeout(400);
  const noOne = { said: await p.getByText(`Choose who gets ${L1.name}'s open work, or leave it unassigned.`).count(), focus: await focused(p, "data-handover-to"), status: statusOf(L1.id), mine: assigneesOf(L1.id) };
  await p.locator("[data-handover-to]").selectOption(B.id);
  open1.push(task(L1.id, `Leaver task late ${tag}`));   // opened after the dialog read 5: the toast must say the server's 6
  await p.locator("[data-handover-confirm]").click();
  const toasted = await toast(p, `${L1.name} is deactivated. 6 open items moved to ${B.name}.`);
  const after = { status: statusOf(L1.id), open: owners(open1), done: owners(done1), lines: sql(`select count(*) from audit_event where action = 'plat.task.handover' and entity_key in (${open1.map((i) => `'${i}'`).join(",")})`) };
  ok("TK8-1 BR-13: 5 open tasks listed with the picker (receiver offered, never the leaver or a suspended person) → Reassign and deactivate → toast with the server's number (6: one opened after the dialog read 5) → the 6 are the receiver's, the 2 done keep the leaver, one audit line each; fail: Reassign with no one chosen is stopped on the picker (focus there), nothing changed",
    count === "5" && listed.filter((l) => l.startsWith("Leaver task")).length === 5 && offered.includes(B.name) && !offered.includes(L1.name) && !offered.includes(SUSP.name)
      && noOne.said === 1 && noOne.focus && noOne.status === "ACTIVE" && noOne.mine === "5"
      && toasted && after.status === "DEACTIVATED" && after.open === Array(6).fill(B.id).join(",") && after.done === `${L1.id},${L1.id}` && after.lines === "6",
    { count, listed, offered, noOne, toasted, after });

  // TK8-2: leave them unassigned; a person with none gets today's dialog
  await deactivate(p, L2); await p.locator("[data-act-reason]").fill("Leaving (Sample)");
  await p.locator("[data-handover-unassign]").click();
  const t2 = await toast(p, `${L2.name} is deactivated. 2 open items moved to the Unassigned lists.`);
  const unassigned = sql(`select count(*) from plat_task where title like 'Unassign % ${tag}' and assignee_staff_id is null and status = 'OPEN'`);
  await deactivate(p, L0);
  const none = { picker: await p.locator("[data-handover-to]").count(), words: await p.locator("[data-handover-count]").count(), button: await p.locator("[data-act-confirm]").textContent() };
  const late = task(L0.id, `Given meanwhile ${tag}`);   // break p5b M3: given to them while the dialog shows none
  await p.locator("[data-act-reason]").fill("Leaving (Sample)"); await p.locator("[data-act-confirm]").click();
  const t0 = await toast(p, `${L0.name} was deactivated. 1 open item given to them meanwhile moved to the Unassigned lists.`);
  const lateOwner = sql(`select coalesce(assignee_staff_id::text, 'none') from plat_task where id = '${late}'`);
  ok("TK8-2 BR-13: \"Deactivate and leave them unassigned\" → both tasks have no owner, toast \"2 open tasks moved to Unassigned tasks.\"; fail: a person with no open task gets today's Deactivate (no picker, no hand-over words), and a task given to them meanwhile is unassigned, not left with them (break M3)",
    t2 && unassigned === "2" && statusOf(L2.id) === "DEACTIVATED" && none.picker === 0 && none.words === 0 && none.button === `Deactivate ${L0.name}`
      && t0 && statusOf(L0.id) === "DEACTIVATED" && lateOwner === "none", { t2, unassigned, none, t0, lateOwner });

  // TK8-4: a receiver suspended after the dialog opened; PF-6's reason refusal
  await deactivate(p, L4); await p.locator("[data-handover-to]").selectOption(B4.id);
  await p.locator("[data-handover-confirm]").click(); await p.locator("[data-act-error]").waitFor({ timeout: 10_000 });
  const noReason = { words: await p.locator("[data-act-error]").textContent(), focus: await focused(p, "data-act-reason") };
  rawSql(`update platform_staff set status = 'SUSPENDED' where id = '${B4.id}'`);
  await p.locator("[data-act-reason]").fill("Leaving (Sample)"); await p.locator("[data-handover-confirm]").click();
  await p.getByText("This person is not active: choose someone else.").waitFor({ timeout: 10_000 }).catch(() => null);
  const refused = { said: await p.getByText("This person is not active: choose someone else.").count(), focus: await focused(p, "data-handover-to"), status: statusOf(L4.id), mine: assigneesOf(L4.id) };
  ok("TK8-4 BR-13: a receiver suspended meanwhile is refused on the picker's field (focus there), the deactivation rolled back, nothing moved; PF-6's reason refusal keeps the server's words with the cursor in the reason",
    (noReason.words ?? "").includes("Give a deactivation reason (1 to 200 characters).") && noReason.focus && refused.said === 1 && refused.focus && refused.status === "ACTIVE" && refused.mine === "1",
    { noReason, refused });

  // TK8-5: axe, sizes, keyboard (L4 still has its task; the dialog is open on it)
  const bad: string[] = [], wide: number[] = [], cut: string[] = [];
  for (const w of [1440, 1024, 375]) {
    const pw = await tab(w); await deactivate(pw, L4);
    bad.push(...await axe(pw, `${w}`));
    if (!(await pw.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) wide.push(w);
    // Review p5b r1 I1: every footer button lies whole inside the dialog (an overflow clipped inside it scrolls nothing)
    cut.push(...(await pw.evaluate(() => { const box = document.querySelector<HTMLElement>('[role="dialog"]:has([data-handover])')!, d = box.getBoundingClientRect();   // not the person panel behind it
      return [...box.querySelectorAll<HTMLElement>("button")].filter((b) => b.textContent?.trim()).filter((b) => { const r = b.getBoundingClientRect(); return r.left < d.left - 0.5 || r.right > d.right + 0.5 || b.scrollWidth > b.clientWidth + 1; }).map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent!.trim()} (${Math.round(r.left)}–${Math.round(r.right)} in ${Math.round(d.left)}–${Math.round(d.right)}, text ${b.scrollWidth}/${b.clientWidth})`; }); })).map((t) => `${w}: ${t}`));
    if (w === 1440) {
      await pw.locator("[data-handover-to]").focus(); const order: string[] = [];
      for (let i = 0; i < 6; i++) { await pw.keyboard.press("Tab"); order.push(await pw.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a?.hasAttribute("data-act-reason") ? "reason" : a?.hasAttribute("data-handover-unassign") ? "unassign" : a?.hasAttribute("data-handover-confirm") ? "confirm" : a?.textContent?.trim().slice(0, 20) ?? "none"; })); }
      ok("TK8-5 keyboard: from the picker, Tab reaches the reason and both ways on", ["reason", "unassign", "confirm"].every((x) => order.includes(x)), order);
    }
    await pw.context().close();
  }
  ok("TK8-5 access: axe 0 serious with the hand-over dialog open at 1440, 1024 and 375 px, no sideways scroll, every button whole inside the dialog", !bad.length && !wide.length && !cut.length, { bad, wide, cut });
  // TK8-3 (last: signing in again ends the earlier sessions): the choice survives "Confirm it's you"
  const p3 = await tab(); await deactivate(p3, L3);
  await p3.route("**/api/platform/staff/*/deactivate", (r) => r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, title: "Confirm it's you", detail: "Confirm it's you: sign in again, then try once more.", code: "STEP_UP_REQUIRED" }) }), { times: 1 });
  await p3.locator("[data-handover-to]").selectOption(B.id); await p3.locator("[data-act-reason]").fill("Leaving after step-up (Sample)");
  await p3.locator("[data-handover-confirm]").click(); await p3.locator("[data-step-up-words]").waitFor({ timeout: 10_000 });
  const before3 = { status: statusOf(L3.id), mine: assigneesOf(L3.id) };
  await p3.locator("[data-sign-in-again]").click();
  for (let i = 0; i < 150 && statusOf(L3.id) !== "DEACTIVATED"; i++) await p3.waitForTimeout(100);
  const t3 = await toast(p3, `${L3.name} is deactivated. 3 open items moved to ${B.name}.`);
  const moved3 = sql(`select count(*) from plat_task where title like 'Step-up % ${tag}' and assignee_staff_id = '${B.id}'`);
  ok("TK8-3 BR-13: after \"Confirm it's you\" the same request, choice included, is sent once more: the 3 tasks are the receiver's, toast with the number; fail: before the sign-in nothing changed",
    before3.status === "ACTIVE" && before3.mine === "3" && statusOf(L3.id) === "DEACTIVATED" && moved3 === "3" && t3, { before3, moved3, t3 });
  // TK8-6 (break p5b M2): the re-sent request is refused → the dialog opens again, reason kept, the refusal on the picker
  await deactivate(p3, L6);
  await p3.route("**/api/platform/staff/*/deactivate", (r) => r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, title: "Confirm it's you", detail: "Confirm it's you: sign in again, then try once more.", code: "STEP_UP_REQUIRED" }) }), { times: 1 });
  await p3.locator("[data-handover-to]").selectOption(B6.id); await p3.locator("[data-act-reason]").fill("Refused after step-up (Sample)");
  await p3.locator("[data-handover-confirm]").click(); await p3.locator("[data-step-up-words]").waitFor({ timeout: 10_000 });
  rawSql(`update platform_staff set status = 'SUSPENDED' where id = '${B6.id}'`);
  await p3.locator("[data-sign-in-again]").click();
  const back = await p3.locator("[data-handover-to]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const six = { back, reason: back ? await p3.locator("[data-act-reason]").inputValue() : null, said: await p3.getByText("This person is not active: choose someone else.").count(),
    focus: await focused(p3, "data-handover-to"), chosen: back ? await p3.locator("[data-handover-to]").inputValue() : null, rolesError: await p3.locator("[data-roles-error]").count(),
    status: statusOf(L6.id), mine: assigneesOf(L6.id) };
  ok("TK8-6 break M2: the request re-sent after \"Confirm it's you\" is refused (receiver suspended meanwhile) → the Deactivate dialog is open again with the reason kept, the server's words on the picker (focus there, no one chosen), not in the Roles editor; nothing changed",
    six.back && six.reason === "Refused after step-up (Sample)" && six.said === 1 && six.focus && six.chosen === "" && six.rolesError === 0 && six.status === "ACTIVE" && six.mine === "1", six);
  await p3.context().close();

  ok("TK8: no page error", !errs.length, errs);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
