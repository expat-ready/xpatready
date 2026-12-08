// QA-920 (Bug in the test, Minor, IR-6 · R1.75's case page) and QA-922 (UX, Minor, R1.100's Settings → Terms), qa
// after-merge 8 Dec 2026 (main 8dcbd8138). Source-reading check: no server, no browser, no model call.
//   QA-920: check_ir6_case_overview_browser.ts dates "yesterday" in UTC (toISOString), while the firm's day is its own
//           zone (America/Toronto): from 00:00 to ~05:00 UTC the step is "due today" there and BR-3/BR-4 go red.
//           Passes once the check dates its steps in the firm's zone (or the API's own "today").
//   QA-922: Settings → Terms writes "Accepted" with toLocaleString() and no locale or zone: "12/8/2026, 1:34:57 AM",
//           an all-number date (8 Dec or 12 Aug?) in the browser's zone, unlike "8 Dec 2026" on every other screen.
//           Passes once the page writes the date in words in the firm's zone.
// FAILS today on main 8dcbd8138 (both).   tsx studio/tests/qa/check_qa920_922_clock_words.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, "..", "..");
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, seen?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${label}${cond ? "" : ` — ${JSON.stringify(seen)}`}`); };

const ir6 = readFileSync(join(STUDIO, "tests/check_ir6_case_overview_browser.ts"), "utf8");
const ymd = ir6.split("\n").find((l) => /const ymd\s*=/.test(l)) ?? "";
ok("QA-920: the IR-6 check dates its government step in the firm's zone, not UTC's toISOString()", !/toISOString\(\)/.test(ymd), ymd.trim());

const terms = readFileSync(join(STUDIO, "web/src/modules/platform/terms/acceptances-page.tsx"), "utf8");
const bare = terms.split("\n").filter((l) => /acceptedAt/.test(l) && /toLocaleString\(\)/.test(l));
ok("QA-922: Settings → Terms writes the acceptance time with a locale and the firm's zone (never a bare toLocaleString())", bare.length === 0, bare.map((l) => l.trim()));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
