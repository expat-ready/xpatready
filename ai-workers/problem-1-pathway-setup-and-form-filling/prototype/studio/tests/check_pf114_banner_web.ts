// PF-114 part 2 (R1.114; concept-part2 §6): the console Banner page's pure parts, in Node (no browser, no database):
// the counter counts as part 1's server does (trimmed, by character); each refusal has its own words and action, Retry
// only where a retry can succeed (challenge M1); an edit sends only what changed, never a started banner's start; the
// banner in the way of a window is found in the page's own list (challenge m3); the console's time boxes round-trip in a
// half-hour zone and across a DST change (challenge m5: the console's localBox/fromLocalBox, not new helpers).
//   TZ=Asia/Kolkata tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf114_banner_web.ts   (it sets TZ itself)
import { execFileSync } from "node:child_process";
import { recorder } from "./runtime/api.ts";
import { counterWords, editBody, messageLength, MESSAGE_MAX, overlapping, publishBody, refusalOf, type BannerList, type StaffBanner } from "../web/src/modules/system/banner-contract.ts";
import { fromLocalBox, localBox } from "../web/src/modules/system/privacy/contract.ts";

// The time boxes depend on the process's zone: run each zone in its own child (TZ is read once at start).
if (process.argv[2] === "--zone") {
  const [iso] = process.argv.slice(3);
  process.stdout.write(JSON.stringify({ box: localBox(new Date(iso)), back: fromLocalBox(localBox(new Date(iso))) }));
  process.exit(0);
}
const { ok, summary } = recorder();
const inZone = (tz: string, iso: string) => JSON.parse(execFileSync(process.execPath, [...process.execArgv, import.meta.filename, "--zone", iso], { env: { ...process.env, TZ: tz }, encoding: "utf8" })) as { box: string; back: string };

// ------------------------------------------------------------------------------------------------ counter (challenge m4)
const emoji = "👨‍👩‍👧";
const full = `  ${"a".repeat(MESSAGE_MAX - 1)}é  `;
ok("W1 pass: the counter trims and counts characters as the server does: 300 characters with spaces around → \"300 / 300\"; an emoji is one character each code point", counterWords(full) === "300 / 300" && messageLength("😀") === 1 && messageLength(emoji) === [...emoji].length, { full: counterWords(full) });
ok("W1 fail: 301 characters → \"301 / 300\" (over the limit, as the server's 422)", counterWords(`${full.trim()}x`) === "301 / 300", counterWords(`${full.trim()}x`));

// ------------------------------------------------------------------------------------------------ refusals (challenge M1)
const kinds = {
  fields: refusalOf(422, { code: "INVALID", fields: { endAt: "The end is after the start." } }).kind,
  overlap: refusalOf(409, { code: "BANNER_OVERLAP" }).kind, stale: refusalOf(409, { code: "STALE_VERSION" }).kind,
  same: refusalOf(409, { code: "SAME_VALUE" }).kind, ended: refusalOf(409, { code: "BANNER_ENDED" }).kind,
  gone: refusalOf(404, { code: "BANNER_NOT_FOUND" }).kind, forbidden: refusalOf(403, { code: "MISSING_PERMISSION" }).kind,
  signedOut: refusalOf(401, { code: "SESSION_REVOKED" }).kind, retry5xx: refusalOf(503, null).kind, retryNet: refusalOf(null, null).kind,
};
ok("W2 pass: each refusal its own kind: 422 fields, overlap, stale, same, ended, gone, forbidden, signed out; a 5xx and a network error → Retry",
  Object.entries(kinds).every(([k, v]) => v === (k.startsWith("retry") ? "retry" : k)), kinds);
ok("W2 fail: BANNER_ENDED, BANNER_NOT_FOUND, 403 and 401 never offer Retry (a retry gets the same refusal)",
  [kinds.ended, kinds.gone, kinds.forbidden, kinds.signedOut].every((k) => k !== "retry"), kinds);
const overlapWords = refusalOf(409, { code: "BANNER_OVERLAP" });
ok("W2 pass: the overlap's words are part 1's: \"Another banner is active then\"", overlapWords.kind === "overlap" && overlapWords.words.startsWith("Another banner is active then"), overlapWords);

// ------------------------------------------------------------------------------------------------ bodies
const b = (over: Partial<StaffBanner>): StaffBanner => ({ id: "11111111-1111-4111-8111-111111111111", version: 3, messageEn: "Hello.", messageFr: "Bonjour.", severity: "info", dismissible: true,
  startAt: "2026-12-04T10:00:00.000Z", endAt: "2026-12-04T12:00:00.000Z", status: "current", createdByName: "Sample Owner", createdAt: "2026-12-04T09:00:00.000Z", endedAt: null, endedByName: null, ...over });
const cur = b({});
const draft = { messageEn: "Hello.", messageFr: "Salut.", start: localBox(new Date("2026-12-04T09:00:00Z")), end: localBox(new Date(cur.endAt)), severity: "info" as const, dismissible: true, reason: "" };
const e1 = editBody(cur, draft);
ok("W3 pass: an edit sends only what changed and the version seen (the French message), never a started banner's start",
  JSON.stringify(e1) === JSON.stringify({ expectedVersion: 3, messageFr: "Salut." }), e1);
const e2 = editBody(b({ status: "scheduled" }), { ...draft, messageFr: "Bonjour.", start: localBox(new Date("2026-12-04T11:00:00Z")) });
ok("W3 fail: a scheduled banner's moved start is sent (as an instant)", e2.startAt === "2026-12-04T11:00:00.000Z" && !("messageFr" in e2), e2);
const pb = publishBody({ ...draft, reason: "  " });
ok("W3 pass: a publish sends the messages, the window as instants, severity and dismissible; a blank reason is left out", pb.endAt === cur.endAt && !("reason" in pb) && pb.severity === "info" && pb.dismissible === true, pb);

// ------------------------------------------------------------------------------------------------ overlap from the list
const list: BannerList = { current: cur, scheduled: [b({ id: "22222222-2222-4222-8222-222222222222", status: "scheduled", startAt: "2026-12-05T10:00:00.000Z", endAt: "2026-12-05T12:00:00.000Z" })], history: [], canChange: true };
ok("W4 pass: the banner in the way of a window is found in the list (the current one; then the scheduled one)",
  overlapping(list, "2026-12-04T11:00:00.000Z", "2026-12-04T13:00:00.000Z", null)?.id === cur.id && overlapping(list, "2026-12-05T11:30:00.000Z", "2026-12-06T00:00:00.000Z", null)?.status === "scheduled");
ok("W4 fail: none for a window that only touches the current one's end, for the banner itself, or for an unreadable box",
  overlapping(list, cur.endAt, "2026-12-04T13:00:00.000Z", null) === null && overlapping(list, "2026-12-04T11:00:00.000Z", "2026-12-04T11:30:00.000Z", cur.id) === null && overlapping(list, null, cur.endAt, null) === null);

// ------------------------------------------------------------------------------------------------ time boxes (challenge m5)
const k = inZone("Asia/Kolkata", "2026-12-04T09:15:00.000Z");
ok("W5 pass: in Asia/Kolkata (UTC+5:30) 09:15 UTC is the box 14:45 and back to the same instant", k.box === "2026-12-04T14:45" && k.back === "2026-12-04T09:15:00.000Z", k);
const before = inZone("America/Toronto", "2026-03-08T06:30:00.000Z"), after = inZone("America/Toronto", "2026-03-08T07:30:00.000Z");
ok("W5 pass: across Toronto's DST change (8 Mar 2026) 06:30 UTC is 01:30 EST and 07:30 UTC is 03:30 EDT, each back to its instant",
  before.box === "2026-03-08T01:30" && before.back === "2026-03-08T06:30:00.000Z" && after.box === "2026-03-08T03:30" && after.back === "2026-03-08T07:30:00.000Z", { before, after });
ok("W5 fail: an unreadable box is null (sent as typed, so the API names the field)", fromLocalBox("tomorrow") === null && fromLocalBox("") === null);

process.exit(summary() ? 1 : 0);
