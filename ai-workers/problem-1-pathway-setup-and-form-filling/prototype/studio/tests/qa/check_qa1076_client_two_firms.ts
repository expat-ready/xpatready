// QA1076-DOOR (QA-1076, GJ11; Release 1 item R1.82): a simulated client whose cases sit in two firms is refused an
// officer-only step with the route's own 403, not the door's 409 CLIENT_IN_TWO_FIRMS. The case side's door
// (api/src/features/case-firm-door.ts) reads the firm of the item, filing or review round named in the path (the
// case's firm, migration 20261212180000_shared__qa1076_door_children), as it does for a case id, and falls back to the
// client's firms only when the path names none of them. On one copy, as GJ11 runs C8.3 and C7.6:
//   set-up: user-P (CLIENT) gets one case in the Sample firm and one in the Sample solo firm, each with a filing, its
//     form items and a review round; the copy then holds user-P's cases in two firms (the QA-1076 state).
//   1. user-P: print step, Ready to file and the officer-only item read answer 403 in either firm (was 409); a review
//      round's read 403 (C8.3-14's clientRead, was 409); nothing is recorded.
//   2. user-P keeps their own client reads in each case's firm (the client questionnaire: 200).
//   3. staff unchanged: each firm's officer reads their own item (200); the Sample firm's officer gets 404 on the solo
//      firm's item, filing and review round (another firm's rows, as a made-up id).
//   4. a made-up item id for user-P: the route's own 404, never 409.
//   5. breaker Minor 1 / reviewer Nit on #6632: user-Q (CLIENT_B), with one case in the solo firm only, asks for firm A's
//      item and filing → 404, as a made-up id; the review round answers as a made-up round does (the door never runs a client as a firm they have no case
//      in, so an existing id there is not told from a made-up one).
// Mutation: in case-firm-door.ts doorFirm, return look.ofClient(actor.id) for item paths (restore the old fall-through)
// → section 1's item lines answer 409 and fail. Mutation 2: drop the lookups' "client has a case in that firm" clause
// (migration) → section 5 answers 403 on firm A's item and filing and fails. Isolated copy only, never :4400. No model call (US$0). Run from prototype/:
//   zsh studio/tools/isolated.sh rt_qa1076 4481 start --ttl 60 AI_LIVE=off && trap 'zsh studio/tools/isolated.sh rt_qa1076 4481 stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa1076_client_two_firms.ts 4481 xr_studio_rt_qa1076
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const [PORT, DBNAME] = [process.argv[2] ?? "4481", process.argv[3] ?? "xr_studio_rt_qa1076"];
if (PORT === "4400") { console.error("refused: never the shared demo (:4400)"); process.exit(2); }
const STUDIO = join(import.meta.dirname, "..", "..");
const m3 = await import("../../acceptance/lib/m3.ts");
const { call, sql, ok, main, firms, openCase, prepare, yearsAgo, CLIENT, CLIENT_B, OFFICER } = m3;

let vv = sql("select id from combination where combination_key='vv.single'");
if (!vv) {
  execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DBNAME], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 });
  vv = sql("select id from combination where combination_key='vv.single'");
}

await main("QA1076-DOOR", "A client in two firms is refused an officer-only step with 403, not 409", async () => {
  if (!vv) { ok("set-up: Visitor visa released on the copy", false); return; }
  const f = await firms();
  const officer = f.officer ?? OFFICER, rep = f.rep ?? "user-R", solo = f.soloRep ?? "user-S";
  // Firm A (Sample firm) and firm B (Sample solo firm), both for user-P (openCase names CLIENT as the client).
  const a = await openCase(vv, [{ role: "principal", name: "Sample Client Q1", dob: yearsAgo(40) }], { representative: rep, caseOfficers: [officer] });
  const b = await openCase(vv, [{ role: "principal", name: "Sample Client Q2", dob: yearsAgo(41) }], { representative: solo, caseOfficers: [solo] });
  const pa = (await prepare(a.id, officer)).p, pb = (await prepare(b.id, solo)).p;
  const fa = pa?.filings[0]?.id, fb = pb?.filings[0]?.id;
  const ia = pa?.items.find((x) => x.kind === "form")?.id, ib = pb?.items.find((x) => x.kind === "form")?.id;
  const ra = (await call("POST", `/runtime/cases/${a.id}/reviews`, { filings: [fa] }, officer)).body?.id as string | undefined;
  const rb = (await call("POST", `/runtime/cases/${b.id}/reviews`, { filings: [fb], now: true }, solo)).body?.id as string | undefined;
  const firmsOfP = Number(sql(`select count(distinct firm_id) from runtime_case where client_actor_id='${CLIENT}'`) ?? 0);
  ok("set-up: user-P has cases in two firms, each with a filing, a form item and a review round", firmsOfP >= 2 && !!fa && !!fb && !!ia && !!ib && !!ra && !!rb, { firmsOfP, fa, fb, ia, ib, ra, rb });

  const steps = () => sql(`select count(*) from sign_step where item_id in ('${ia}','${ib}')`);
  const before = steps(), statusBefore = sql(`select string_agg(status, ',' order by id) from filing where id in ('${fa}','${fb}')`);
  for (const [firm, item, filing, round] of [["firm A", ia, fa, ra], ["firm B", ib, fb, rb]] as const) {
    const print = await call("POST", `/runtime/items/${item}/sign-steps/print`, {}, CLIENT);
    ok(`1 (QA-1076, C7.6-10b): user-P's print step on ${firm}'s item → 403 (the officer's step), not 409`, print.status === 403, { status: print.status, body: print.body });
    const ready = await call("POST", `/runtime/filings/${filing}/ready`, undefined, CLIENT);
    ok(`1 (QA-1076, C7.6-18): user-P's Ready to file on ${firm}'s filing → 403, not 409`, ready.status === 403, { status: ready.status, body: ready.body });
    const read = await call("GET", `/runtime/items/${item}`, undefined, CLIENT);
    ok(`1: user-P's officer-only read of ${firm}'s item → 403, not 409`, read.status === 403, { status: read.status, body: read.body });
    const rr = await call("GET", `/runtime/reviews/${round}`, undefined, CLIENT);
    ok(`1 (C8.3-14 clientRead): user-P's read of ${firm}'s review round → 403, not 409`, rr.status === 403, { status: rr.status, body: rr.body });
  }
  ok("1: nothing is recorded by the refused steps (no sign step, the filings' status unchanged)",
    steps() === before && sql(`select string_agg(status, ',' order by id) from filing where id in ('${fa}','${fb}')`) === statusBefore, { before, after: steps() });

  for (const [firm, c] of [["firm A", a], ["firm B", b]] as const) {
    const q = await call("GET", `/runtime/cases/${c.id}/questionnaire?mode=client`, undefined, CLIENT);
    ok(`2: user-P still reads their own client questionnaire on ${firm}'s case → 200`, q.status === 200 && Array.isArray(q.body?.sections), { status: q.status, body: q.status === 200 ? "…" : q.body });
  }

  const ownA = await call("GET", `/runtime/items/${ia}`, undefined, officer), ownB = await call("GET", `/runtime/items/${ib}`, undefined, solo);
  ok("3: each firm's officer reads their own firm's item → 200 (staff unchanged)", ownA.status === 200 && ownB.status === 200, { a: ownA.status, b: ownB.status });
  const xItem = await call("GET", `/runtime/items/${ib}`, undefined, officer);
  const xFiling = await call("POST", `/runtime/filings/${fb}/ready`, undefined, officer);
  const xRound = await call("GET", `/runtime/reviews/${rb}`, undefined, officer);
  ok("3: firm A's officer gets 404 on firm B's item, filing and review round (another firm's rows read as made up)",
    xItem.status === 404 && xFiling.status === 404 && xRound.status === 404, { item: xItem.status, filing: xFiling.status, round: xRound.status });

  const madeUp = await call("POST", "/runtime/items/00000000-0000-4000-8000-000000000000/sign-steps/print", {}, CLIENT);
  ok("4: a made-up item id for user-P → the route's own 404, never 409", madeUp.status === 404, { status: madeUp.status, body: madeUp.body });

  const q = await call("POST", "/runtime/cases", { combinationId: vv, reference: `QA1076-Q-${Date.now().toString(36)}`, clientActor: CLIENT_B, principal: { displayName: "Sample Client B" }, representative: solo, caseOfficers: [solo] }, solo);
  const qFirms = sql(`select count(distinct firm_id) from runtime_case where client_actor_id='${CLIENT_B}'`);
  const qItem = await call("GET", `/runtime/items/${ia}`, undefined, CLIENT_B), qPrint = await call("POST", `/runtime/items/${ia}/sign-steps/print`, {}, CLIENT_B);
  const qFiling = await call("POST", `/runtime/filings/${fa}/ready`, undefined, CLIENT_B), qRound = await call("GET", `/runtime/reviews/${ra}`, undefined, CLIENT_B);
  // The review route refuses a client before it reads the round (review-rounds.ts roundOf), so it answers alike for a
  // made-up round: the line compares the two.
  const qRoundMadeUp = await call("GET", "/runtime/reviews/00000000-0000-4000-8000-000000000000", undefined, CLIENT_B);
  ok("5 (breaker Minor 1): user-Q, a client in the solo firm only, gets 404 on firm A's item (read and print) and filing, and firm A's review round answers as a made-up one",
    q.status < 300 && qFirms === "1" && [qItem, qPrint, qFiling].every((x) => x.status === 404) && qRound.status === qRoundMadeUp.status && qRound.status >= 400,
    { open: q.status, qFirms, item: qItem.status, print: qPrint.status, filing: qFiling.status, round: qRound.status, roundMadeUp: qRoundMadeUp.status });
});
