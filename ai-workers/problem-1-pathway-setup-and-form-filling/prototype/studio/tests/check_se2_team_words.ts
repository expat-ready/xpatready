// SE2-TEAM-REFUSAL-WORDS (C6.11; SE-2 breaker round 3 on #6896, m2 and m3): the case team's refusals say what is
// actually true, and who may do what does not change. Each rule has a pass and a fail.
//   m2: a person with a saved licence (body and number) but no represent duty is refused as representative of record in
//       words that name the missing duty, never "is not a licensed representative"; a person with neither keeps those words.
//   m3: a person who left the firm (deactivated) is refused assigning the case team in words that say they left, never
//       "works on the case"; an active case officer keeps those words.
//   No rule change: for every person below, cannotRepresent, cannotBeOfficer and cannotAssign refuse exactly when the
//   rules before this change refused (a copy of the old rules, kept here as the oracle).
// Engine rules only: no server, no database, no model call (US$0). Run from prototype/:
//   tsx studio/tests/check_se2_team_words.ts
import { cannotAssign, cannotBeOfficer, cannotRepresent, type Firm, type FirmUser } from "../engine/runtime/team.ts";

let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };

const lic = { body: "CICC", category: "rcic", number: "R100001" };
const users: FirmUser[] = [
  { id: "rep", name: "Sample Rep", duties: ["case", "represent"], licence: lic },
  { id: "admin", name: "Sample Head", duties: ["case", "represent", "firm_admin"], licence: { ...lic, number: "R100002" } },
  { id: "lic-officer", name: "Sample Licensed Officer", duties: ["case"], licence: { ...lic, number: "R100003" } },
  { id: "officer", name: "Sample Officer", duties: ["case"], licence: null },
  { id: "rep-nolic", name: "Sample Unlicensed Rep", duties: ["case", "represent"], licence: null },
  { id: "rep-nobody", name: "Sample Rep No Body", duties: ["case", "represent"], licence: { body: "", category: "rcic", number: "R100004" } },
  { id: "front", name: "Sample Front Office", duties: ["front_office"], licence: null },
  { id: "left-officer", name: "Sample Leaver", duties: ["case"], licence: null, left: true },
  { id: "left-bare", name: "Sample Leaver Two", duties: [], licence: null, left: true },
  { id: "left-lic", name: "Sample Leaver Three", duties: ["case"], licence: { ...lic, number: "R100005" }, left: true },
  { id: "left-admin", name: "Sample Leaver Admin", duties: ["case", "represent", "firm_admin"], licence: { ...lic, number: "R100006" }, left: true },
];
const firm: Firm = { key: "k", name: "Sample Firm", solo: false, office: { city: "Toronto" }, users } as Firm;

// ------------------------------------------------------------------ m2: a saved licence, no represent duty
const m2 = cannotRepresent(firm, "lic-officer") ?? "";
ok("SE2 m2 pass: a saved licence without the represent duty is refused in words naming the missing duty", /does not hold the representative duty/.test(m2) && /has a licence saved/.test(m2) && /cannot be the representative of record/.test(m2), m2);
ok("SE2 m2 fail: those words never say the person is not licensed", !/not a licensed representative/.test(m2), m2);
ok("SE2 m2 pass: a person with neither the duty nor a licence keeps \"is not a licensed representative\"", /not a licensed representative/.test(cannotRepresent(firm, "officer") ?? ""), cannotRepresent(firm, "officer"));
ok("SE2 m2 pass: the represent duty with no licence (or no body) keeps \"is not a licensed representative\"", /not a licensed representative/.test(cannotRepresent(firm, "rep-nolic") ?? "") && /not a licensed representative/.test(cannotRepresent(firm, "rep-nobody") ?? ""), [cannotRepresent(firm, "rep-nolic"), cannotRepresent(firm, "rep-nobody")]);
ok("SE2 m2 pass: a person who left with a saved licence is refused in words about leaving (read first)", /has left the firm/.test(cannotRepresent(firm, "left-lic") ?? ""), cannotRepresent(firm, "left-lic"));

// ------------------------------------------------------------------ m3: a person who left, assigning the team
const m3 = cannotAssign(firm, "left-officer") ?? "";
ok("SE2 m3 pass: a person who left is refused assigning the case team in words that say they left", m3 === "Only the firm admin assigns the case team; Sample Leaver has left the firm.", m3);
ok("SE2 m3 fail: those words never say the person works on the case", !/works on the case/.test(m3) && !/works on the case/.test(cannotAssign(firm, "left-bare") ?? ""), [m3, cannotAssign(firm, "left-bare")]);
ok("SE2 m3 pass: an active case officer keeps \"works on the case\"", cannotAssign(firm, "officer") === "Only the firm admin assigns the case team; Sample Officer works on the case.", cannotAssign(firm, "officer"));

// ------------------------------------------------------------------ no rule change: the same refusals and allowances
// The rules as they were before this change (main 0f66238cce), words aside: the oracle for who is refused.
const userIn = (id: string) => firm.users.find((u) => u.id === id);
const oldRepresent = (id: string) => { const u = userIn(id); return !u || !!u.left || !u.duties.includes("represent") || !u.licence?.number || !u.licence.body; };
const oldOfficer = (id: string) => { const u = userIn(id); return !u || !u.duties.includes("case"); };
const oldAssign = (id: string) => { const u = userIn(id); return !u || !u.duties.includes("firm_admin"); };
const ids = [...users.map((u) => u.id), "stranger"];
const diff = ids.flatMap((id) => [
  (cannotRepresent(firm, id) !== null) !== oldRepresent(id) ? `represent:${id}` : null,
  (cannotBeOfficer(firm, id) !== null) !== oldOfficer(id) ? `officer:${id}` : null,
  (cannotAssign(firm, id) !== null) !== oldAssign(id) ? `assign:${id}` : null,
]).filter(Boolean);
ok(`SE2 pass: for all ${ids.length} people the three rules refuse and allow exactly as before (words only)`, diff.length === 0, diff);
ok("SE2 pass: the allowances stay (a licensed representative may represent, a case officer may be one, the firm admin may assign)", cannotRepresent(firm, "rep") === null && cannotBeOfficer(firm, "officer") === null && cannotAssign(firm, "admin") === null);
ok("SE2 fail: someone outside the firm is still refused by all three", cannotRepresent(firm, "stranger") === "That person is not in your firm." && cannotBeOfficer(firm, "stranger") === "That person is not in your firm." && cannotAssign(firm, "stranger") === "Only your own firm's cases can be changed.");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
