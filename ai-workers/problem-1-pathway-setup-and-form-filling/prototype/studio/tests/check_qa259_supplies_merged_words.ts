// QA-259 (MINOR-BATCH-C1; C11.9, C4.5 · EXPERIENCE: no key in words): approving or proposing a change of the facts a
// document supplies after one of its facts was merged answers 409 naming both fields by their names, never a key
// (api/src/document-supplies.ts refuseUnusable). A stand-in for the database's canonicalField rows; no server (US$0).
//   tsx studio/tests/check_qa259_supplies_merged_words.ts
import { refuseUnusable } from "../api/src/document-supplies.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
type F = { canonicalFieldKey: string; meaning: string | null; label: string | null; status: string; mergedIntoKey: string | null; version: number };
const rows: F[] = [
  { canonicalFieldKey: "person.main_m2", meaning: "Second given name as on the passport.", label: null, status: "PUBLISHED", mergedIntoKey: "person.given_names", version: 2 },
  { canonicalFieldKey: "person.main_m2", meaning: "Second given name as on the passport.", label: null, status: "PUBLISHED", mergedIntoKey: null, version: 1 },
  { canonicalFieldKey: "person.given_names", meaning: "Given names as on the passport.", label: "Given names", status: "PUBLISHED", mergedIntoKey: null, version: 1 },
  { canonicalFieldKey: "person.family_name", meaning: "Family name as on the passport.", label: null, status: "PUBLISHED", mergedIntoKey: null, version: 1 },
];
const db = { canonicalField: { findMany: async ({ where, take }: { where: { canonicalFieldKey: string | { in: string[] } }; take?: number }) => {
  const keys = typeof where.canonicalFieldKey === "string" ? [where.canonicalFieldKey] : where.canonicalFieldKey.in;
  const out = rows.filter((r) => keys.includes(r.canonicalFieldKey)).sort((a, b) => b.version - a.version);
  return take ? out.slice(0, take) : out;
} } } as never;
const said = async (facts: string[]) => { try { await refuseUnusable(db, "w", facts); return null; } catch (e) { const r = (e as { getResponse?: () => unknown }).getResponse?.() as { detail?: string; status?: number } | undefined; return { status: (e as { getStatus?: () => number }).getStatus?.() ?? r?.status, detail: String(r?.detail ?? (e as Error).message) }; } };

const r = await said(["person.family_name", "person.main_m2"]);
ok("QA-259: a merged fact is refused (409)", r?.status === 409, r);
ok("QA-259: the words name the merged field and the field it went into, by their names", /"Second given name as on the passport" was merged into another shared field, "Given names as on the passport"/.test(r?.detail ?? ""), r?.detail);
ok("QA-259: no key in the words", !/person\.\w+/.test(r?.detail ?? ""), r?.detail);
ok("QA-259 control: facts that are all usable are not refused", (await said(["person.family_name", "person.given_names"])) === null);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
