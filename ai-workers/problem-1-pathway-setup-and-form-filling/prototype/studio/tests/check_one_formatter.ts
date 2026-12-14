// One formatter for dates and times (Desk 5's plan for the Lead, 14 Dec: QA-613, the date part of QA-813): web/src/lib/format.ts
// writes every staff date "2 Dec 2026" and every date with a time "2 Dec 2026, 06:46", always in a named zone. Each line passes and
// fails. F the formatter itself, near midnight, where the firm's day and the browser's or UTC's differ · A the front office's
// arrivedLabel follows the zone it is given (QA-613: main ignored it and used the browser's) · G the guard: the files this
// change moved onto the formatter keep no formatter of their own (toLocale*, Intl.DateTimeFormat), so the ledger and the
// statement beside it read one way (QA-813) and the retainer pages one way (QA-613). No server, database or browser; US$0.
//   tsx --tsconfig studio/web/tsconfig.json studio/tests/check_one_formatter.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dateTimeWords, dateWords, LOADING_TIME } from "../web/src/lib/format.ts";
import { arrivedLabel } from "../web/src/modules/front-office/sales/time.ts";

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => { if (cond) { pass++; console.log(`PASS  ${name}`); } else { fail++; console.log(`FAIL  ${name}${got === undefined ? "" : `\n      got: ${JSON.stringify(got)}`}`); } };
const WEB = join(import.meta.dirname, "..", "web", "src");

// 03:30 UTC on 2 Dec is 22:30 on 1 Dec in Toronto (the Sample firm's zone) and 12:30 on 2 Dec in Tokyo.
const LATE = "2026-12-02T03:30:00Z", TORONTO = "America/Toronto";
// ------------------------------------------------------------------------------------------------------- F formatter
ok("F1 pass: a moment in the firm's zone reads its day, month in words, year and a 24-hour time", dateTimeWords(LATE, TORONTO) === "1 Dec 2026, 22:30", dateTimeWords(LATE, TORONTO));
ok("F1 fail: the same moment in another zone reads that zone's day, never the firm's", dateTimeWords(LATE, "Asia/Tokyo") === "2 Dec 2026, 12:30", dateTimeWords(LATE, "Asia/Tokyo"));
ok("F2 pass: a date alone is the firm's day (1 Dec in Toronto)", dateWords(LATE, TORONTO) === "1 Dec 2026", dateWords(LATE, TORONTO));
ok("F2 fail: in UTC (a stored money day) it is the UTC day, 2 Dec", dateWords(LATE, "UTC") === "2 Dec 2026", dateWords(LATE, "UTC"));
ok("F3: midnight reads 00:00 (a 24-hour clock, never 24:00), a one-digit day has no leading zero", dateTimeWords("2026-03-05T05:00:00Z", TORONTO) === "5 Mar 2026, 00:00", dateTimeWords("2026-03-05T05:00:00Z", TORONTO));
ok("F4: an empty or unreadable value reads nothing, never \"Invalid Date\" and never a thrown error (review r1 N3)", dateWords(null, TORONTO) === "" && dateTimeWords(undefined, TORONTO) === "" && dateTimeWords("", TORONTO) === "" && dateWords("not a date", TORONTO) === "" && dateTimeWords("2026-13-45", TORONTO) === "");
ok("F5 pass (review r1 I2): September reads \"Sep\", as the money module's day() writes it", dateWords("2026-09-05T16:00:00Z", TORONTO) === "5 Sep 2026" && dateTimeWords("2026-09-05T16:00:00Z", TORONTO) === "5 Sep 2026, 12:00", [dateWords("2026-09-05T16:00:00Z", TORONTO), dateTimeWords("2026-09-05T16:00:00Z", TORONTO)]);
ok("F5 fail (review r1 I2): never the locale's four-letter \"Sept\"", !/Sept/.test(dateWords("2026-09-30T16:00:00Z", "UTC") + dateTimeWords("2026-09-30T16:00:00Z", "UTC")));

// ------------------------------------------------------------------------------------------- A arrivedLabel (QA-613)
ok("A1 pass (QA-613): the lead's arrival reads in the firm's zone it is given (1 Dec, 22:30 in Toronto)", arrivedLabel(LATE, TORONTO) === "1 Dec 2026, 22:30", arrivedLabel(LATE, TORONTO));
ok("A1 fail (QA-613): another firm's zone gives another day; the browser's zone plays no part", arrivedLabel(LATE, "Asia/Kolkata") === "2 Dec 2026, 09:00", arrivedLabel(LATE, "Asia/Kolkata"));
ok("A2: while the firm's zone is loading (null) the label reads \"…\", never a time in the browser's zone and never a gap in a sentence (review r1 N2)", arrivedLabel(LATE, null) === LOADING_TIME && LOADING_TIME === "…", arrivedLabel(LATE, null));

// --------------------------------------------------------------------------------- G no formatter of their own (guard)
const MOVED = [
  "modules/front-office/sales/lead-page.tsx", "modules/front-office/sales/lead-owner.tsx", "modules/front-office/sales/pipeline-page.tsx",
  "modules/front-office/sales/prospect-page.tsx", "modules/front-office/compliance/identity/identity-panel.tsx",
  "modules/front-office/compliance/conflict/conflict-panel.tsx", "modules/front-office/compliance/conflict/confirm-page.tsx",
  "modules/front-office/person-export/export-menu.tsx", "modules/front-office/retainers/retainer-page.tsx",
  "modules/front-office/retainers/declined.tsx", "modules/front-office/retainers/templates-page.tsx", "modules/front-office/retainers/firm-sign.tsx",
  "modules/client-money/trust/party.tsx", "modules/client-money/statements/send-statement.tsx",
];
// identity-panel's EXPIRY is a stored calendar date (YYYY-MM-DD) written in UTC on purpose (challenge m4): its own line.
const ALLOWED = [/const EXPIRY = new Intl\.DateTimeFormat\("en-CA", \{ dateStyle: "medium", timeZone: "UTC" \}\);/];
const own = MOVED.flatMap((f) => readFileSync(join(WEB, f), "utf8").split("\n").map((l, i) => [f, i + 1, l] as const)
  .filter(([, , l]) => /toLocale(Date|Time)?String\(|new Intl\.DateTimeFormat\(/.test(l) && !ALLOWED.some((a) => a.test(l))).map(([f, n]) => `${f}:${n}`));
ok("G1 pass (QA-613, QA-813): the 14 moved files write dates and times only through lib/format.ts", own.length === 0, own);
const party = readFileSync(join(WEB, "modules/client-money/trust/party.tsx"), "utf8"), statement = readFileSync(join(WEB, "modules/client-money/statements/send-statement.tsx"), "utf8");
ok("G2 (QA-813): the trust ledger and the statement beside it write their dates through the same call, dateWords(…, \"UTC\")",
  /const at = \(iso: string\) => dateWords\(iso, "UTC"\);/.test(party) && /const at = \(iso: string\) => dateWords\(iso, "UTC"\);/.test(statement));
const zoned = MOVED.filter((f) => f.includes("/front-office/")).filter((f) => { const s = readFileSync(join(WEB, f), "utf8"); return !/useFirmZone\(\)/.test(s); });
ok("G3 (QA-613): each moved front-office screen reads the firm's zone (useFirmZone) for its times", zoned.length === 0, zoned);
// G4 (review r1 N1): arrivedLabel(iso) without a zone still compiles (the Leads list, held by #6796, uses it), so every
// call in the moved files must pass the zone, and every day(...) helper call in the retainer files too.
const noZone = MOVED.flatMap((f) => readFileSync(join(WEB, f), "utf8").split("\n").map((l, i) => [f, i + 1, l] as const)
  .filter(([, , l]) => [...l.matchAll(/(?<![\w.])(arrivedLabel|day)\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)].some((m) => !m[2].startsWith("iso") && !m[2].startsWith("d:") && !/,\s*zone\s*$/.test(m[2])))
  .map(([f, n, l]) => `${f}:${n}: ${l.trim().slice(0, 120)}`)).filter((x) => !x.includes("send-statement.tsx") && !x.includes("party.tsx"));
ok("G4 (QA-613, review r1 N1): every arrivedLabel(…) and day(…) call in the moved front-office files passes the firm's zone", noZone.length === 0, noZone);

console.log(`\nOne formatter (QA-613, QA-813): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
