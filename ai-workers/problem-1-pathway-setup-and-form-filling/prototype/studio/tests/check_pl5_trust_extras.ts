// PL-5 (R1.80; P-944): the Trust page's extras, checked without a browser.
//   1. Subprocessors: every setting in api/src/platform/config/settings.ts, and every environment key the API reads whose
//      name points to an outside company (VENDOR_WORDS), is either in SUBPROCESSORS (api/src/platform/trust/subprocessors.ts)
//      or in OWN_KEYS with its reason; every key an entry names is one the app really reads (no stale entry); each entry
//      has a purpose and a location, never a guessed one. Fails: a planted setting and a planted environment key with no
//      entry are each reported.
//   2. security.txt (RFC 9116): Contact, an Expires in the future and under a year ahead, Policy on the security overview.
//      Fails: a planted Expires 400 days ahead and a file with no Contact are each reported. With a port, the running copy's
//      GET /.well-known/security.txt answers 200 text/plain with the same (and /.well-known/<other> is a 404, not the web app).
//   3. Every legal line reads "Unconfirmed: no counsel".
// No database, no model call (US$0). Run from prototype/ on an isolated copy, never :4400 (without a port, only the parts
// with no server run):
//   zsh studio/tools/isolated.sh screens_pl5 4598 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pl5_trust_extras.ts 4598
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { SETTINGS } from "../api/src/platform/config/settings.ts";
import { NOT_CONFIRMED, OWN_KEYS, SECURITY, SUBPROCESSORS, VENDOR_WORDS, securityContact, securityTxt, type Subprocessor } from "../api/src/platform/trust/subprocessors.ts";

const PORT = process.argv[2] ? Number(process.argv[2]) : null;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const COUNSEL = "Unconfirmed: no counsel.";

// ------------------------------------------------------------------------------------------- 1. subprocessors
const STUDIO = join(import.meta.dirname, "..");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === "node_modules" || f === "cdk.out" ? [] : files(p)) : /\.ts$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : []; });
/** Every environment key a source text names: process.env.X, process.env["X"], env.X and env["X"], and every quoted
 *  PLATFORM_*, STUDIO_* or APP_* name (the named setting lists read with env[n], reviewer I2). */
const ENV_READ = /\b(?:process\.env|env)(?:\.([A-Z][A-Z0-9_]{2,})|\[["']([A-Z][A-Z0-9_]{2,})["']\])/g;
const QUOTED = /["'`]((?:PLATFORM|STUDIO|APP)_[A-Z0-9_]*[A-Z0-9])["'`]/g;   // a whole name, never a prefix ending in _
/** The deploy sets keys as object keys and addEnvironment arguments: every PLATFORM_* or STUDIO_* word there. */
const DEPLOY_WORD = /\b((?:PLATFORM|STUDIO)_[A-Z0-9_]*[A-Z0-9])\b(?!_)/g;
export const keysIn = (text: string, deploy = false): string[] =>
  deploy ? [...text.matchAll(DEPLOY_WORD)].map((m) => m[1]) : [...[...text.matchAll(ENV_READ)].map((m) => m[1] ?? m[2]), ...[...text.matchAll(QUOTED)].map((m) => m[1])];
const envKeys = new Set<string>();
for (const f of files(join(STUDIO, "api", "src"))) for (const k of keysIn(readFileSync(f, "utf8"))) envKeys.add(k);
for (const f of files(join(STUDIO, "deploy", "cdk", "lib"))) for (const k of keysIn(readFileSync(f, "utf8"), true)) envKeys.add(k);
const vendorish = (key: string) => VENDOR_WORDS.some((w) => w.includes("_") ? key.includes(w) : key.split("_").includes(w));

/** Every key that should be in the list and is not, in words: [] when each is listed or ours. */
export function unlisted(settingNames: readonly string[], env: Iterable<string>, subs: readonly Subprocessor[], own: Readonly<Record<string, string>>): string[] {
  const listed = new Set(subs.flatMap((s) => s.keys));
  const out: string[] = [];
  for (const k of settingNames) if (!listed.has(k) && !(k in own)) out.push(`setting ${k} has no subprocessor entry (or OWN_KEYS reason)`);
  for (const k of env) if (vendorish(k) && !settingNames.includes(k) && !listed.has(k) && !(k in own)) out.push(`environment key ${k} names an outside company and has no subprocessor entry`);
  return out;
}
const names = SETTINGS.map((s) => s.name);
ok("setup: the settings list and the API's environment keys are read", names.length > 20 && envKeys.has("DATABASE_URL") && envKeys.has("STUDIO_AI_LIVE"), { settings: names.length, env: envKeys.size });
const real = unlisted(names, envKeys, SUBPROCESSORS, OWN_KEYS);
ok("pass: every setting and every vendor environment key has a subprocessor entry or a reason it is ours", real.length === 0, real);
const p1 = unlisted([...names, "PLATFORM_TWILIO_AUTH_TOKEN"], envKeys, SUBPROCESSORS, OWN_KEYS);
ok("fail (mutation): a planted setting PLATFORM_TWILIO_AUTH_TOKEN with no entry is reported", p1.some((p) => p.includes("PLATFORM_TWILIO_AUTH_TOKEN")), p1);
const p2 = unlisted(names, [...envKeys, "SENDGRID_API_KEY"], SUBPROCESSORS, OWN_KEYS);
ok("fail (mutation): a planted environment key SENDGRID_API_KEY read by the API with no entry is reported", p2.some((p) => p.includes("SENDGRID_API_KEY")), p2);
const planted = 'const SMS_SETTINGS = ["PLATFORM_TWILIO_AUTH_TOKEN", "PLATFORM_TWILIO_SID"] as const;\nconst env = Object.fromEntries(SMS_SETTINGS.map((n) => [n, process.env[n]]));';
const p4 = unlisted(names, [...envKeys, ...keysIn(planted)], SUBPROCESSORS, OWN_KEYS);
ok("fail (mutation, reviewer I2): a vendor key read through a named list with env[n] is found by the scan and reported", p4.some((p) => p.includes("PLATFORM_TWILIO_AUTH_TOKEN")), p4);
const p5 = unlisted(names, [...envKeys, ...keysIn('this.task.defaultContainer!.addEnvironment("PLATFORM_SENDGRID_KEY", key);', true)], SUBPROCESSORS, OWN_KEYS);
ok("fail (mutation, reviewer I2): a vendor key only the deploy sets is found and reported", p5.some((p) => p.includes("PLATFORM_SENDGRID_KEY")), p5);
ok("the scan sees the keys read through named lists and set by the deploy (PLATFORM_AUDIT_ARCHIVE_BUCKET, PLATFORM_FILES_KMS_KEY_ID)", envKeys.has("PLATFORM_AUDIT_ARCHIVE_BUCKET") && envKeys.has("PLATFORM_FILES_KMS_KEY_ID"));
const p3 = unlisted(names, envKeys, SUBPROCESSORS.filter((s) => s.id !== "boldsign"), OWN_KEYS);
ok("fail (mutation): removing the BoldSign entry reports its keys", p3.some((p) => p.includes("PLATFORM_BOLDSIGN_API_KEY")), p3);
const stale = SUBPROCESSORS.flatMap((s) => s.keys.filter((k) => !names.includes(k) && !envKeys.has(k)).map((k) => `${s.id}: ${k}`));
const staleOwn = Object.keys(OWN_KEYS).filter((k) => !names.includes(k) && !envKeys.has(k));
ok("every key an entry or OWN_KEYS names is one the app reads (no stale entry)", stale.length === 0 && staleOwn.length === 0, { stale, staleOwn });
ok("each entry has a name, a purpose, when it is used and a location (Canada with its region, or \"Not confirmed yet\": never guessed)",
  SUBPROCESSORS.every((s) => s.name && s.purpose && s.when && s.keys.length && (s.location === NOT_CONFIRMED || /^Canada \(.*ca-central-1/.test(s.location))),
  SUBPROCESSORS.map((s) => [s.id, s.location]));
ok("ids are unique, and no key is in two entries", new Set(SUBPROCESSORS.map((s) => s.id)).size === SUBPROCESSORS.length
  && new Set(SUBPROCESSORS.flatMap((s) => s.keys)).size === SUBPROCESSORS.flatMap((s) => s.keys).length);

// ------------------------------------------------------------------------------------------- 2. security.txt
const DAY = 86_400_000;
/** Every RFC 9116 problem with a security.txt, in words, as read at `now`. */
export function txtProblems(text: string, now: Date): string[] {
  const out: string[] = [];
  const field = (n: string) => text.split("\n").filter((l) => l.toLowerCase().startsWith(`${n.toLowerCase()}:`)).map((l) => l.slice(n.length + 1).trim());
  const contact = field("Contact"), expires = field("Expires"), policy = field("Policy");
  if (!contact.length) out.push("no Contact");
  if (contact.some((c) => !/^(mailto:|https:|http:\/\/localhost|tel:)/.test(c))) out.push("a Contact is not a URI");
  if (expires.length !== 1) out.push(`Expires appears ${expires.length} times (exactly once)`);
  else {
    const t = Date.parse(expires[0]);
    if (Number.isNaN(t) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(expires[0])) out.push("Expires is not an RFC 3339 time");
    else if (t <= now.getTime()) out.push("Expires is in the past");
    else if (t - now.getTime() >= 365 * DAY) out.push("Expires is a year or more ahead");
  }
  if (policy.some((p) => !p.endsWith(SECURITY.policyPath))) out.push("Policy is not the security overview page");
  if (!text.includes(COUNSEL)) out.push("no counsel line");
  return out;
}
const now = new Date();
const txt = securityTxt(now, "support@expatready.example.com", "https://app.example.com");
ok("security.txt pass: Contact, Expires under a year ahead, Policy on /trust/security, the counsel line", txtProblems(txt, now).length === 0, { problems: txtProblems(txt, now), txt });
const far = txt.replace(/^Expires: .*$/m, `Expires: ${new Date(now.getTime() + 400 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z")}`);
ok("security.txt fail: a planted Expires 400 days ahead is reported", txtProblems(far, now).includes("Expires is a year or more ahead"));
ok("security.txt fail: a file with no Contact is reported", txtProblems(txt.replace(/^Contact: .*\n/m, ""), now).includes("no Contact"));
ok("security.txt fail: an Expires in the past is reported", txtProblems(txt, new Date(now.getTime() + 200 * DAY)).includes("Expires is in the past"));
const sampled = securityTxt(now, "support@expatready.example.com", "https://app.example.com", true);
ok("security.txt with SUPPORT_INBOX unset says its contact is a Sample, not monitored (breaker M2); a set inbox says nothing of the kind",
  sampled.includes("# Sample contact") && sampled.indexOf("# Sample contact") < sampled.indexOf("Contact:") && txtProblems(sampled, now).length === 0 && !txt.includes("Sample contact"));
const S = "support@expatready.example.com";
ok("contact (review N3, Copilot on #6404) pass: a set inbox is used trimmed, not marked Sample", JSON.stringify(securityContact("  security@firm.example  ", S)) === JSON.stringify({ contact: "security@firm.example", sample: false }));
ok("contact fail: a blank or spaces-only inbox gives the Sample address, marked (never \"Contact: mailto:\" with no address)",
  ["", "   ", undefined].every((v) => { const c = securityContact(v, S); return c.contact === S && c.sample && /^Contact: mailto:\S+@/m.test(securityTxt(now, c.contact, null, c.sample)); }));
ok("security.txt with no public address leaves Policy out and keeps Contact and Expires", txtProblems(securityTxt(now, "a@b.example", null), now).length === 0 && !securityTxt(now, "a@b.example", null).includes("Policy:"));

// ------------------------------------------------------------------------------------------- 3. legal lines
ok("the SOC 2 line says planned, not started, with its date (no claim)", SECURITY.soc2.line === "SOC 2 Type II: planned, not started." && /^\d{1,2} [A-Z][a-z]+ 20\d\d$/.test(SECURITY.soc2.asOf));
ok("every legal line reads \"Unconfirmed: no counsel\"", SECURITY.counsel === COUNSEL && txt.includes(`# ${COUNSEL}`));
for (const f of ["parts.tsx", "security-overview-page.tsx"]) {
  const src = readFileSync(join(import.meta.dirname, "..", "web", "src", "modules", "platform", "trust", f), "utf8");
  ok(`${f}: each new card prints the counsel line`, (src.match(/data-trust-counsel/g) ?? []).length >= (f === "parts.tsx" ? 2 : 1));
}

// ------------------------------------------------------------------------------------------- the running copy
if (PORT) {
  const base = `http://localhost:${PORT}`;
  const r = await fetch(`${base}/.well-known/security.txt`);
  const body = await r.text(), t = new Date();
  ok("GET /.well-known/security.txt answers 200 text/plain", r.status === 200 && (r.headers.get("content-type") ?? "").startsWith("text/plain"), { status: r.status, type: r.headers.get("content-type") });
  ok("the served file has Contact and an Expires under a year ahead, and no problem", txtProblems(body, t).length === 0 && /^Contact: mailto:/m.test(body), { problems: txtProblems(body, t), body });
  ok("an isolated copy (SUPPORT_INBOX unset) marks its contact as a Sample", body.includes("# Sample contact"), body);
  ok("its Policy is this copy's own security overview page", body.includes(`Policy: http://localhost:${PORT}${SECURITY.policyPath}`) || !body.includes("Policy:"), body);
  const other = await fetch(`${base}/.well-known/nothing-here`);
  ok("another /.well-known/ path is a 404, never the web app's page", other.status === 404 && !(await other.text()).includes("<!doctype html"), other.status);
  const page = await fetch(`${base}/trust/security`);
  ok("/trust/security is served by the web app (200 html)", page.status === 200 && (page.headers.get("content-type") ?? "").includes("text/html"), page.status);
}
console.log(`\nPL-5 trust extras: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
