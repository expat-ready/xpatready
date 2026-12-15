// PL-3 (G12; design/production-look-research-2026-12-08.md §3): Pricing's trust strip and questions never say more than
// qa says. Reads the one claims file (web/src/modules/platform/signup/pricing-claims.ts) and the statuses qa gave the rows
// it cites (PINNED below, as IR-8's claims check does): every row named must exist; a claim resting on a row that is not
// Works must say "being proven" or "at launch"; every legal answer carries "Unconfirmed: no counsel."; five questions,
// three strip items (Canada hosting, walls between firms, audit chain), each strip item a link to /trust. A pass on the
// real file and a fail for each rule on a planted copy. No database, no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl3_pricing_claims.ts
import { COUNSEL, FAQ, OFFER, PENDING_WORDS, STRIP, TRUST_PATH, type Claim } from "../web/src/modules/platform/signup/pricing-claims.ts";

/** qa's status for each row the claims cite, copied from product/qa/CAPABILITIES.md on main 0fed41941 (7 Dec 2026).
 *  Pinned, not read (IR-8's reason: a suite reading qa's list would make every qa verdict a code change). When qa moves
 *  R1.1 or R1.3 to Works, the follow-up that drops "at launch" or "being proven" updates this line in the same PR. */
const PINNED: Record<string, string> = { "R1.1": "Partial", "R1.3": "Partial", "R1.4": "Works", "R1.8": "Works", "R1.14": "Works", "R1.22": "Works",
  "R1.34": "Works", "R1.35": "Works", "R1.65": "Works", "R1.90": "Works", "R1.91": "Works", "R1.97": "Works" };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

export function problems(claims: readonly Claim[], caps: Map<string, string>): string[] {
  const out: string[] = [];
  for (const c of claims) {
    if (!c.rows.length) out.push(`${c.id}: names no row`);
    for (const r of c.rows) {
      if (!caps.has(r)) out.push(`${c.id}: names ${r}, which is not a row`);
      else if (caps.get(r) !== "Works" && !PENDING_WORDS.some((w) => `${c.title} ${c.text}`.includes(w))) out.push(`${c.id}: rests on ${r} (${caps.get(r)}) but does not say "being proven" or "at launch"`);
    }
    if (c.legal && COUNSEL !== "Unconfirmed: no counsel.") out.push(`${c.id}: the counsel line is not "Unconfirmed: no counsel."`);
  }
  return out;
}

const caps = new Map(Object.entries(PINNED));
const all = [...STRIP, ...FAQ, ...OFFER];   // PL-12: the offer line is scanned like every claim (R1.35 Works, qa 11 Dec)
const real = problems(all, caps);
ok("PL-3 claims scan pass: every row named exists, every claim on a row not yet Works says so, legal answers carry the counsel line", real.length === 0, real);
ok("PL-3: five questions and three strip items (Canada hosting, walls between firms, audit chain)", FAQ.length === 5 && STRIP.map((s) => s.id).join(",") === "canada,walls,chain", { faq: FAQ.length, strip: STRIP.map((s) => s.id) });
ok("PL-3: the strip links to the public Trust page (/trust, IR-8 #5631)", TRUST_PATH === "/trust");
ok("PL-3: the data, walls and leaving answers are marked legal (they carry the counsel line)", ["where", "other-firms", "leave"].every((id) => FAQ.find((f) => f.id === id)?.legal));

const copy = () => all.map((c) => ({ ...c, rows: [...c.rows] }));
const p1 = copy(); const walls = p1.find((c) => c.id === "walls")!; walls.text = "Each request works only inside its own firm, case files included.";
ok("fail: a claim on a Partial row (R1.3) said as done is refused", problems(p1, caps).some((p) => p.startsWith("walls: rests on R1.3")));
const p2 = copy(); p2.find((c) => c.id === "chain")!.rows.push("R1.9999");
ok("fail: a claim naming a row that does not exist is refused", problems(p2, caps).some((p) => p.includes("R1.9999, which is not a row")));
const p3 = copy(); p3.find((c) => c.id === "change")!.rows = [];
ok("fail: a claim naming no row is refused", problems(p3, caps).includes("change: names no row"));
const p4 = copy(); p4.find((c) => c.id === "canada")!.text = "Files, backups and the app are hosted in Canada.";
ok("fail: production hosting in Canada (R1.1 Partial) said as done is refused", problems(p4, caps).some((p) => p.startsWith("canada: rests on R1.1")));
// Review round 1 (d0b10713) Important 1: the old walls wording, a flat "works only inside its own firm" with a hedge
// clause after it, said more than R1.4 proves; R1.4's own words are kept from now on.
ok("review I-1: no strip line or answer says a request works \"only inside\" a firm (R1.4 proves the firm is set per request, not the walls)", all.every((c) => !/only inside/i.test(`${c.title} ${c.text}`)), all.map((c) => c.id));
console.log(`\nPL-3 claims: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
