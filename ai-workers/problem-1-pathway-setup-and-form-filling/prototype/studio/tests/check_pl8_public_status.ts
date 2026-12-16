// PL-8 part 1 (CR-352): the public status read's rules, in Node with fakes (no database, no server). A pass and a fail each:
//   S1 the five parts, in order, each Working when its health check is well;
//   S2 a failing health check shows that part Not working (fake): readiness bad → App, Client links and IRCC form fill;
//      a stuck fill queue → IRCC form fill only; a Not working, Not set up or out-of-date check row → Email or File
//      uploads; a read that throws or never answers → Not working, never a throw; no row yet → Not checked yet;
//   S3 maintenance: on with both messages → shown with the end; off, starting up (unknown) or a failed read → not shown;
//   S4 the shared reading: a second call within 30 s asks no source again; after 30 s it asks again; maintenance is read
//      every call (so it shows within PF-113's 5 s);
//   S5 no firm data: the answer has only asOf, maintenance and the parts' id and state (a check's facts and error words,
//      planted in the fake, never leave);
//   S7 breaker fixes: Under maintenance while on (B2); /status never under the firm maintenance cover (B1); the page's
//      schema refuses an empty or partial list and unreadable dates (B4);
//   S6 wiring: the feature file registers the route and its service; the route is GET api/health/status (under the
//      path PF-113's guard leaves open during maintenance) and is the only verb.
// US$0, no model call.   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl8_public_status.ts
import { CACHE_MS, PART_IDS, PART_LIMIT_MS, PublicStatusReader, publicMaintenance, readParts, rowState, type StatusSources } from "../api/src/platform/status/public-status.ts";
import { OFF, UNKNOWN } from "../api/src/platform/maintenance/state.ts";
import { recorder } from "./runtime/api.ts";
import feature from "../api/src/features/platform-public-status.ts";
import { PublicStatusController, PublicStatusService } from "../api/src/platform/status/routes.ts";
import { closedDuringMaintenance } from "../api/src/platform/maintenance/guard.ts";
import { PATH_METADATA, METHOD_METADATA } from "@nestjs/common/constants.js";
import { NEVER_COVERED } from "../web/src/lib/maintenance.ts";
import { PublicStatus as PageAnswer } from "../web/src/modules/platform/status/contract.ts";

const { ok, summary } = recorder();
type Rows = Awaited<ReturnType<StatusSources["integrations"]>>["items"];
const wellRows: Rows = [{ service: "email", state: "STAND_IN" }, { service: "files", state: "WORKING" }, { service: "firm-sign-in", state: "STAND_IN" }];
const src = (o: Partial<StatusSources> = {}): StatusSources => ({
  ready: async () => ({ status: "ok" }), health: async () => ({ checks: { fill_queue: { ok: true } } }),
  integrations: async () => ({ items: wellRows }), maintenance: async () => OFF, now: () => Date.parse("2026-12-11T12:00:00Z"), ...o,
});
const states = (p: { id: string; state: string }[]) => Object.fromEntries(p.map((x) => [x.id, x.state]));

// S1
const well = await readParts(src());
ok("PL-8 S1 pass: five parts in order (App, Client links, Email, File uploads, IRCC form fill), all Working when every check is well (a stand-in counts as Working)",
  well.map((p) => p.id).join() === PART_IDS.join() && PART_IDS.length === 5 && well.every((p) => p.state === "WORKING"), well);
// S2
const down = states(await readParts(src({ ready: async () => ({ status: "bad" }) })));
ok("PL-8 S2 fail (fake): readiness bad shows App, Client links and IRCC form fill Not working; Email and File uploads keep their own rows",
  down.app === "NOT_WORKING" && down["client-links"] === "NOT_WORKING" && down["form-fill"] === "NOT_WORKING" && down.email === "WORKING" && down.files === "WORKING", down);
const stuck = states(await readParts(src({ health: async () => ({ checks: { fill_queue: { ok: false } } }) })));
ok("PL-8 S2 fail (fake): a stuck fill queue shows IRCC form fill Not working and nothing else", stuck["form-fill"] === "NOT_WORKING" && stuck.app === "WORKING" && stuck.email === "WORKING", stuck);
const unchecked = states(await readParts(src({ health: async () => ({ checks: { fill_queue: { ok: null } } }) })));
ok("PL-8 S2 fail (review Nit 4): a fill queue that could not be read (ok null) is Not working, never Working by default", unchecked["form-fill"] === "NOT_WORKING" && unchecked.app === "WORKING", unchecked);
const empty = states(await readParts(src({ health: async () => ({ checks: { fill_queue: { ok: true } } }) })));
ok("PL-8 S2 pass: an empty fill queue (ok true) with the app well is Working", empty["form-fill"] === "WORKING", empty);
const signIn = states(await readParts(src({ integrations: async () => ({ items: [...wellRows.filter((r) => r.service !== "firm-sign-in"), { service: "firm-sign-in", state: "NOT_WORKING" }] }) })));
ok("PL-8 S2 fail (review Important 1): a Not working firm sign-in check shows App, Client links and IRCC form fill Not working (App covers signing in)",
  signIn.app === "NOT_WORKING" && signIn["client-links"] === "NOT_WORKING" && signIn["form-fill"] === "NOT_WORKING" && signIn.email === "WORKING", signIn);
const noSignInRow = states(await readParts(src({ integrations: async () => ({ items: wellRows.filter((r) => r.service !== "firm-sign-in") }) })));
ok("PL-8 S2 pass: a firm sign-in check not run yet leaves App to readiness (Working), never Not working", noSignInRow.app === "WORKING", noSignInRow);
const red = states(await readParts(src({ integrations: async () => ({ items: [{ service: "email", state: "NOT_WORKING" }, { service: "files", state: "NOT_SET_UP" }] }) })));
ok("PL-8 S2 fail (fake): a Not working email check and a Not set up file store show Email and File uploads Not working", red.email === "NOT_WORKING" && red.files === "NOT_WORKING" && red.app === "WORKING", red);
const none = states(await readParts(src({ integrations: async () => ({ items: [{ service: "email", state: null }] }) })));
ok("PL-8 S2 pass: a check not run yet (no state, no row) shows Not checked yet", none.email === "CHECKING" && none.files === "CHECKING", none);
ok("PL-8 S2: the row mapping (Working and stand-in Working; Not working and Not set up Not working; none Not checked yet)",
  rowState("WORKING") === "WORKING" && rowState("STAND_IN") === "WORKING" && rowState("NOT_WORKING") === "NOT_WORKING" && rowState("NOT_SET_UP") === "NOT_WORKING" && rowState(null) === "CHECKING" && rowState(undefined) === "CHECKING");
let threw = false, broken: Record<string, string> = {};
try { broken = states(await readParts(src({ ready: async () => { throw new Error("database down at postgres://u:p@h/db"); }, health: () => { throw new Error("sync throw"); }, integrations: async () => { throw new Error("table missing"); } }))); } catch { threw = true; }
ok("PL-8 S2 fail (fake): every source throwing gives five Not working parts, never a throw", !threw && Object.values(broken).length === 5 && Object.values(broken).every((s) => s === "NOT_WORKING"), broken);
const t0 = Date.now();
const late = states(await readParts(src({ integrations: () => new Promise(() => undefined) })));
ok(`PL-8 S2 fail (fake): a check read that never answers reads Not working after ${PART_LIMIT_MS / 1000} s, the others unharmed`,
  late.email === "NOT_WORKING" && late.files === "NOT_WORKING" && late.app === "WORKING" && Date.now() - t0 < PART_LIMIT_MS + 1_500, { late, ms: Date.now() - t0 });
// S3
const on = publicMaintenance({ on: true, messageEn: "Planned work (Sample).", messageFr: "Travaux prévus (Sample).", estimatedEnd: new Date("2026-12-11T14:00:00Z") });
ok("PL-8 S3 pass: maintenance on gives both messages and the end", on.on && on.messageEn === "Planned work (Sample)." && on.messageFr === "Travaux prévus (Sample)." && on.estimatedEnd === "2026-12-11T14:00:00.000Z", on);
const offs = [publicMaintenance(OFF), publicMaintenance(UNKNOWN), publicMaintenance(null), publicMaintenance({ on: true, messageEn: "x", messageFr: null, estimatedEnd: null })];
ok("PL-8 S3 fail: off, starting up (not read yet), a failed read and a state without the French message show no maintenance", offs.every((m) => !m.on && Object.keys(m).join() === "on"), offs);
// S4
let now = Date.parse("2026-12-11T12:00:00Z"), asks = 0, mAsks = 0, mState = OFF as typeof OFF | ReturnType<typeof Object>;
const r = new PublicStatusReader(src({ ready: async () => { asks++; return { status: "ok" }; }, maintenance: async () => { mAsks++; return mState as typeof OFF; }, now: () => now }));
const [a1, a2] = await Promise.all([r.read(), r.read()]);
now += CACHE_MS - 1; mState = { on: true, messageEn: "Now (Sample).", messageFr: "Maintenant (Sample).", estimatedEnd: null };
const a3 = await r.read();
ok("PL-8 S4 pass: two calls at once and one 29.999 s later share one reading of the parts; maintenance is read every call and shows at once",
  asks === 1 && mAsks === 3 && a1.asOf === a2.asOf && a3.asOf === a1.asOf && a3.maintenance.on && !a1.maintenance.on, { asks, mAsks, a3 });
now += 2;
const a4 = await r.read();
ok("PL-8 S4 fail: after 30 s the parts are read again (a new asOf)", asks === 2 && a4.asOf !== a1.asOf, { asks, asOf: a4.asOf });
// S5
const planted = new PublicStatusReader(src({ integrations: async () => ({ items: [{ service: "email", state: "NOT_WORKING", facts: { region: "ca-central-1", firm: "Sample Firm" }, lastError: { words: "client@example.com refused" } } as never] }) }));
const out = JSON.stringify(await planted.read());
const keys = new Set<string>(); JSON.parse(out, (k, v) => { if (k && Number.isNaN(Number(k))) keys.add(k); return v; });
ok("PL-8 S5 fail (planted): a check's facts, region, firm name and error words never leave; the answer's keys are asOf, maintenance, on, parts, id, state",
  !/ca-central|Sample Firm|example\.com|refused|region|firm/i.test(out) && [...keys].sort().join() === "asOf,id,maintenance,on,parts,state", { out, keys: [...keys] });
// S6
const proto = PublicStatusController.prototype as unknown as Record<string, unknown>;
const routed = Object.getOwnPropertyNames(proto).filter((k) => k !== "constructor" && Reflect.getMetadata(PATH_METADATA, proto[k] as object) !== undefined);
const path = `${Reflect.getMetadata(PATH_METADATA, PublicStatusController)}/${Reflect.getMetadata(PATH_METADATA, proto.read as object)}`;
ok("PL-8 S6 pass: the feature registers the route and its service; the route is GET api/health/status, its only handler",
  feature.controllers.includes(PublicStatusController) && feature.providers.includes(PublicStatusService) && path === "api/health/status" && Reflect.getMetadata(METHOD_METADATA, proto.read as object) === 0 && routed.join() === "read", { path, routed });
ok("PL-8 S6 fail: the guard leaves /api/health/status open during maintenance (any case), while a firm path stays closed",
  !closedDuringMaintenance("/api/health/status") && !closedDuringMaintenance("/API/Health/Status") && closedDuringMaintenance("/api/platform/me"));
// S7 (breaker B1, B2, B4)
const mr = new PublicStatusReader(src({ maintenance: async () => ({ on: true, messageEn: "Planned (Sample).", messageFr: "Prévu (Sample).", estimatedEnd: null }) }));
const ms = states((await mr.read()).parts);
ok("PL-8 S7 fail (breaker B2): while maintenance is on, App, Client links, File uploads and IRCC form fill read Under maintenance, never Working; Email keeps its own check",
  ms.app === "MAINTENANCE" && ms["client-links"] === "MAINTENANCE" && ms.files === "MAINTENANCE" && ms["form-fill"] === "MAINTENANCE" && ms.email === "WORKING", ms);
const offS = states((await new PublicStatusReader(src()).read()).parts);
ok("PL-8 S7 pass: with maintenance off no part reads Under maintenance", !Object.values(offS).includes("MAINTENANCE"), offS);
ok("PL-8 S7 fail (breaker B1): the firm maintenance page never covers /status (nor our console); it still covers /pricing, /cases and /statusx",
  NEVER_COVERED.test("/status") && NEVER_COVERED.test("/status/") && NEVER_COVERED.test("/system/firms") && !NEVER_COVERED.test("/pricing") && !NEVER_COVERED.test("/cases") && !NEVER_COVERED.test("/statusx"));
const good = { asOf: "2026-12-11T12:00:00.000Z", maintenance: { on: false }, parts: PART_IDS.map((id) => ({ id, state: "WORKING" })) };
const bad = [{ ...good, parts: [] }, { ...good, parts: good.parts.slice(0, 4) }, { ...good, asOf: "nonsense" }, { ...good, maintenance: { on: true, messageEn: "a", messageFr: "b", estimatedEnd: "nonsense" } }, { ...good, parts: [...good.parts.slice(0, 4), good.parts[0]] }];
ok("PL-8 S7 pass: the page accepts the server's own answer", PageAnswer.safeParse(good).success);
ok("PL-8 S7 fail (breaker B4): the page refuses an empty or partial list, a repeated part and unreadable dates (never 'Every part is working.' or 'Invalid Date')", bad.every((b) => !PageAnswer.safeParse(b).success), bad.map((b) => PageAnswer.safeParse(b).success));
process.exit(summary() ? 1 : 0);
