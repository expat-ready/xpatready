// STAGING-PRODUCTION-READY (R1.1; founder D1 "My address + role" and D3 "Film 1's fictional names", 17 Dec; P-1045;
// P-1051 and the tech lead, Lead 8 on #7522: the firm people are made by the founder's hand walk, so this check covers
// the content staff, whom a job still makes). Read only (no database, no network, no AWS call):
//   N1  tools/staging-content-staff.ts CONTENT_STAFF is exactly +author, +reviewer and +approver, each named by the role
//       word the local copy uses (web/src/lib/simulated-people.ts user-A, user-C, user-B) and holding its content role;
//       the job's PEOPLE (tools/staging-content-staff.sh) names the same suffixes and roles;
//   N2  aliasOf: base local+suffix@domain; an existing +tag is replaced, never stacked; lower case;
//   N3  the task's arguments take only those aliases of ONE address, refuse an example.com address, and say why without
//       printing the address;
//   N4  the firm people the promote job checks (tools/staging-wall-user.sh PEOPLE) carry Film 1's names
//       (samples/firms.json user-R, user-O, user-S) for owner, caseofficer and firm2;
//   N5  the staging people scripts and their workflows hold no example.com address and none of "Smoke staff",
//       "Sample Leaver", "Sample Wall Owner", "Demo firm (Sample)", "sample-demo"; while it exists, the workflow the
//       founder will copy in (product/screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed) too (REVIEW-7522 N2);
//   N6  REVIEW-7522 N1: each job's Owner-address check reads the local part and the domain from a here-string, never
//       `printf … | grep -q` under pipefail (shellcheck SC2337); with shellcheck on PATH, it reports no SC2337 on that line.
// Mutation: aliasOf keeps an existing +tag (x+old+author@…) → N2 fails; an example.com address in the .proposed
// workflow → N5 fails; the address check back to `printf … | grep -qE` → N6 fails.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_people_names.ts
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), ROOT = join(STUDIO, "..", "..", "..", ".."), PROBLEM = join(STUDIO, "..", "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const C = await import("../tools/staging-content-staff.ts") as Record<string, unknown>;
const { PEOPLE } = await import("../web/src/lib/simulated-people.ts");
const firms = (JSON.parse(readFileSync(join(STUDIO, "samples", "firms.json"), "utf8")) as { firms: { users: { id: string; name?: string }[] }[] }).firms;

// N1
type Content = { suffix?: string; displayName: string; role: string; email?: string };
const content = (C.CONTENT_STAFF ?? []) as Content[];
const like: Record<string, string> = { author: "user-A", reviewer: "user-C", approver: "user-B" };
const roleOf: Record<string, string> = { author: "platform-content-author", reviewer: "platform-content-reviewer", approver: "platform-content-approver" };
ok("N1 CONTENT_STAFF is +author, +reviewer, +approver", content.map((p) => p.suffix).join(",") === "author,reviewer,approver", content.map((p) => p.suffix ?? p.email));
for (const p of content) {
  const film = PEOPLE.find((x) => x.id === like[p.suffix ?? ""]);
  ok(`N1 +${p.suffix}: named by its role word as the local copy names ${like[p.suffix ?? ""] ?? "?"} (${film?.name ?? "none"})`, !!film && p.displayName === film.name && !/sample/i.test(p.displayName), p.displayName);
  ok(`N1 +${p.suffix}: holds ${roleOf[p.suffix ?? ""] ?? "?"}`, p.role === roleOf[p.suffix ?? ""], p.role);
}
const jobPeople = /^PEOPLE="([^"]+)"/m.exec(readFileSync(join(STUDIO, "tools/staging-content-staff.sh"), "utf8"))?.[1];
ok("N1 the job's PEOPLE names the same suffixes and roles", jobPeople === "author=platform-content-author reviewer=platform-content-reviewer approver=platform-content-approver", jobPeople);

// N2
const aliasOf = C.aliasOf as ((base: string, suffix: string) => string) | undefined;
ok("N2 aliasOf exists", typeof aliasOf === "function");
if (aliasOf) {
  ok("N2 plain base", aliasOf("someone@firm.test", "author") === "someone+author@firm.test");
  ok("N2 an existing +tag is replaced, never stacked; lower case", aliasOf("Some.One+owner@Firm.Test", "reviewer") === "some.one+reviewer@firm.test");
}

// N3
const argsOf = C.argsOf as ((argv: string[]) => unknown) | undefined;
const sub = "0f8fad5b-d9cb-469f-a165-70867728950e", sub2 = "1f8fad5b-d9cb-469f-a165-70867728950e";
const A = (staff: string) => argsOf?.(["--in-task", "--expect-pool", "ca-central-1_X1", "--staff", staff]);
ok("N3 the three aliases of one address are taken, with the aliases' domain", (A(`a+author@firm.test=${sub},a+reviewer@firm.test=${sub2}`) as { domain?: string } | undefined)?.domain === "firm.test");
for (const [what, staff, says] of [
  ["a Sample address", `content.author.sample@expatready.example.com=${sub}`, /alias/],
  ["another suffix", `a+owner@firm.test=${sub}`, /\+author, \+reviewer or \+approver/],
  ["two addresses", `a+author@firm.test=${sub},b+reviewer@firm.test=${sub2}`, /another address/],
  ["an example.com address", `a+author@example.com=${sub}`, /example\.com/],
] as const) {
  const r = A(staff);
  ok(`N3 ${what}: refused, in words without the address`, typeof r === "string" && says.test(r) && !r.includes("@"), r);
}

// N4
const nameOf = (id: string) => firms.flatMap((f) => f.users).find((u) => u.id === id)?.name ?? "?";
const wall = /^PEOPLE="([^"]+)"/m.exec(readFileSync(join(STUDIO, "tools/staging-wall-user.sh"), "utf8"))?.[1];
const wantWall = [["owner", "-", "user-R"], ["caseofficer", "leaver", "user-O"], ["firm2", "wall", "user-S"]].map(([s, f, u]) => `${s}|${f}|${nameOf(u).replace(/ /g, "_")}`).join(" ");
ok(`N4 the promote job checks Film 1's names (${wantWall})`, wall === wantWall && !wantWall.includes("?"), wall);

// N5
const files = ["tools/staging-wall-user.sh", "tools/staging-content-staff.sh", "tools/staging-content-staff.ts"].map((f) => join(STUDIO, f))
  .concat([".github/workflows/staging-wall-user.yml", ".github/workflows/staging-content-staff.yml"].map((f) => join(ROOT, f)))
  // REVIEW-7522 N2: the workflow the founder will copy in, while it waits as .proposed (a gate file)
  .concat(["product/screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed"].map((f) => join(PROBLEM, f)).filter((f) => existsSync(f)));
ok("N5 the proposed staging-wall-user.yml is scanned while it waits as .proposed (or it is applied and gone)",
  files.some((f) => f.endsWith("staging-wall-user.yml.proposed")) || !existsSync(join(PROBLEM, "product/screens/STAGING-PRODUCTION-READY")));
for (const f of files) {
  const text = readFileSync(f, "utf8"), short = f.slice(ROOT.length + 1);
  const addresses = text.match(/[A-Za-z0-9._%+-]+@(?:[a-z0-9-]+\.)*example\.com/g) ?? [];
  ok(`N5 ${short}: no example.com address`, addresses.length === 0, [...new Set(addresses)]);
  const words = ["Smoke staff", "Sample Leaver", "Sample Wall Owner", "Demo firm (Sample)", "sample-demo"].filter((w) => text.includes(w));
  ok(`N5 ${short}: no old staging person or firm name`, words.length === 0, words);
}

// N6
const hasShellcheck = (() => { try { execFileSync("shellcheck", ["--version"], { stdio: "ignore" }); return true; } catch { return false; } })();
for (const f of ["tools/staging-wall-user.sh", "tools/staging-content-staff.sh"]) {
  const lines = readFileSync(join(STUDIO, f), "utf8").split("\n"), i = lines.findIndex((l) => l.includes("'^[a-z0-9._%-]{1,64}$'"));
  const line = lines[i] ?? "";
  ok(`N6 ${f}:${i + 1}: the Owner-address check reads "$local_part" and "$domain" from a here-string, not printf | grep -q`,
    i >= 0 && /grep -qE '[^']+' <<<"\$local_part"/.test(line) && /grep -qE '[^']+' <<<"\$domain"/.test(line) && !/\|\s*grep/.test(line), line);
  if (hasShellcheck) {
    let out = "[]"; try { out = execFileSync("shellcheck", ["-f", "json", "-S", "warning", join(STUDIO, f)], { encoding: "utf8" }); } catch (e) { out = (e as { stdout?: string }).stdout ?? "[]"; }
    const on = (JSON.parse(out) as { line: number; code: number }[]).filter((x) => x.line === i + 1);
    ok(`N6 ${f}:${i + 1}: shellcheck reports nothing at warning level on the Owner-address check (no SC2337)`, on.length === 0, on);
  } else console.log(`NOTE  N6 ${f}: shellcheck is not on PATH; only the here-string check ran`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
