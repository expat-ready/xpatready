// QA-896 (R1.3 walls between firms, clause 1 "through the UI"): a browser signed in as firm B's staff cannot read firm A's
// case through the Studio's simulated person. The web sends its staff session on /api/runtime/* as x-staff-session; the
// case door (features/case-firm-door.ts staffSessionAgrees) refuses when the firm it found (the simulated person's, or the
// case's) is not the signed-in firm: a case in the path 404, any other runtime route 403 SIMULATED_PERSON_OTHER_FIRM.
// The header only narrows: a session that is not valid reads as none. On a local copy a request with no session at all is the
// simulated person's door as before (Known gap Q2, QA-622). Off local (test, production) "Acting as" is not switched off, so
// the door refuses a case route without a valid staff session (Lead 43 on #5518; the production copy is
// check_qa621_persona_door_production.ts). Each rule has a pass and a fail.
//   1. the door's decisions without a server (stand-in lookups).
//   2. the isolated copy, through the API: B's session with firm A's person on A's case 404, on the case list B's own
//      cases only (since IJ-1, P-841: the session is the person; 403 before); A's
//      session on A's case 200; B's session with B's own person on B's case 200; a made-up session is 401 (IJ-3; it read
//      as none before).
// Needs Visitor visa released on the copy (it runs tests/runtime/setup_visitor_visa.ts when missing). No model call, US$0.
//   zsh studio/tools/isolated.sh rt_qa896 4588 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa896_staff_session_door.ts 4588 xr_studio_rt_qa896
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import { passDoor, type DoorLookups } from "../api/src/features/case-firm-door.ts";
import { currentFirm, inRequest } from "../api/src/platform/firm-scope.ts";

const [PORT, DB] = process.argv.slice(2);
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// ------------------------------------------------------------------------------- 1. the door's decisions, no server
async function decisions() {
  const [A, B] = [u(101), u(102)], asked: string[] = [];
  const look = (o: Partial<DoorLookups> = {}): DoorLookups => ({
    ofActor: async (a) => (a.id === "user-O" ? A : a.id === "user-S" ? B : null),
    ofCase: async (id) => (id === u(11) ? A : id === u(12) ? B : null),
    ofClient: async (id) => (id === "user-P" ? A : null),
    ofLink: async () => null,
    ofLinkSession: async () => null,
    ofStaffSession: async (t) => { asked.push(t); return t === "session-A" ? A : t === "session-B" ? B : null; },
    ...o,
  });
  const req = (path: string, headers: Record<string, string>, method = "GET") => ({ method, path, url: path, headers });
  const tag = (r: object) => inRequest(r, () => currentFirm());
  const outcome = async (r: ReturnType<typeof req>, l = look()) => { try { await passDoor(r, l); return { status: 0, code: "" }; } catch (e) { return e instanceof HttpException ? { status: e.getStatus(), code: String((e.getResponse() as { code?: string }).code ?? "") } : { status: -1, code: String(e) }; } };

  const aCase = `/api/runtime/cases/${u(11)}`, bCase = `/api/runtime/cases/${u(12)}`;
  const crossCase = await outcome(req(aCase, { "x-actor": "user-O", "x-staff-session": "session-B" }));
  ok("QA-896 fail (door): B's session with A's simulated person on A's case is 404 (as another firm's lead)", crossCase.status === 404, crossCase);
  const own = req(aCase, { "x-actor": "user-O", "x-staff-session": "session-A" });
  ok("QA-896 pass (door): A's session with A's simulated person on A's case passes, tagged with A", (await outcome(own)).status === 0 && tag(own) === A);
  const crossList = await outcome(req("/api/runtime/cases", { "x-actor": "user-O", "x-staff-session": "session-B" }));
  ok("QA-896 fail (door): B's session with A's simulated person on the case list is 403 SIMULATED_PERSON_OTHER_FIRM", crossList.status === 403 && crossList.code === "SIMULATED_PERSON_OTHER_FIRM", crossList);
  const crossOpen = await outcome(req("/api/runtime/cases", { "x-actor": "user-O", "x-staff-session": "session-B" }, "POST"));
  ok("QA-896 fail (door): B's session with A's simulated person cannot open a case in A (403)", crossOpen.status === 403, crossOpen);
  const bOwn = req(bCase, { "x-actor": "user-S", "x-staff-session": "session-B" });
  ok("QA-896 pass (door): B's session with B's own simulated person on B's case passes, tagged with B", (await outcome(bOwn)).status === 0 && tag(bOwn) === B);
  const clientCross = await outcome(req(aCase, { "x-actor": "user-P", "x-staff-session": "session-B" }));
  ok("QA-896 fail (door): a simulated client on A's case under B's session is 404 (the case's firm decides)", clientCross.status === 404, clientCross);
  const unknown = req(aCase, { "x-actor": "user-O", "x-staff-session": "made-up" });
  ok("QA-896 pass (door): a session that is not valid reads as none (the header only narrows)", (await outcome(unknown)).status === 0 && tag(unknown) === A);
  const none = req(aCase, { "x-actor": "user-O" });
  ok("QA-896 pass (door): no session header: the simulated person's door as before (Q2, QA-622)", (await outcome(none)).status === 0 && tag(none) === A);
  asked.length = 0;
  const huge = req(aCase, { "x-actor": "user-O", "x-staff-session": "x".repeat(9000) });
  ok("QA-896 pass (door): an over-long header is never sent to the identity port", (await outcome(huge)).status === 0 && asked.length === 0, asked.length);
  const noSignIn = req(aCase, { "x-actor": "user-O", "x-staff-session": "session-B" });
  ok("QA-896 pass (door): a server with no staff sign-in never reads the header", (await outcome(noSignIn, look({ ofStaffSession: undefined }))).status === 0 && tag(noSignIn) === A);
  asked.length = 0;
  const noFirmCase = await outcome(req(`/api/runtime/cases/${u(99)}`, { "x-actor": "user-P", "x-staff-session": "session-B" }));
  ok("QA-896 pass (door): a case of no firm answers as today (the route's own 404), no session lookup needed", noFirmCase.status === 0 && asked.length === 0, { noFirmCase, asked: asked.length });

  // Lead 43 on #5518: "Acting as" is not switched off in test or production, so off local a case route needs a valid session.
  const off = (o: Partial<DoorLookups> = {}) => look({ offLocal: () => true, ...o });
  const offNone = await outcome(req(aCase, { "x-actor": "user-O" }), off());
  ok("QA-896 fail (door, off local): A's case with only a simulated person is 403 SIMULATED_PERSON_REFUSED", offNone.status === 403 && offNone.code === "SIMULATED_PERSON_REFUSED", offNone);
  const offList = await outcome(req("/api/runtime/cases", { "x-actor": "user-O" }, "POST"), off());
  ok("QA-896 fail (door, off local): opening a case with only a simulated person is 403 SIMULATED_PERSON_REFUSED", offList.status === 403 && offList.code === "SIMULATED_PERSON_REFUSED", offList);
  const offNobody = await outcome(req("/api/runtime/openable", {}), off());
  ok("QA-896 fail (door, off local): a case route with no person and no session is refused too", offNobody.status === 403 && offNobody.code === "SIMULATED_PERSON_REFUSED", offNobody);
  const offMadeUp = await outcome(req(aCase, { "x-actor": "user-O", "x-staff-session": "made-up" }), off());
  ok("QA-896 fail (door, off local): a session that is not valid is refused (it reads as none)", offMadeUp.status === 403 && offMadeUp.code === "SIMULATED_PERSON_REFUSED", offMadeUp);
  const offHuge = await outcome(req(aCase, { "x-actor": "user-O", "x-staff-session": "x".repeat(9000) }), off());
  ok("QA-896 fail (door, off local): an over-long session header is refused", offHuge.status === 403, offHuge);
  const offNoSignIn = await outcome(req(aCase, { "x-actor": "user-O", "x-staff-session": "session-A" }), off({ ofStaffSession: undefined }));
  ok("QA-896 fail (door, off local): a server with no staff sign-in refuses every case route", offNoSignIn.status === 403 && offNoSignIn.code === "SIMULATED_PERSON_REFUSED", offNoSignIn);
  const offOwn = req(aCase, { "x-actor": "user-O", "x-staff-session": "session-A" });
  ok("QA-896 pass (door, off local): A's session with A's simulated person on A's case passes, tagged with A", (await outcome(offOwn, off())).status === 0 && tag(offOwn) === A);
  const offCross = await outcome(req(aCase, { "x-actor": "user-O", "x-staff-session": "session-B" }), off());
  ok("QA-896 fail (door, off local): B's session on A's case is still 404", offCross.status === 404, offCross);
  const offLink = await outcome(req("/api/link/session", {}), off());
  ok("QA-896 pass (door, off local): a link route is not a case route (its own session decides)", offLink.status === 0, offLink);
  const onLocal = await outcome(req(aCase, { "x-actor": "user-O" }), look({ offLocal: () => false }));
  ok("QA-896 pass (door, local): only a simulated person still passes on a local copy (Q2)", onLocal.status === 0, onLocal);
}

// ------------------------------------------------------------------------------- 2. the isolated copy, through the API
async function throughApi() {
  const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
  type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
  const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const signIn = async (firmKey: string, actorId: string) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const tA = await signIn("sample-firm", "user-R"), tB = await signIn("sample-solo", "user-S");
  ok("setup: a staff session at each Sample firm (local stand-in)", !!tA && !!tB);
  const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
  ok("setup: Visitor visa releasable on this copy", !!vv);
  const run = Date.now().toString(36);
  const kA = await api("POST", "/runtime/cases", { "x-actor": "user-O" }, { combinationId: vv?.combination_id, reference: `Q896-A-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client A" } });
  const kB = await api("POST", "/runtime/cases", { "x-actor": "user-S" }, { combinationId: vv?.combination_id, reference: `Q896-B-${run}`, clientActor: "user-Q", principal: { displayName: "Sample Client B" } });
  ok("setup: a case at each firm (201, 201)", kA.status === 201 && kB.status === 201, [kA.status, kB.status]);
  const cA = kA.body?.id as string, cB = kB.body?.id as string;

  const cross = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": tB });
  ok("QA-896 fail (API): B's session + A's simulated person on A's case: 404, nothing of A's case", cross.status === 404 && !JSON.stringify(cross.body).includes(`Q896-A-${run}`) && !JSON.stringify(cross.body).includes("Sample Client A"), cross);
  const crossList = await api("GET", "/runtime/cases", { "x-actor": "user-O", "x-staff-session": tB });
  // IJ-1 (P-841): a valid session is the person, so this is B's own list (200), never A's; before IJ-1 it was 403.
  ok("QA-896 fail (API, since IJ-1): B's session + A's simulated person on the case list lists B's cases only, no A case", crossList.status === 200 && !JSON.stringify(crossList.body).includes(`Q896-A-${run}`) && JSON.stringify(crossList.body).includes(cB), { s: crossList.status, code: crossList.body?.code });
  const ownA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": tA });
  ok("QA-896 pass (API): A's session + A's simulated person reads A's case (200)", ownA.status === 200 && JSON.stringify(ownA.body).includes(`Q896-A-${run}`), ownA.status);
  const ownB = await api("GET", `/runtime/cases/${cB}`, { "x-actor": "user-S", "x-staff-session": tB });
  ok("QA-896 pass (API): B's session + B's own simulated person reads B's case (200)", ownB.status === 200 && JSON.stringify(ownB.body).includes(`Q896-B-${run}`), ownB.status);
  const bOnA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-S", "x-staff-session": tB });
  ok("QA-896 fail (API): B's session + B's own person on A's case: refused, nothing of A's case", bOnA.status >= 400 && !JSON.stringify(bOnA.body).includes("Sample Client A"), bOnA.status);
  // Breaker m1: a simulated client under B's session gets the same answer for A's real case as for a made-up id.
  const clientOnA = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-Q", "x-staff-session": tB });
  const clientOnNone = await api("GET", `/runtime/cases/${crypto.randomUUID()}`, { "x-actor": "user-Q", "x-staff-session": tB });
  ok("QA-896 fail (API, breaker m1): A's real case and a made-up id answer alike (404, same body), so no id is confirmed", clientOnA.status === 404 && JSON.stringify(clientOnA.body) === JSON.stringify(clientOnNone.body), { a: clientOnA.body, none: clientOnNone.body });
  const madeUp = await api("GET", `/runtime/cases/${cA}`, { "x-actor": "user-O", "x-staff-session": "not-a-session" });
  // IJ-3 (QA-622): a session that is not valid is refused 401 on a server with staff sign-in, never read as none.
  ok("QA-896 fail (API, since IJ-3): a made-up session is 401 SESSION_ENDED, nothing of the case", madeUp.status === 401 && madeUp.body?.code === "SESSION_ENDED" && !JSON.stringify(madeUp.body).includes(`Q896-A-${run}`), madeUp);
}

await decisions();
if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
