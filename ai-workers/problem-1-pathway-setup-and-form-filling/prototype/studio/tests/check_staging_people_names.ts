// STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec; P-1045): staging's six people are Film 1's people, each on a
// plus-alias of the address the staging Owner's secret already uses. Read only (no database, no network, no AWS call):
//   N1  tools/staging-member.ts STAGING_PEOPLE names exactly owner, caseofficer and firm2, each a user of a Sample firm of
//       samples/firms.json (the Film 1 copy's firm file) with a personal name, holding that role's roles: the Owner and
//       the second-firm Owner hold OWNER, the Case officer only CASE_OFFICER; the second-firm Owner is on another firm;
//   N2  tools/staging-content-staff.ts STAGING_CONTENT_PEOPLE names exactly author, reviewer and approver, each with the
//       Film 1 copy's name for that role (web/src/lib/simulated-people.ts, the local copy's people) and its content role;
//   N3  aliasOf: base local+suffix@domain; an existing +tag is replaced, never stacked; the domain kept as given in lower
//       case; a base that is not one plain address, an example.com base and an unknown suffix are refused (throws);
//   N4  the six suffixes are exactly +owner, +caseofficer, +firm2, +author, +reviewer, +approver, no two alike;
//   N5  the staging user scripts and their workflows hold no example.com address and none of "Smoke staff",
//       "Sample Leaver", "Sample Wall Owner", "Demo firm (Sample)" or the old kinds' defaults.
// Mutation: aliasOf keeps an existing +tag (x+old+owner@…) → N3 fails.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_people_names.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), ROOT = join(STUDIO, "..", "..", "..", "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const throws = (f: () => unknown) => { try { f(); return false; } catch { return true; } };

const M = await import("../tools/staging-member.ts") as Record<string, unknown>;
const C = await import("../tools/staging-content-staff.ts") as Record<string, unknown>;
const { PEOPLE } = await import("../web/src/lib/simulated-people.ts");
const { rolesOf } = await import("../api/src/platform/seed-sample-firms.ts");
const firms = (JSON.parse(readFileSync(join(STUDIO, "samples", "firms.json"), "utf8")) as { firms: { key: string; users: { id: string; name?: string; duties: string[] }[] }[] }).firms;

// N1
type Person = { suffix: string; firm: string; actor: string; field: string };
const people = (M.STAGING_PEOPLE ?? []) as Person[];
ok("N1 STAGING_PEOPLE names owner, caseofficer and firm2", people.map((p) => p.suffix).join(",") === "owner,caseofficer,firm2", people.map((p) => p.suffix));
const want: Record<string, { roles: string; field: string }> = { owner: { roles: "OWNER", field: "" }, caseofficer: { roles: "CASE_OFFICER", field: "leaver" }, firm2: { roles: "OWNER", field: "wall" } };
for (const p of people) {
  const u = firms.find((f) => f.key === p.firm)?.users.find((x) => x.id === p.actor);
  const name = String(u?.name ?? "");
  ok(`N1 ${p.suffix}: ${p.actor} of ${p.firm} is in the Film 1 copy with a personal name (${name || "none"})`, !!u && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(name) && !/sample|smoke|leaver|demo/i.test(name));
  const roles = u ? rolesOf(u as never).map(String).sort().join("+") : "";
  ok(`N1 ${p.suffix}: holds ${want[p.suffix]?.roles} (file: ${roles || "none"})`, roles.split("+").includes(want[p.suffix]?.roles ?? "?") && (p.suffix !== "caseofficer" || roles === "CASE_OFFICER"));
  ok(`N1 ${p.suffix}: written to the secret's ${want[p.suffix]?.field || "top level"} (the walks read the same keys)`, p.field === want[p.suffix]?.field, p.field);
}
const firmOf = (s: string) => people.find((p) => p.suffix === s)?.firm;
ok("N1 the Owner and the Case officer share the Film 1 firm; the second-firm Owner is on another firm", !!firmOf("owner") && firmOf("owner") === firmOf("caseofficer") && !!firmOf("firm2") && firmOf("firm2") !== firmOf("owner"));

// N2
type Content = { suffix: string; like: string; name: string; role: string };
const content = (C.STAGING_CONTENT_PEOPLE ?? []) as Content[];
ok("N2 STAGING_CONTENT_PEOPLE names author, reviewer and approver", content.map((p) => p.suffix).join(",") === "author,reviewer,approver", content.map((p) => p.suffix));
const roleOf: Record<string, string> = { author: "platform-content-author", reviewer: "platform-content-reviewer", approver: "platform-content-approver" };
for (const p of content) {
  const film = PEOPLE.find((x) => x.id === p.like);
  ok(`N2 ${p.suffix}: named as the Film 1 copy names ${p.like} (${film?.name ?? "none"})`, !!film && film.group === "staff" && p.name === film.name && !/sample/i.test(p.name), p.name);
  ok(`N2 ${p.suffix}: holds ${roleOf[p.suffix]}`, p.role === roleOf[p.suffix], p.role);
}

// N3
const aliasOf = M.aliasOf as ((base: string, suffix: string) => string) | undefined;
ok("N3 aliasOf exists", typeof aliasOf === "function");
if (aliasOf) {
  ok("N3 plain base", aliasOf("someone@firm.test", "owner") === "someone+owner@firm.test");
  ok("N3 an existing +tag is replaced, never stacked", aliasOf("Some.One+old@Firm.Test", "caseofficer") === "some.one+caseofficer@firm.test");
  ok("N3 two addresses, a line break or no @ are refused", throws(() => aliasOf("a@b.test,c@d.test", "owner")) && throws(() => aliasOf("a@b.test\nx", "owner")) && throws(() => aliasOf("nobody", "owner")));
  ok("N3 an example.com base is refused (no Sample address on staging)", throws(() => aliasOf("x@example.com", "owner")) && throws(() => aliasOf("x@sub.example.com", "owner")));
  ok("N3 an unknown suffix is refused", throws(() => aliasOf("x@firm.test", "admin")));
}

// N4
const suffixes = [...people.map((p) => p.suffix), ...content.map((p) => p.suffix)];
ok("N4 the six suffixes, no two alike", suffixes.sort().join(",") === "approver,author,caseofficer,firm2,owner,reviewer" && new Set(suffixes).size === 6, suffixes);
ok("N4 aliasOf takes exactly these six", JSON.stringify([...((M.ALIAS_SUFFIXES ?? []) as string[])].sort()) === JSON.stringify(["approver", "author", "caseofficer", "firm2", "owner", "reviewer"]));

// N5
const files = ["tools/staging-wall-user.sh", "tools/staging-member.ts", "tools/staging-content-staff.sh", "tools/staging-content-staff.ts"].map((f) => join(STUDIO, f))
  .concat([".github/workflows/staging-wall-user.yml", ".github/workflows/staging-content-staff.yml"].map((f) => join(ROOT, f)));
for (const f of files) {
  const text = readFileSync(f, "utf8"), short = f.slice(ROOT.length + 1);
  const addresses = text.match(/[A-Za-z0-9._%+-]+@(?:[a-z0-9-]+\.)*example\.com/g) ?? [];
  ok(`N5 ${short}: no example.com address`, addresses.length === 0, [...new Set(addresses)]);
  const words = ["Smoke staff", "Sample Leaver", "Sample Wall Owner", "Demo firm (Sample)", "sample-demo"].filter((w) => text.includes(w));
  ok(`N5 ${short}: no old staging person or firm name`, words.length === 0, words);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
