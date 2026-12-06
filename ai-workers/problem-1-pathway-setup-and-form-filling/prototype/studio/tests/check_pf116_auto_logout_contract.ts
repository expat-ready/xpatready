// PF-116 part 2 (concept screens/PF-116/concept-part2.md §9; round 3 challenge M1, m1): the console's pure auto-logout parts
// agree with part 1. The form's own checks against part 1's zod schema (a pass and a fail each: what the page lets through
// the server accepts, what it refuses the server refuses); the card's words equal the server's; the warning's plan (the
// 12-hour end first, DISABLED, the 2-minute lead); the ping's pace at the 5-minute floor; a 422's fields onto the form;
// the countdown words. Pure, no database, US$0. Run from prototype/:
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf116_auto_logout_contract.ts
import { recorder } from "./runtime/api.ts";
import { PLATFORM_SETTINGS } from "../api/src/platform/platform-settings/service.ts";
import { idleWords as serverIdle, maxAgeWords as serverMax } from "../api/src/platform/system-identity/session-policy.ts";
import { autoLogoutFields, clockWords, draftOf, draftProblems, draftValue, idleWords, maxAgeWords, pingEveryMs, plan, spokenWords, WARN_BEFORE_MS } from "../web/src/modules/system/auto-logout-contract.ts";
import { endedWords } from "../web/src/modules/system/contract.ts";

const { ok, summary } = recorder();
const schema = PLATFORM_SETTINGS["staff.auto_logout"].schema;
const server = (idle: string, absolute: string) => schema.safeParse({ idleMinutes: Number(idle.trim()), absoluteMinutes: Number(absolute.trim()), mode: "ENFORCED" }).success;
const good: [string, string][] = [["60", "720"], ["5", "60"], ["240", "1440"], [" 59 ", "60"], ["239", "240"]];
const bad: [string, string][] = [["4", "720"], ["241", "1440"], ["60", "59"], ["60", "1441"], ["60", "60"], ["300", "240"], ["7.5", "720"], ["", "720"], ["60", "abc"], ["-5", "720"]];
for (const [i, a] of good) ok(`PF-116 contract pass: idle ${i.trim()} / absolute ${a} passes the page and the server`, draftProblems({ idle: i, absolute: a }) === null && server(i, a));
for (const [i, a] of bad) ok(`PF-116 contract fail: idle '${i}' / absolute '${a}' is refused by the page and by the server`, draftProblems({ idle: i, absolute: a }) !== null && !server(i, a));
const words = (i: string, a: string) => { const r = schema.safeParse({ idleMinutes: Number(i), absoluteMinutes: Number(a), mode: "ENFORCED" }); return r.success ? [] : r.error.issues.map((x) => x.message); };
ok("PF-116 contract pass: the page's words are the server's (below range, above range, idle not below absolute)",
  words("4", "720").includes(draftProblems({ idle: "4", absolute: "720" })!.idle!) && words("60", "1441").includes(draftProblems({ idle: "60", absolute: "1441" })!.absolute!)
  && words("300", "240")[0] !== undefined && words("120", "90").includes(draftProblems({ idle: "120", absolute: "90" })!.idle!));
ok("PF-116 contract pass: the draft round-trips the stored value", JSON.stringify(draftValue(draftOf({ idleMinutes: 45, absoluteMinutes: 600, mode: "DISABLED" }))) === JSON.stringify({ idleMinutes: 45, absoluteMinutes: 600, mode: "DISABLED" }));
ok("PF-116 contract pass (SR-5): the card's words equal the server's for both codes", idleWords(60) === serverIdle(60) && maxAgeWords(720) === serverMax(720) && idleWords(45) === serverIdle(45)
  && endedWords("SESSION_IDLE", serverIdle(60)) === "You were signed out after 1 hour without activity. Sign in again." && endedWords("SESSION_MAX_AGE", serverMax(720))!.includes("12 hours"));
ok("PF-116 contract fail (SR-5): without the server's words the card still says which rule", /without activity/.test(endedWords("SESSION_IDLE", null)!) && /too old/.test(endedWords("SESSION_MAX_AGE", null)!));
const p = plan({ idleEndsInMs: 60 * 60_000, maxEndsInMs: 12 * 3_600_000 });
ok("PF-116 contract pass (SR-1): the warning is due 2 minutes before the idle end", p.warnInMs === 60 * 60_000 - WARN_BEFORE_MS && p.idleEndInMs === 60 * 60_000 && p.noticeInMs[0] === 12 * 3_600_000 - 10 * 60_000 && p.noticeInMs[1] === 12 * 3_600_000 - 2 * 60_000);
const m = plan({ idleEndsInMs: 60 * 60_000, maxEndsInMs: 30 * 60_000 });
ok("PF-116 contract fail (M4): no idle warning when the 12-hour end comes first; the notice instead", m.warnInMs === null && m.maxEndInMs === 30 * 60_000);
const n = plan({ idleEndsInMs: 60 * 60_000, maxEndsInMs: 61 * 60_000 });
ok("PF-116 contract pass (round 3 m1): an idle end 1 minute before the 12-hour end is still warned", n.warnInMs === 58 * 60_000);
const d = plan({ idleEndsInMs: null, maxEndsInMs: null });
ok("PF-116 contract fail: DISABLED shows nothing", d.warnInMs === null && d.maxEndInMs === null && d.noticeInMs.length === 0);
ok("PF-116 contract pass: inside the last 2 minutes the warning is due at once", plan({ idleEndsInMs: 90_000, maxEndsInMs: 3_600_000 }).warnInMs === 0);
ok("PF-116 contract pass (round 3 M1): pings every 5 minutes at 60 idle, every 100 s at the 5-minute floor (before the 3-minute warning)", pingEveryMs(60) === 300_000 && pingEveryMs(5) === 100_000 && pingEveryMs(5) < 5 * 60_000 - WARN_BEFORE_MS);
const f = autoLogoutFields({ "value.idleMinutes": "At least 5 minutes.", "value.absoluteMinutes": "At most", "value.mode": "no off", reason: "needed", value: "whole", other: "x" });
ok("PF-116 contract pass: a 422's fields land on their fields; others go to the summary", f.errors.idle === "At least 5 minutes." && f.errors.absolute === "At most" && f.errors.mode === "no off" && f.errors.reason === "needed" && f.errors.value === "whole" && f.other[0] === "x");
ok("PF-116 contract pass (m1): the countdown shows m:ss and is spoken in words", clockWords(105_000) === "1:45" && clockWords(-5) === "0:00" && spokenWords(105_000) === "Signing out in 1 minute 45 seconds." && spokenWords(30_000) === "Signing out in 30 seconds." && spokenWords(120_000) === "Signing out in 2 minutes.");
process.exit(summary() ? 1 : 0);
