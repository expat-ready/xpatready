// CS-98s1a: a journey's set-up for an LMIA file on an isolated copy. `lm.high_wage` (the one CORPORATE combination in
// samples/programs.json) is released through the configurator's own routes, as CS-98r-2's check does it
// (tests/check_cs98r_lmia_rules.ts): the committed LMIA rule tables (samples/lmia-rules.json, each value cited or Sample)
// imported by one person and approved by a second, the LMIA Online filing as an online-only line, its one Sample document
// line and the library's Contact details section, then submit, sign-off and approval. Never SQL, never :4400. Returns the
// released combination's id, or "" with the server's words when a step is refused (the journey then stops on its own check).
import { readFileSync } from "node:fs";
import { join } from "node:path";
// eslint-disable-next-line @typescript-eslint/no-require-imports -- the suites' shared CommonJS helper
import { sourceEveryNumber } from "../fixtures/source-every-number.cjs";

type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as in the other journeys
const LM = "lm.high_wage";

export async function releaseLmia(port: number, sql: (q: string) => string, log: (s: string) => void = () => undefined): Promise<{ id: string; problem: string }> {
  const call = async (method: string, path: string, body?: unknown, actor = "user-A"): Promise<Res> => {
    const r = await fetch(`http://localhost:${port}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json", connection: "close" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: j };
  };
  const words = (r: Res) => String(r.body?.detail ?? r.body?.message ?? JSON.stringify(r.body)).slice(0, 300);
  const id = sql(`select coalesce((select id::text from combination where combination_key = '${LM}' and retired_at is null limit 1), '')`);
  if (!id) return { id: "", problem: `${LM} is not on this copy (load the configured Sample first)` };
  if (sql(`select count(*) from config_release where combination_id = '${id}'`) !== "0") return { id, problem: "" };
  const samples = join(import.meta.dirname, "..", "..", "samples");
  const rules = JSON.parse(readFileSync(join(samples, "lmia-rules.json"), "utf8"));
  const LIB = JSON.parse(readFileSync(join(samples, "form-library-sample.json"), "utf8")).online_only as { forms: { combination: string; formKey: string; title: string; account: string; source: unknown }[]; document_lines: { combination: string; documentTypeKey: string; appliesToRoles: string[]; attachMode: string; providedBy: string; sourceQuote: string }[]; sections: { combination: string; section: string }[] };
  const emp = LIB.forms.find((f) => f.combination === LM)!, doc = LIB.document_lines.find((d) => d.combination === LM)!, sec = LIB.sections.find((x) => x.combination === LM)!;
  const code = emp.formKey.replace(/^([A-Z]+)\s*(\d)/, "$1 $2");
  const step = (what: string, r: Res, okay = r.status < 300) => { log(`${what}: ${r.status}`); return okay ? "" : `${what} answered ${r.status}: ${words(r)}`; };
  let p: string;
  if (sql(`select count(*) from corp_rule_set where key = '${rules.key}'`) === "0") {
    const r = await call("POST", "/library/corporate-rules", { rules, reason: "Journey set-up: import the committed LMIA rule tables." });
    if ((p = step("import the LMIA rule tables", r))) return { id: "", problem: p };
    if ((p = step("a second person approves them", await call("POST", `/library/changes/${r.body.id}/approve`, { note: "Second person (journey set-up)." }, "user-B")))) return { id: "", problem: p };
  }
  if (sql(`select count(*) from gov_form_def where form_key = '${code}'`) === "0")
    if ((p = step("add EMP5626 online-only", await call("POST", "/library/forms/online-only", { formKey: emp.formKey, title: emp.title, account: emp.account, source: emp.source })))) return { id: "", problem: p };
  // The library's own key for the fee receipt: the default sample spells it doc.documentTypeKey, the configured one without
  // the last "_fee" (samples/routes.json); read, never written.
  const typeKey = sql(`select coalesce((select document_type_key from document_type where '${doc.documentTypeKey}' like document_type_key || '%' order by length(document_type_key) desc limit 1), '')`) || doc.documentTypeKey;
  if ((p = step("the Sample document line", await call("POST", `/combinations/${id}/requirements`, { documentTypeKey: typeKey, appliesToRoles: doc.appliesToRoles, attachMode: doc.attachMode, providedBy: doc.providedBy, sourceQuote: doc.sourceQuote })))) return { id: "", problem: p };
  // The library's contact section: "contact" in the default sample, "contact_information" in the configured one (read).
  const section = sql(`select coalesce((select section_key from logical_section where status = 'PUBLISHED' and section_key in ('${sec.section}', '${sec.section}_information') order by section_key limit 1), '')`) || sec.section;
  if ((p = step("the Contact details section", await call("POST", `/combinations/${id}/sections/${section}`, {})))) return { id: "", problem: p };
  if ((p = step("attach EMP5626", await call("POST", `/combinations/${id}/forms`, { formKey: emp.formKey })))) return { id: "", problem: p };
  if ((p = step("file it Online", await call("PATCH", `/combinations/${id}/forms/${encodeURIComponent(code)}/channel`, { channel: "ONLINE" })))) return { id: "", problem: p };
  await sourceEveryNumber(port, id);
  if ((p = step("submit", await call("POST", `/combinations/${id}/submit`, {})))) return { id: "", problem: p };
  const review = (await call("GET", `/combinations/${id}/review`)).body;
  const sme = ((review?.submission?.changeSummary ?? []) as { needs_sme?: boolean; kind: string; key: string }[]).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
  if (sme.length && (p = step("the expert signs off", await call("POST", `/combinations/${id}/signoff`, { items: sme, action: "signed" }, "user-C")))) return { id: "", problem: p };
  if ((p = step("approve the release", await call("POST", `/combinations/${id}/approve`, {}, "user-B")))) return { id: "", problem: p };
  return sql(`select count(*) from config_release where combination_id = '${id}'`) === "0" ? { id: "", problem: "no release row after approval" } : { id, problem: "" };
}
