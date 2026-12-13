// qa explore 13 Dec 2026 (client link, C6.2/C6.10; report product/qa/reports/2026-12-13-explore-client-link.md). One step
// per finding; each FAILs on main e57e8e959 and passes once its QA row is fixed. Isolated copy only, never :4400. US$0.
//   zsh studio/tools/isolated.sh qa_cl 4472 start --ttl 30 && trap 'zsh studio/tools/isolated.sh qa_cl 4472 stop' EXIT &&
//   tsx studio/tests/runtime/setup_visitor_visa.ts 4472 xr_studio_qa_cl && tsx studio/acceptance/lib/setup_vv_m3.ts 4472 xr_studio_qa_cl &&
//   tsx studio/tests/qa/check_qa_client_link_explore_1213.ts 4472 xr_studio_qa_cl
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { openCase, needVisitorVisa, yearsAgo, call, CLIENT, PORT } from "../../acceptance/lib/m3.ts";
let fails = 0; const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
const c = await openCase(needVisitorVisa(), [{ role: "principal", name: "Sample Client A", dob: yearsAgo(40) }, { role: "child", name: "Sample Child 10", dob: yearsAgo(10) }] as Parameters<typeof openCase>[1]);
const A = c.subjects["Sample Client A"];
type Q = { subjectId: string; fact: string; required: boolean; hidden: boolean; options: { key: string; label: string }[] | null; answer: { id: string; problems: string[] } | null; rows?: unknown[] };
const qs = async (): Promise<Q[]> => ((await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body?.sections ?? []).flatMap((s: { questions: Q[] }) => s.questions);
const put = (subject: string, fact: string, value: unknown) => call("PUT", `/runtime/cases/${c.id}/answers/${subject}/${fact}`, { value, expectedId: null }, CLIENT);
const all = await qs(), app = all.find((q) => q.fact === "case.funds_available_cad")!.subjectId;

// QA-1140: a 40-year-old is not asked the required "If under 18" questions (travels_with has no true answer for an adult).
const u18 = all.filter((q) => q.subjectId === A && ["person.travels_with", "person.custody"].includes(q.fact) && !q.hidden && q.required);
ok("QA-1140: the adult principal is not asked the required 'If under 18' questions", u18.length === 0, u18.map((q) => q.fact));

// QA-1142: a period that ends before it starts is flagged, as the visit's own dates are (VV_VISIT_END_AFTER_START).
await put(A, "person.current_residence_status_from", "2015-01-01"); await put(A, "person.current_residence_status_to", "2001-01-01");
const view = (await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body;
const resProblems = (view?.sections ?? []).filter((s: { subjectId: string; section: string }) => s.subjectId === A && s.section.startsWith("residence_history")).flatMap((s: { problems?: { message: string }[] }) => s.problems ?? []);
ok("QA-1142: a residence status that ends (2001) before it starts (2015) is flagged", resProblems.length > 0, resProblems);

// QA-1143: province choices read as names, not codes.
const prov = all.find((q) => q.subjectId === A && q.fact === "person.education_province_state");
ok("QA-1143: province choices are names (Ontario), not codes (ON)", !!prov?.options?.length && !prov.options.some((o) => /^[A-Z]{2}$/.test(o.label)), prov?.options?.slice(0, 4));

// QA-1144 (a): -500 is not described as "0".
await put(app, "case.funds_available_cad", -500);
const v2 = (await call("GET", `/runtime/cases/${c.id}/questionnaire`, undefined, CLIENT)).body;
const funds = (v2?.sections ?? []).flatMap((s: { problems?: { field: string; message: string }[] }) => s.problems ?? []).filter((p: { field: string }) => p.field === "case.funds_available_cad").map((p: { message: string }) => p.message);
ok("QA-1144 (a): the messages for -500 do not say the amount is 0", !funds.some((m: string) => /is 0\b/.test(m)), funds);
// (b) the month-year wording is walk-only evidence (screenshot 15-group-invalid-400): a list row needs the browser.

// QA-1141: keyboard focus after "Add an entry" and after "Remove" stays in the list (never the page top).
const b = await chromium.launch(launchLib.launchOptions({ executablePath: "/opt/pw-browsers/chromium" }));
const ctx = await b.newContext({ viewport: { width: 400, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem("xr-actor", "user-P"); } catch { /* private window */ } });
const p = await ctx.newPage();
const parts = (view?.sections ?? []) as { subjectId: string; section: string }[];
// the UI numbers parts with the application's parts first
const order = [...parts.filter((s) => s.subjectId === app), ...parts.filter((s) => s.subjectId !== app)];
const n = order.findIndex((s) => s.subjectId === A && s.section === "education_history") + 1;
await p.goto(`http://localhost:${PORT}/cases/${c.id}/questionnaire?part=${n}`); await p.waitForTimeout(2500);
const add = p.getByRole("button", { name: "Add an entry" });
const focused = () => p.evaluate(() => document.activeElement?.tagName ?? "none");
if (await add.count()) { await add.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(800); }
const afterAdd = await focused();
await p.getByRole("button", { name: "Remove" }).first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
const afterRemove = await focused();
ok("QA-1141: focus stays in the list after Add an entry and after Remove (keyboard)", (await add.count()) >= 0 && afterAdd !== "BODY" && afterRemove !== "BODY", { part: n, afterAdd, afterRemove });
await b.close();
console.log(fails ? `${fails} FAIL` : "all PASS"); process.exit(fails ? 1 : 0);
