// QA-439 (QA439-DECIDERS-FIRST; C6.2): the configured checkpoint's "asked beside" data (samples/asked-beside.json, read by
// api/src/features/checkpoint/098-asked-beside.ts): each rule with a passing and a failing case. Pure: no server, no
// database, no model call (US$0). The move itself on a loaded copy: tests/qa/check_qa439_deciders_first.cjs check 2.
//   tsx studio/tests/check_qa439_asked_beside.ts
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askedBesideFrom } from "../api/src/features/checkpoint/_asked-beside.ts";

let pass = 0, fail = 0;
const ok = (n: string, c: boolean, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  C6.2 QA-439 asked beside: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d)}` : ""}`); };
const dir = mkdtempSync(join(tmpdir(), "qa439-beside-"));
const refused = (questions: unknown) => { const f = join(dir, "x.json"); writeFileSync(f, JSON.stringify({ questions })); try { askedBesideFrom(f); return null; } catch (e) { return String((e as Error).message); } };
const good = { fact: "person.full_name", beside: ["person.given_names"], why: "Asked with the person's other name questions." };

const data = askedBesideFrom();
const name = data.find((x) => x.fact === "person.full_name");
ok("pass: the Sample data asks the full name beside the person's given names and family name, with its reason", !!name && name.beside[0] === "person.given_names" && name.beside.includes("person.family_name") && /IMM 5645/.test(name.why), name);
ok("pass: a well-formed entry is read", refused([good]) === null);
ok("fail: an unknown name is refused, naming it", /"bseide" is not a known name/.test(refused([{ ...good, bseide: [] }]) ?? ""));
ok("fail: a fact given twice is refused", /given twice/.test(refused([good, good]) ?? ""));
ok("fail: a fact that is not a library key is refused", /needs its fact/.test(refused([{ ...good, fact: "Full name" }]) ?? ""));
ok("fail: an empty or malformed \"beside\" is refused", /"beside" is a list of library keys/.test(refused([{ ...good, beside: [] }]) ?? "") && /"beside"/.test(refused([{ ...good, beside: ["given names"] }]) ?? ""));
ok("fail: a fact beside itself is refused", /beside itself/.test(refused([{ ...good, beside: ["person.full_name"] }]) ?? ""));
ok("fail: an entry with no reason in words is refused", /needs its reason/.test(refused([{ ...good, why: "" }]) ?? ""));
rmSync(dir, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
