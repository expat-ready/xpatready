// qa probe, R1.5 ("Sign-in only with the second step; a wrong code, an expired code and repeated wrong tries refused in
// words"), after #3815 (PF-4bs part 2a: the sign-in page's two doors on the local stand-in) merged. Written by the
// scheduled qa after-merge round of 1 Dec. No sign-in page exists yet, so it tries the doors the way a person's typing
// reaches them, through the API, on an isolated copy with the local stand-in (Sample password, RFC 6238 codes):
//   S1 the email typed with capitals signs in like the lower-case one (set-up step, a key to add to the app).
//   S2 an email pasted with a space after it is refused in words on the email (not a 500, not the password answer).
//   S3 the 6-digit code typed as the app shows it, "123 456", is accepted (QA: fails today, CODE_REFUSED, and the try
//      counts against the attempt's five).
//   S4 the code pasted with a space after it is accepted (QA: fails today, same).
//   S5 the right code signs in: a token, and /api/platform/me answers as that person.
//   S6 two parallel right codes on one new attempt (a double click): exactly one token.
//   S7 a wrong password in Hindi gets the same plain 401 as any wrong password.
//   S8 a 1,001-character password is refused in words on the field (422), never a 500.
// Run from prototype/:
//   zsh studio/tools/isolated.sh r15 4476 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh r15 4476 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/probe_r15_sign_in_doors.ts r15 4476
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHmac } from "node:crypto";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "r15", Number(process.argv[3] ?? 4476)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const PASSWORD = "Sample-pass-01";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys do
type Ans = { status: number; body: any };
let hop = 10;   // each step from its own address, so one step's tries never meet another's limit
const j = async (method: string, path: string, body?: unknown, token?: string, addr = `203.0.113.${hop}`): Promise<Ans> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": addr, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const unb32 = (s: string) => { let bits = 0, v = 0; const out: number[] = []; for (const c of s.replace(/=+$/, "")) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const totp = (key: string, at = Date.now()) => {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac("sha1", unb32(key)).update(c).digest(), o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000)).padStart(6, "0");
};

try {
  await seedSampleFirms(db);
  const email = sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE' order by s.email limit 1`);
  const shout = email.replace(/^[^@]+/, (u) => u.toUpperCase());

  // S1
  hop++; const s1 = await j("POST", "/api/platform/session/sign-in", { email: shout, password: PASSWORD });
  ok("R1.5 S1 (PF-4bs DW1): the email typed with capitals signs in (200, step set-up, a key for the app)", s1.status === 200 && s1.body?.step === "set-up" && !!s1.body?.key && !!s1.body?.attempt, { status: s1.status, body: s1.body });
  const key = String(s1.body?.key ?? ""), attempt = String(s1.body?.attempt ?? "");

  // S2
  hop++; const s2 = await j("POST", "/api/platform/session/sign-in", { email: `${email} `, password: PASSWORD });
  ok("R1.5 S2: an email pasted with a space after it is refused in words about the email (422 EMAIL_INVALID), never a 500", s2.status === 422 && s2.body?.code === "EMAIL_INVALID" && /space/.test(String(s2.body?.detail)), { status: s2.status, body: s2.body });

  // S3, S4: the code as the app shows it, and pasted with a space (each on the set-up attempt; at most 2 of its 5 tries)
  const code = totp(key);
  hop++; const s3 = await j("POST", "/api/platform/session/sign-in/code", { attempt, code: `${code.slice(0, 3)} ${code.slice(3)}` });
  ok("R1.5 S3: the code typed as the authenticator app shows it (\"123 456\") is accepted (a token)", s3.status === 200 && !!s3.body?.token, { status: s3.status, body: s3.body });
  let token = String(s3.body?.token ?? "");
  if (!token) {
    hop++; const s4 = await j("POST", "/api/platform/session/sign-in/code", { attempt, code: `${code} ` });
    ok("R1.5 S4: the code pasted with a space after it is accepted (a token)", s4.status === 200 && !!s4.body?.token, { status: s4.status, body: s4.body });
    token = String(s4.body?.token ?? "");
  } else ok("R1.5 S4: the code pasted with a space after it is accepted (not tried: S3 already signed in)", true);

  // S5
  if (!token) { hop++; const s5a = await j("POST", "/api/platform/session/sign-in/code", { attempt, code: totp(key) }); token = String(s5a.body?.token ?? ""); }
  const me = token ? await j("GET", "/api/platform/me", undefined, token) : { status: 0, body: null };
  ok("R1.5 S5 (PF-4bs DW2): the right 6-digit code signs in; /api/platform/me answers 200 as that person", !!token && me.status === 200 && JSON.stringify(me.body).toLowerCase().includes(email.toLowerCase()), { me: me.status, body: me.body });

  // S6: a new attempt (now enrolled: step code), the next window's code sent twice at once
  hop++; const a6 = await j("POST", "/api/platform/session/sign-in", { email, password: PASSWORD });
  const next = totp(key, Date.now() + 30_000);
  hop++; const both = await Promise.all([1, 2].map(() => j("POST", "/api/platform/session/sign-in/code", { attempt: a6.body?.attempt, code: next })));
  const tokens = both.filter((r) => r.status === 200 && r.body?.token).length;
  ok("R1.5 S6: a double click on the code (two parallel right codes on one attempt) signs in exactly once; the other is told to start again", a6.body?.step === "code" && tokens === 1 && both.some((r) => r.status === 401), { step: a6.body?.step, both: both.map((r) => [r.status, r.body?.code]) });

  // S7
  hop++; const s7 = await j("POST", "/api/platform/session/sign-in", { email, password: "गलत-पासवर्ड-०१" });
  ok("R1.5 S7: a wrong password in Hindi gets the same plain 401 (\"That email and password don't match.\")", s7.status === 401 && s7.body?.code === "SIGN_IN_REFUSED" && s7.body?.detail === "That email and password don't match.", { status: s7.status, body: s7.body });

  // S8
  hop++; const s8 = await j("POST", "/api/platform/session/sign-in", { email, password: "x".repeat(1001) });
  ok("R1.5 S8: a 1,001-character password is refused in words on the field (422), never a 500", s8.status === 422 && JSON.stringify(s8.body).includes("password"), { status: s8.status, body: s8.body });
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
