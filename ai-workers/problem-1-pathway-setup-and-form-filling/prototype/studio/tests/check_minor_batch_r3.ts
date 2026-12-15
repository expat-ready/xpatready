// MINOR-BATCH-R3 (runtime lane; Lead 7's brief, resumed by Lead 8 via desk 5, 14 Dec): the rules this batch fixes that
// can be read without a server, a pass and a fail per rule. Each FIX line fails on main 3bc0a01d70.
//   QA-894  the going-cold words count the open days that really passed, not the firm's setting (going-cold.ts markOf)
//   QA-891  idle not below absolute is refused with the rule as an instruction (auto-logout-contract.ts draftProblems)
//   QA-367  an AI finding's line on Ready to file says what disagrees (readiness-inputs.ts whyOf)
//   QA-620  the owner history says which rule placed an arriving lead, and with whom, by name (placed-words.ts placedOf)
// Server sides: QA-891 in check_pf115_registry.ts and check_pf116_staff_timeout.ts, QA-367 in check_c75_review_runs_api.ts,
// QA-540 in check_fo9a_phone_edit.ts (its QA-540 lines). No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r3.ts
import { markOf } from "../api/src/front-office/automation/recipes/going-cold.ts";
import type { FirmCalendar } from "../api/src/platform/calendar/working-days.ts";
import { whyOf } from "../api/src/readiness-inputs.ts";
import { draftProblems } from "../web/src/modules/system/auto-logout-contract.ts";
import { placedOf } from "../web/src/modules/front-office/sales/placed-words.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();

// ---------------------------------------------------------------------------------------------------- QA-894
// Toronto, open Monday to Friday. Last activity Wed 4 Nov 2026 10:00 local; read on Mon 14 Dec 2026 at the same minute.
// Open days after 4 Nov up to and including 14 Dec: 5-6 Nov (2), five full weeks 9 Nov-11 Dec (25), 14 Dec (1) = 28.
// The count is worked out only for the one-record read (count = true, review r1 I1); the 5-minute scan does not ask.
const week = ["MON", "TUE", "WED", "THU", "FRI"].map((day) => ({ day, opens: "09:00", closes: "17:00" }));
const cal: FirmCalendar = { zone: "America/Toronto", hours: week, closedDays: [] };
const last = new Date("2026-11-04T15:00:00Z"), now = new Date("2026-12-14T15:00:00Z");
const idle = markOf(last, 7, cal, now, true);
ok("QA-894 FIX: a lead idle 40 calendar days (28 open days) reads its own count, not the firm's setting of 7", idle.cold && idle.openDays === 28 && !idle.openDaysMore, { cold: idle.cold, openDays: idle.openDays, more: idle.openDaysMore });
const closed = markOf(last, 7, { ...cal, closedDays: ["2026-11-11"] }, now, true);
ok("QA-894 FIX: a closed day in between is not counted (27)", closed.openDays === 27, closed.openDays);
const minuteBefore = markOf(last, 7, cal, new Date(now.getTime() - 60_000), true);
ok("QA-894: a minute before the same wall-clock minute, the day has not passed yet (27)", minuteBefore.openDays === 27, minuteBefore.openDays);
const years = markOf(new Date("2021-12-14T15:00:00Z"), 7, cal, now, true);
ok("QA-894 (review r1 I1): idle five years, the count stops at two years' worth and says more (more than N open days)", years.openDaysMore && years.openDays >= 500 && years.openDays <= 530, { openDays: years.openDays, more: years.openDaysMore });
const t0 = performance.now(); for (let k = 0; k < 200; k++) markOf(new Date("2016-12-14T15:00:00Z"), 7, cal, now, true); const per = (performance.now() - t0) / 200;
ok("QA-894 (review r1 I1): the count is capped, so a lead idle ten years costs what one idle two years does (one record's read, never the scan; under 40 ms a call, about 12 ms here)", per < 40, `${per.toFixed(2)} ms a call`);
const scan = markOf(last, 7, cal, now);
ok("QA-894 (review r1 I1): the scan's mark (no count asked) is cold with the setting, as on main", scan.cold && scan.openDays === 7 && !scan.openDaysMore, scan);
const fresh = markOf(new Date("2026-12-10T15:00:00Z"), 7, cal, now, true);
ok("QA-894 fail side: a lead with activity 2 open days ago is not going cold (the setting stays the threshold)", !fresh.cold && fresh.openDays === 7, { cold: fresh.cold, openDays: fresh.openDays });
const justCold = markOf(new Date("2026-12-03T15:00:00Z"), 7, cal, now, true);
ok("QA-894: exactly at the threshold the count is the setting (7)", justCold.cold && justCold.openDays === 7, { cold: justCold.cold, openDays: justCold.openDays });

// ---------------------------------------------------------------------------------------------------- QA-891
const cross = draftProblems({ idle: "120", absolute: "60" });
ok("QA-891 FIX: idle 120 with absolute 60 is refused under Idle with the rule as an instruction, naming the absolute minutes",
  cross?.idle === "The idle minutes must be fewer than the absolute minutes (60).", cross);
ok("QA-891 fail side: idle 30 with absolute 60 passes", draftProblems({ idle: "30", absolute: "60" }) === null);
ok("QA-891: equal minutes are refused too (120 and 120)", draftProblems({ idle: "120", absolute: "120" })?.idle === "The idle minutes must be fewer than the absolute minutes (120).");

// ---------------------------------------------------------------------------------------------------- QA-367
// The reasons as the app stores them (engine/runtime/form-review.ts `said`, review r1 I2): one line per round.
const agreed = ["Round 1: MAJOR · Previously married is answered No, but the form says Annulled Marriage.", "Round 2 (blind checker): MAJOR · The marital history contradicts the form."];
ok("QA-367 FIX: an AI finding's line ends with the first round's own reason, without its round or severity", whyOf(agreed) === ": Previously married is answered No, but the form says Annulled Marriage.", whyOf(agreed));
const checkerOnly = ["Round 1: raised nothing on this fact.", "Round 2 (blind checker): MINOR · The dates of the visit disagree."];
ok("QA-367 FIX (review r1 I2): a finding only the checker raised says the checker's reason, never \"raised nothing\"", whyOf(checkerOnly) === ": The dates of the visit disagree.", whyOf(checkerOnly));
ok("QA-367: a bare sentence (no round label) is used as it is", whyOf(["The dates disagree"]) === ": The dates disagree.");
ok("QA-367 fail side: no round with a reason, nothing added (no empty colon, no \"raised nothing\", no failed-rules words)",
  whyOf([]) === "" && whyOf(null) === "" && whyOf(["  "]) === "" && whyOf("not a list") === "" && whyOf(["Round 1: raised nothing on this fact.", "Round 2 (blind checker): its finding on this fact failed the rules (the quote is not on the form)."]) === "");

// ---------------------------------------------------------------------------------------------------- QA-620
const ANA = "0b6b6c9e-1111-4a4a-8888-000000000001", names = (id: string) => (id === ANA ? "Ana Sample" : "a colleague");
ok("QA-620 FIX: round robin names the rule and the person by name",
  placedOf(`Lead 12 arrived by the web form, assigned to staff ${ANA} by round robin.`, names) === "; the round-robin rule gave it to Ana Sample");
ok("QA-620 FIX: the default owner rule, by name",
  placedOf(`Lead 13 arrived by hand, assigned to staff ${ANA.toUpperCase()} by the default owner rule.`, names) === "; the default owner rule gave it to Ana Sample");
ok("QA-620: a booking's host, by name", placedOf(`Lead 14 arrived by a booking, owned by the booking's host, staff ${ANA}.`, names) === "; given to the booking's host, Ana Sample");
ok("QA-620: left in Unassigned leads says why", placedOf("Lead 15 arrived by the web form, left in Unassigned leads: no one in the rule's turn is active.", names) === "; left in Unassigned leads: no one in the rule's turn is active");
ok("QA-620 fail side: no rule acted, nothing added; a staff id is never shown", placedOf("Lead 16 arrived by hand.", names) === "" && !placedOf(`Lead 12 arrived by the web form, assigned to staff ${ANA} by round robin.`, names).includes(ANA));

process.exit(summary() ? 1 : 0);
