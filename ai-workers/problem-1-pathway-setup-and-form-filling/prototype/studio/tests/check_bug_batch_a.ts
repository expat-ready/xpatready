// BUG-BATCH A (P-1094, case page C6; screens lane): the rules of the batch's Minor fixes, read without a server. Per row a
// FIX line, a "main" line that runs main 627327e553's own expression (copied here) and shows it fails the same test, and
// a WIRED line that reads the screen's source and fails if the screen does not use the rule. No server, no database, no
// model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bug_batch_a.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as A from "../web/src/runtime/bug-batch-a.ts";
import { byClientFor, byPrincipalFor, CONFIRM_WORDS } from "../contracts/runtime.ts";
import { deadWords, type LinkRow } from "../engine/runtime/privacy.ts";
import { LINK_WORDS } from "../contracts/person-link.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const src = (p: string) => readFileSync(fileURLToPath(new URL(`../web/src/${p}`, import.meta.url)), "utf8");
const STAFF = /officer|Confirm section/i;

// ---- QA-358: the adult's own link speaks to the adult
{
  const shown = [byPrincipalFor("Sample Partner"), byClientFor("Sample Partner"), CONFIRM_WORDS.by_principal, CONFIRM_WORDS.staff, CONFIRM_WORDS.waits].map(A.linkAnswerWords);
  ok("QA-358 FIX: on the person's own link no answer words name the officer or the \"Confirm section\"", shown.every((w) => !STAFF.test(w)), shown);
  ok("QA-358 FIX: the principal's answer for them says who gave it and that they keep or change it", /^Answered for you by the person who started the application: it fills your forms now\. Keep it as your answer, or change it$/.test(shown[0]) && shown[0] === shown[1], shown[0]);
  ok("QA-358 FIX: the qa check's words are gone (\"is confirmed before filing\")", shown.every((w) => !/is confirmed before filing/.test(w)));
  ok("QA-358 fail side: the person's own words pass through unchanged", A.linkAnswerWords(CONFIRM_WORDS.person_own) === CONFIRM_WORDS.person_own);
  ok("QA-358 main: main shows the staff words on the link as they are (fails the FIX test)", STAFF.test(byPrincipalFor("Sample Partner")));
  const q = src("runtime/questionnaire.tsx");
  ok("QA-358 WIRED: the part's answer words use linkAnswerWords in link mode only", /\.map\(\(w\) => io\.mode === "link" \? linkAnswerWords\(w\) : w\)/.test(q));
}

// ---- QA-360 (1): the officer's row speaks to staff
{
  const day = new Date("2026-11-09T12:00:00Z"), now = new Date("2026-11-10T12:00:00Z");
  const row = (o: Partial<LinkRow>): LinkRow => ({ sentAt: day, expiresAt: new Date("2026-11-20T12:00:00Z"), acceptedAt: null, voidedAt: null, voidWhy: null, newerSentAt: null, ...o } as LinkRow);
  const dead = [row({ voidedAt: day, voidWhy: "taken_back" }), row({ voidedAt: day, voidWhy: "superseded", newerSentAt: day }), row({ voidedAt: day, voidWhy: "locked" }), row({ expiresAt: day }), row({ voidedAt: day, voidWhy: "not_adult" })].map((l) => deadWords(l, now)!);
  const staff = dead.map(A.officerLinkWhy);
  ok("QA-360 FIX: the officer's row never says \"Ask whoever sent it\" or \"Use the newest email\"", staff.every((w) => !/Ask whoever sent it|Use the newest email/.test(w)), staff);
  ok("QA-360 FIX: after a take back the officer reads when, and what staff can do", staff[0] === "This link was taken back on 9 Nov. Send a new link to let them answer on their own again.", staff[0]);
  ok("QA-360 FIX (review round 1, finding 1): a link ended as not an adult never tells staff to send a new one", dead[4] === LINK_WORDS.notAdult && !/Send a new link|Ask whoever/.test(staff[4]) && /cannot have their own link/.test(staff[4]), staff[4]);
  ok("QA-360 fail side: the person's own dead-link page keeps its words (BR-10)", dead[0] === "This link was taken back on 9 Nov. Ask whoever sent it for a new one." && dead[2] === LINK_WORDS.locked);
  ok("QA-360 main: main shows the dead-link words to the officer as they are (fails the FIX test)", /Ask whoever sent it/.test(dead[0]));
  ok("QA-360 WIRED: the officer's row shows officerLinkWhy(p.link.why)", /data-officer-link-why>\{officerLinkWhy\(p\.link\.why\)/.test(src("runtime/privacy.tsx")));
}

// ---- QA-407: one approval, one time
{
  const at = "2026-11-14T02:04:00Z";
  const mainReady = (x: string) => new Date(x).toLocaleString("en-CA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const mainReview = (x: string) => new Date(x).toLocaleString("en-CA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });
  ok("QA-407 FIX: Ready to file's record line and the review show the same approval in the same words", A.torontoWhen(at) === mainReview(at), A.torontoWhen(at));
  ok("QA-407 FIX: the time is Toronto's, whatever the browser's zone (13 Nov, 9:04 p.m. for 02:04 UTC on 14 Nov)", /Nov 13, 2026/.test(A.torontoWhen(at)) && /09:04/.test(A.torontoWhen(at)), A.torontoWhen(at));
  ok("QA-407 main: in a UTC browser main's Ready to file line differs from the review (fails the FIX test)", process.env.TZ !== "UTC" || mainReady(at) !== mainReview(at), [mainReady(at), mainReview(at)]);
  ok("QA-407 WIRED: Ready to file and the Representative's review both format with torontoWhen", /const when = torontoWhen;/.test(src("runtime/readiness.tsx")) && /const when = torontoWhen;/.test(src("runtime/representative-review.tsx")));
}

process.exit(summary() ? 1 : 0);
