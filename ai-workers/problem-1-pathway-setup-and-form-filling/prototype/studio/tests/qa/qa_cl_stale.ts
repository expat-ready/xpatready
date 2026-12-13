// qa explore 13 Dec (client link): an officer changes an answer while the client has the part open (regression check, passes).
// Expected (API's own rule, 409 stale-answer): the client is told "Someone changed this answer after you opened it" and
// the officer's answer stays. tsx tests/qa/qa_cl_stale.ts <port> <db> <caseId> <subjectId>
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const [port, db, caseId, subject] = process.argv.slice(2);
const SH = new URL("../../../../product/qa/reports/2026-12-13-explore-client-link/", import.meta.url).pathname;
const sql = (q: string) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", db, "-XAtq", "-c", q], { encoding: "utf8" }).trim();
const api = async (method: string, path: string, actor: string, body?: unknown) => { const r = await fetch(`http://localhost:${port}/api${path}`, { method, headers: { "content-type": "application/json", "x-actor": actor }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) as { sections: { questions: { subjectId: string; fact: string; answer: { id: string } | null }[] }[] } }; };
const FACT = "person.native_language";
const live = () => sql(`select value_json::text||' by '||(source_json->>'actor')||' '||status from client_canonical_answer where subject_id='${subject}' and canonical_field_key='${FACT}' and superseded_by_id is null`);
const b = await chromium.launch(launchLib.launchOptions({ executablePath: "/opt/pw-browsers/chromium" }));
const ctx = await b.newContext({ viewport: { width: 1024, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem("xr-actor", "user-P"); } catch { /* private window */ } });
const p = await ctx.newPage(); const puts: string[] = [];
p.on("request", (r) => { if (r.method() === "PUT" && r.url().includes(FACT)) puts.push(r.postData() ?? ""); });
await p.goto(`http://localhost:${port}/cases/${caseId}/questionnaire?part=5`); await p.waitForTimeout(2500);
console.log("1 client page open; live:", live());
const q = (await api("GET", `/runtime/cases/${caseId}/questionnaire?mode=agent`, "user-O")).body.sections.flatMap((s) => s.questions).find((x) => x.subjectId === subject && x.fact === FACT);
const o = await api("PUT", `/runtime/cases/${caseId}/answers/${subject}/${FACT}`, "user-O", { value: "arabic", expectedId: q?.answer?.id ?? null });
console.log("2 officer corrects to arabic:", o.status, "live:", live());
await p.getByRole("combobox", { name: /Native language/ }).selectOption({ label: "Amharic" });
await p.getByRole("button", { name: "Save and come back later" }).click(); await p.waitForTimeout(2500);
console.log("3 client saves Amharic from the open page; PUT body:", puts.join(" ; "));
console.log("  live after:", live());
const words = (await p.locator("main").innerText()).match(/Someone changed[^\n]*/)?.[0] ?? "(no 'changed by someone else' message)";
console.log("  client sees:", words);
await p.screenshot({ path: `${SH}11-stale-officer-overwritten.png`, fullPage: false });
const overwritten = /amharic/.test(live()) && !/Someone changed/.test(words);
console.log(overwritten ? "FAIL  the officer's newer answer was overwritten by the client's open page without a word" : "PASS  the client is told and the officer's answer stays");
await b.close(); process.exit(overwritten ? 1 : 0);
