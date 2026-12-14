// QA-439 (QA439-DECIDERS-FIRST): the pure reader of samples/asked-beside.json for step 098-asked-beside.ts, with no Nest
// import, so its check runs alone (tests/check_qa439_asked_beside.ts).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ASKED_BESIDE_FILE = join(import.meta.dirname, "..", "..", "..", "..", "samples", "asked-beside.json");
export type AskedBeside = { fact: string; beside: string[]; why: string };
const KNOWN = new Set(["fact", "beside", "why"]);
const KEY = /^(person|case)\.[a-z0-9_]+$/;

/** Reads the file and refuses, naming the entry, an unknown name, a fact given twice, a fact or a "beside" that is not a
 *  library key, a fact beside itself, or no reason in words. */
export function askedBesideFrom(file = ASKED_BESIDE_FILE): AskedBeside[] {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { questions?: unknown };
  if (!Array.isArray(raw.questions)) throw new Error(`${file}: needs a "questions" list.`);
  const seen = new Set<string>();
  return raw.questions.map((q, i) => {
    const e = (q ?? {}) as Record<string, unknown>;
    const at = typeof e.fact === "string" && e.fact ? e.fact : `entry ${i + 1}`;
    const extra = Object.keys(e).find((k) => !KNOWN.has(k));
    if (extra) throw new Error(`${at}: "${extra}" is not a known name.`);
    if (typeof e.fact !== "string" || !KEY.test(e.fact)) throw new Error(`${at}: needs its fact (a library key such as person.full_name).`);
    if (seen.has(e.fact)) throw new Error(`${at}: given twice.`);
    seen.add(e.fact);
    if (!Array.isArray(e.beside) || !e.beside.length || !e.beside.every((b) => typeof b === "string" && KEY.test(b))) throw new Error(`${at}: "beside" is a list of library keys.`);
    if (e.beside.includes(e.fact)) throw new Error(`${at}: is not asked beside itself.`);
    if (typeof e.why !== "string" || e.why.trim().length < 10) throw new Error(`${at}: needs its reason (why), in words.`);
    return { fact: e.fact, beside: e.beside as string[], why: e.why.trim() };
  });
}
