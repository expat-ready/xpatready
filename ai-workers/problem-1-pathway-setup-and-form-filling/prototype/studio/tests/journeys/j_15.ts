// J-15 (map row 15, R1.15 "Secrets in a managed store"): "Every secret read at start from the managed store only; image,
// repository, logs and env hold none; a missing secret stops start-up naming it, never its value; firms' own keys stored
// encrypted". Written by the qa lane (7 Dec, Lead 45's ask after nightly 47732223162 found no j_15 for a Works row, P-405)
// from R1.15's proof (qa/reports/2026-12-06-capability-R1.15.md: the staging live check S1-S8 plus PF-8s and PF-24's
// local checks). R1.15 has no screen: it is run, not clicked, so this journey walks the running app's start-up and its
// isolated copy, and reads the staging record:
//   W1 (clause 3, live here): the real server (api/src/main.ts) started as production with secrets missing exits non-zero,
//      naming each missing setting and "Values are never shown"; the value of a secret that was set (a Sample marker, and
//      the database password) appears nowhere in its output. Fail case: supplying a named secret takes it off the list;
//   W2 (clause 1): every secret setting the code reads comes from the managed store: secretSources over SETTINGS, the
//      stack's service.ts (ecs.Secret.fromSecretsManager) and the API code finds nothing; a planted direct read is found;
//   W3 (clause 2, image and repository): the Dockerfile installs no child-process file reader (environTripwire), declares
//      no ENV or ARG holding a secret name with a value, and no tracked .env file holds a secret setting;
//   W4 (clause 4, on this isolated copy): the copy answers, and the sealed-store report on the copy's database finds no non-sealed value (PF-8s);
//   W5 (clauses 1-4, staging, recorded answers, no AWS call): the founder's CloudShell run of deploy/cdk/bin/
//      secrets-live-check.ts on 6 Dec 01:50Z (tests/fixtures/r115/, the output word for word as relayed, sha256 checked):
//      EXIT=0, S1-S8 all PASS, on commit d5cccb8e74, and the record itself holds no secret-shaped value.
// Run from prototype/ (US$0, no model call, live AI off, no AWS call):
//   zsh studio/tools/isolated.sh j15 4415 start --ttl 20 AI_LIVE=off && trap 'zsh studio/tools/isolated.sh j15 4415 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_15.ts j15 4415
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { SECRET_SETTING_NAMES, SETTINGS } from "../../api/src/platform/config/settings.ts";
import { environTripwire, sealedStoreReport, sealedStoreVerdict, secretSources } from "../../api/src/platform/secret-box/stores.ts";
import { apiCode } from "../../tools/sealed-store-report.ts";
import { recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "j15", Number(process.argv[3] ?? 4415)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, "..", ".."), DBNAME = `xr_studio_${NAME}`;
const { ok, summary } = recorder();
const TSX = join(STUDIO, "node_modules", ".bin", "tsx");

// ------------------------------------------------------------------------------------------- W1: start-up refusal
// Sample markers (never real values): a valid-length Zoom client secret and a database password.
const ZOOM = "SampleZoomSecretJ15xq7v", DBPW = "SampleDbPwJ15k2m";
const boot = (extra: Record<string, string>) => {
  const env = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", PLATFORM_ENVIRONMENT: "production",
    DATABASE_URL: `postgresql://xr_app:${DBPW}@127.0.0.1:54329/xr_j15_never`, PLATFORM_ZOOM_CLIENT_SECRET: ZOOM, STUDIO_PORT: "4498", ...extra };
  const r = spawnSync(TSX, ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "api", "src", "main.ts")], { cwd: STUDIO, env, encoding: "utf8", timeout: 120_000 });
  return { status: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
};
const first = boot({});
const named = (out: string) => (out.match(/Missing required settings?: ([^.]+)\./)?.[1] ?? "").split(/,\s*/).filter(Boolean);
const missing1 = named(first.out);
ok("J-15 W1 (clause 3): production start-up with secrets missing stops (exit non-zero) and names each missing secret setting",
  first.status !== 0 && missing1.includes("PLATFORM_STRIPE_SECRET_KEY") && missing1.includes("PLATFORM_SECRET_BOX_KEYS") && /Values are never shown/.test(first.out),
  { status: first.status, missing: missing1 });
ok("J-15 W1 (clause 3): the refusal shows no value: neither the set Zoom secret nor the database password appears in its output",
  !first.out.includes(ZOOM) && !first.out.includes(DBPW), { zoom: first.out.includes(ZOOM), dbpw: first.out.includes(DBPW) });
const second = boot({ PLATFORM_STRIPE_SECRET_KEY: "sk_test_SampleJ15NotARealKey0000000000" });
ok("J-15 W1 fail case: supplying PLATFORM_STRIPE_SECRET_KEY takes it off the list, the start-up still stops on the rest, and the supplied value is not shown",
  second.status !== 0 && !named(second.out).includes("PLATFORM_STRIPE_SECRET_KEY") && named(second.out).includes("PLATFORM_SECRET_BOX_KEYS") && !second.out.includes("SampleJ15NotARealKey"),
  { status: second.status, missing: named(second.out) });

// ------------------------------------------------------------------------------------------- W2: only the managed store
const service = readFileSync(join(STUDIO, "deploy", "cdk", "lib", "service.ts"), "utf8"), code = apiCode();
const src = secretSources({ settings: SETTINGS, serviceTs: service, code });
ok("J-15 W2 (clause 1): every secret setting the API reads is injected from the managed store (ecs.Secret.fromSecretsManager); no other source",
  src.findings.length === 0 && /ecs\.Secret\.fromSecretsManager\(/.test(service), src.findings);
const planted = secretSources({ settings: SETTINGS, serviceTs: service, code: [...code, "const k = process.env.PLATFORM_J15_PARTNER_API_KEY;"] });
ok("J-15 W2 fail case: a planted direct read of a new credential from the environment is found", planted.findings.length > 0, planted.findings);

// ------------------------------------------------------------------------------------------- W3: image and repository
const dockerfile = readFileSync(join(STUDIO, "Dockerfile"), "utf8");
ok("J-15 W3 (clause 2): the image installs no child-process reader of the environment file (environTripwire)", environTripwire(dockerfile, service).length === 0, environTripwire(dockerfile, service));
const declared = dockerfile.split("\n").filter((l) => /^\s*(ENV|ARG)\b/i.test(l) && SECRET_SETTING_NAMES.some((n) => new RegExp(`\\b${n}\\s*[= ]\\s*\\S`).test(l)));
ok("J-15 W3 (clause 2): the Dockerfile declares no ENV or ARG giving a secret setting a value", declared.length === 0, declared);
const tracked = spawnSync("git", ["ls-files", "--", ":(glob)**/.env", ":(glob)**/.env.*"], { cwd: STUDIO, encoding: "utf8" }).stdout.split("\n").filter(Boolean)
  .filter((f) => !/\.(example|sample)$/.test(f));
const leakingEnv = tracked.filter((f) => { const t = readFileSync(join(STUDIO, f), "utf8"); return SECRET_SETTING_NAMES.some((n) => new RegExp(`^\\s*${n}\\s*=\\s*\\S`, "m").test(t)); });
ok("J-15 W3 (clause 2): no tracked .env file in the studio gives a secret setting a value", leakingEnv.length === 0, { tracked, leakingEnv });

// ------------------------------------------------------------------------------------------- W4: this isolated copy
const health = await fetch(`http://127.0.0.1:${PORT}/api/health/live`).then((r) => r.status, () => 0);
ok("J-15 W4: the isolated copy is up (/api/health/live 200)", health === 200, health);
const c = new pg.Client({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}` }); await c.connect();
try {
  const report = await sealedStoreReport(c);
  // The copy's key ring: the local sealer's version(s) as the copy runs them; production false (fake1, the test sealer, is allowed here).
  const ring = Array.from({ length: 9 }, (_, i) => i + 1);
  const verdict = sealedStoreVerdict(report, { production: false, ring });
  ok("J-15 W4 (clause 4): the sealed-store report on the copy's database counts every store and finds no value stored outside the sealed form",
    report.stores.length > 0 && verdict.length === 1 && verdict[0].startsWith("PASS"), { stores: report.stores.length, verdict });
} finally { await c.end(); }

// ------------------------------------------------------------------------------------------- W5: the staging record
const FIX = join(STUDIO, "tests", "fixtures", "r115", "secrets-live-check-staging-2026-12-06.txt");
const rec = readFileSync(FIX);
const SHA = "b586602cae1a84365f4f8322a48e83432cf56ab8556a3b5c80c24b84d2be83f6";
ok("J-15 W5: the staging record is the byte copy relayed on 6 Dec (sha256 matches)", createHash("sha256").update(rec).digest("hex") === SHA);
const t = rec.toString("utf8");
const steps = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8"].map((s) => ({ s, pass: new RegExp(`^- PASS ${s}:`, "m").test(t) }));
ok("J-15 W5 (clauses 1-4, staging): the live check on the deployed stack ended EXIT=0 with S1-S8 all PASS, on commit d5cccb8e74",
  /^EXIT=0$/m.test(t) && steps.every((x) => x.pass) && /Commit d5cccb8e74/.test(t), steps.filter((x) => !x.pass));
ok("J-15 W5 (clause 3, staging): S6's stopped task named the missing secrets (PLATFORM_SECRET_BOX_KEYS among them)", /PASS S6: .*exited 1, naming .*PLATFORM_SECRET_BOX_KEYS.* as missing/.test(t));
const shaped = t.match(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|[A-Za-z0-9+/]{40,}={0,2}/g) ?? [];
const allowed = shaped.filter((m) => !/^[0-9a-f]{40,}$/.test(m));   // hex digests and commit ids are not secrets
ok("J-15 W5: the record holds no secret-shaped value (only names, key ids, digests and ids)", allowed.length === 0, allowed);

process.exit(summary() ? 1 : 0);
