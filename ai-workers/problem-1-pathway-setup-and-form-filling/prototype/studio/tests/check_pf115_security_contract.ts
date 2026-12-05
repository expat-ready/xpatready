// PF-115 part 2 (concept screens/PF-115/concept-part2.md §6, §8 m2; breaker m5): the console's own checks agree with part 1's
// schema. Every case below goes through the page's domainProblem/reasonProblem and through PLATFORM_SETTINGS' zod schema;
// a pass and a fail each: what the page lets through the server accepts, and what the page refuses the server refuses.
// Also the values in words and canRevertTo (§8 M2). Pure, no database, US$0. Run from prototype/:
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf115_security_contract.ts
import { recorder } from "./runtime/api.ts";
import { PLATFORM_SETTINGS } from "../api/src/platform/platform-settings/service.ts";
import { canRevertTo, domainProblem, reasonProblem, valueWords, AUTO_LOGOUT_KEY, DOMAINS_KEY } from "../web/src/modules/system/security-settings-contract.ts";

const { ok, summary } = recorder();
const schema = PLATFORM_SETTINGS[DOMAINS_KEY].schema;
const base = ["expatready.com"];
const good = ["expatready.ca", "a-b.example.co.uk", "x1.io", `${"a".repeat(63)}.com`];
const bad = ["ExpatReady.ca", "not a domain", "expatready.com.", "-x.com", "x-.com", "x..com", "x.c0m", "münchen.de", `${"a".repeat(64)}.com`, "expatready.com"];
for (const d of good) ok(`PF-115 contract pass: '${d}' passes the page's check and the server's schema`, domainProblem(` ${d} `, base) === null && schema.safeParse([...base, d]).success);
for (const d of bad) ok(`PF-115 contract fail: '${d}' is refused by the page and by the server`, domainProblem(d, base) !== null && !schema.safeParse([...base, d.trim()]).success);
const fifty = Array.from({ length: 50 }, (_, i) => `d${i}.example.com`);
ok("PF-115 contract fail: a 51st domain is refused by both (50, Sample)", domainProblem("d50.example.com", fifty) !== null && !schema.safeParse([...fifty, "d50.example.com"]).success);
ok("PF-115 contract pass: the 50th is accepted by both", domainProblem("d49.example.com", fifty.slice(0, 49)) === null && schema.safeParse(fifty).success);
ok("PF-115 contract pass: a reason of 500 characters with trailing spaces is accepted (the server trims)", reasonProblem(`${"é".repeat(500)}   `) === null);
ok("PF-115 contract fail: no letter or digit, or 501 characters, is refused", reasonProblem("   ") !== null && reasonProblem("—!") !== null && reasonProblem("a".repeat(501)) !== null);
ok("PF-115 contract pass: the values in words", valueWords(DOMAINS_KEY, ["a.com", "b.com"]) === "a.com, b.com" && valueWords(AUTO_LOGOUT_KEY, { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }) === "60 min idle · 12 h · Enforced" && valueWords(AUTO_LOGOUT_KEY, { idleMinutes: 45, absoluteMinutes: 90, mode: "DISABLED" }) === "45 min idle · 1 h 30 min · Off");
const s = { version: 3, value: { mode: "ENFORCED", idleMinutes: 60, absoluteMinutes: 720 } };
ok("PF-115 contract fail (§8 M2): no Revert to the current version, or to one holding the current value in another key order", !canRevertTo(s, { version: 3, value: s.value }) && !canRevertTo(s, { version: 1, value: { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" } }));
ok("PF-115 contract pass (§8 M2): Revert to a different value; a list in another order is a different value (as the server's same)", canRevertTo(s, { version: 2, value: { idleMinutes: 45, absoluteMinutes: 720, mode: "ENFORCED" } }) && canRevertTo({ version: 2, value: ["a.com", "b.com"] }, { version: 1, value: ["b.com", "a.com"] }));
process.exit(summary() ? 1 : 0);
