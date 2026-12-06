// PF-119 part 1: the checks for the outside services on main, one per adapter chooser (survey: product/screens/PF-119/
// plan.md). Each reads which adapter is bound; for a real one it asks the provider one free, read-only question (no paid
// call, no message sent: US$0). The questions are injectable (`Probes`), so a check runs against fakes in CI.
//   email          messages/send/channels.ts emailAdapter: SES when not local and PLATFORM_SES_REGION; SESv2 GetAccount
//   files          files/choose.ts filesAdapterOf (PLATFORM_FILES): S3 HeadBucket on the bound bucket
//   firm-sign-in   identity/service.ts (PLATFORM_IDENTITY): Cognito pool's public keys (JWKS, free)
//   staff-sign-in  system-identity/service.ts (PLATFORM_SYSTEM_IDENTITY): the same on our own pool
//   client-sign-in client-identity/service.ts: local stand-in only on main (Cognito: not set up)
//   ai             sources.ts aiLive (STUDIO_AI_LIVE): never a model call; the newest LIVE drafting job is the last outcome
//   jobs           jobs/platform-jobs.ts PlatformJobs.ready (pg-boss in our database)
//   payments       firms/runtime-ports.ts (PLATFORM_STRIPE_SECRET_KEY): Stripe balance retrieve (free, read-only)
//   e-signing      front-office/signing/handlers.ts signingPort (BoldSign is never bound on main: the fake)
//   virus-scan     features/platform-files.ts: the local EICAR-only scan on local files; no scanner adapter for S3 on main
import { businessNumbersCheck, type LastRun } from "../analytics/status-check.ts";
import { launcherReason } from "../../plain-run-text.ts";
import type { PlatformConfig } from "../config/settings.ts";
import type { CheckResult, IntegrationCheck } from "./checks.ts";

const CA_CENTRAL = "ca-central-1";
/** The provider-side reasons (launcherReason's codes) and their words; any other reason is the run's own content. */
const AI_OUTAGE: Record<string, string> = {
  usage_limit: "The last live AI run was blocked by the AI provider's account usage limit.",
  busy: "The last live AI run was refused: the AI provider was busy or rate-limited.",
  timeout: "The last live AI run timed out waiting for the AI provider.",
  live_off: "The last live AI run was refused: live AI is not approved on this server.",
};
/** The provider questions a real adapter's check asks (each free and read-only). */
export type Probes = {
  sesAccount(region: string): Promise<{ productionAccess: boolean; sendingEnabled: boolean }>;
  headBucket(bucket: string, region: string): Promise<void>;
  cognitoKeys(poolId: string): Promise<number>;
  stripeBalance(key: string): Promise<{ livemode: boolean }>;
};
export type CheckInputs = {
  config: Pick<PlatformConfig, "environment" | "ses" | "identity" | "systemIdentity" | "cognito" | "stripe">;
  env: Readonly<Record<string, string | undefined>>;
  /** The bound email adapter's provider ("local" or "ses"): the check reads it, it never sends. */
  emailProvider: string;
  aiLive: boolean;
  /** The newest LIVE drafting job (status, words, when), or null: never a model call. */
  lastAiCall(): Promise<{ status: string; message: string | null; finishedAt: Date | null } | null>;
  jobsReady(): Promise<{ ok: boolean; words: string; waiting?: number; failed?: number }>;
  /** Review I1: each bound adapter's own not-ready reason (null: ready), read from main's own rules by the feature, so a
   *  check never reads Working for an adapter that refuses every call. */
  notReady: { email: string | null; firmSignIn: string | null; staffSignIn: string | null; billing: string | null; cardRail: string | null; ai: string | null };
  /** The bound signing port's provider, read when the check runs (the signing feature binds it at its own start). */
  signingProvider(): string;
  probes: Probes;
  /** PF-118 part 2 (SA-9-13): the nightly Business numbers' last run, when the analytics feature is bound. */
  businessNumbers?: LastRun;
};

const standIn = (service: string, label: string, facts: Record<string, string>): IntegrationCheck => ({ service, label, run: async () => ({ state: "STAND_IN", facts }) });
const notSetUp = (service: string, label: string, facts: Record<string, string>, whenNotSetUp: string): IntegrationCheck => ({ service, label, whenNotSetUp, run: async () => ({ state: "NOT_SET_UP", facts }) });

export function integrationChecks(i: CheckInputs): IntegrationCheck[] {
  const local = i.config.environment === "local";
  const out: IntegrationCheck[] = [];
  // Email (SA-08 §3.4: the shared Amazon SES service).
  if (i.emailProvider === "ses" && i.config.ses.region) {
    const region = i.config.ses.region;
    out.push({ service: "email", label: "Email (shared, Amazon SES)", whenBroken: "Emails wait in the outbox and are retried. Tell the engineer: the last error says what Amazon SES answered.",
      run: async () => { if (i.notReady.email) throw new Error(i.notReady.email); const a = await i.probes.sesAccount(region); if (!a.sendingEnabled) throw new Error("Amazon SES says sending is paused for this account"); return { state: "WORKING", facts: { adapter: "Amazon SES", region, productionAccess: a.productionAccess ? "Yes" : "No" } }; } });
  } else if (local) out.push(standIn("email", "Email", { adapter: "Local mail (the demo inbox)" }));
  else out.push(notSetUp("email", "Email", { adapter: i.emailProvider === "ses" ? "Amazon SES" : "Local mail" }, "Tell the engineer: set PLATFORM_SES_REGION and a verified sender, or emails are not sent from this server."));
  // File storage (SA-08 §3.3: Canada, encrypted).
  const files = (i.env.PLATFORM_FILES ?? "").trim().toLowerCase();
  if (files === "s3") {
    const bucket = (i.env.PLATFORM_FILES_BUCKET ?? "").trim(), region = (i.env.PLATFORM_FILES_REGION ?? "").trim() || CA_CENTRAL;
    out.push(bucket
      ? { service: "files", label: "File storage (Amazon S3)", whenBroken: "Uploads and downloads fail until storage answers. Tell the engineer.", run: async () => { await i.probes.headBucket(bucket, region); return { state: "WORKING", facts: { adapter: "Amazon S3", region } }; } }
      : notSetUp("files", "File storage", { adapter: "Amazon S3" }, "Tell the engineer: PLATFORM_FILES_BUCKET is not set."));
  } else out.push(standIn("files", "File storage", { adapter: "Local disk" }));
  // Sign-in: the firm staff's pool, our own staff's pool, the client portal.
  const pool = (service: string, label: string, via: string, poolId: string | null, notReady: string | null) => {
    if (via === "local") return standIn(service, label, { adapter: "Local sign-in stand-in" });
    if (via !== "cognito" || !poolId || notReady) return notSetUp(service, label, { adapter: via === "cognito" ? "Amazon Cognito" : "None" }, `Tell the engineer: ${notReady ?? "sign-in is not set up on this server"}, so nobody can sign in here.`);
    return { service, label: `${label} (Amazon Cognito)`, whenBroken: "Sign-in may fail. Tell the engineer.", run: async () => { const n = await i.probes.cognitoKeys(poolId); if (n < 1) throw new Error("the pool published no signing keys"); return { state: "WORKING" as const, facts: { adapter: "Amazon Cognito", region: CA_CENTRAL } }; } } satisfies IntegrationCheck;
  };
  out.push(pool("firm-sign-in", "Firm staff sign-in", i.config.identity.via, i.config.cognito.userPoolId, i.notReady.firmSignIn));
  out.push(pool("staff-sign-in", "ExpatReady staff sign-in", i.config.systemIdentity.via, i.config.systemIdentity.userPoolId, i.notReady.staffSignIn));
  out.push(i.config.identity.via === "local" ? standIn("client-sign-in", "Client portal sign-in", { adapter: "Local sign-in stand-in" })
    : notSetUp("client-sign-in", "Client portal sign-in", { adapter: "None" }, "Tell the engineer: the client portal's sign-in is not set up on this server."));
  // The AI provider: never a model call (US$0); the newest live run's outcome.
  out.push(i.aiLive
    ? { service: "ai", label: "AI drafting (Anthropic)", whenBroken: "AI drafting stops; nothing else is affected. Tell the engineer.", run: async () => {
        if (i.notReady.ai) throw new Error(i.notReady.ai);
        const last = await i.lastAiCall();
        // Breaker m4: only the provider's side turns this red (main's own reason codes, plain-run-text.ts); a run that
        // stopped on its content (a missing checklist, a bad file) is not an outage. Never the run's words (they can quote
        // a person's values): the reason in fixed words.
        // Review r2 I1: main's content messages quote costs ("US$0.12"), so the spend-cap code is not read; a BLOCKED run is
        // the provider's usage limit, a FAILED one counts only for the provider-side codes.
        const why = !last ? null : last.status === "BLOCKED" ? "usage_limit" : last.status === "FAILED" ? launcherReason(last.message) : null;
        if (why && AI_OUTAGE[why]) throw new Error(AI_OUTAGE[why]);
        return { state: "WORKING", facts: { adapter: "Anthropic (live runs on)", lastRun: last?.finishedAt ? last.finishedAt.toISOString() : "none yet" } };
      } }
    : standIn("ai", "AI drafting", { adapter: "Stub runs (live AI is off on this copy)" }));
  // Background jobs (SA-08 §3.2: a stuck queue is visible).
  out.push({ service: "jobs", label: "Background jobs", whenBroken: "Reminders and other background jobs wait. Restart the API, then tell the engineer.", run: async () => {
    const r = await i.jobsReady(); if (!r.ok) throw new Error(r.words);
    // SA-08 §3.2 "Waiting · Failed": jobs ready to run now, and failed jobs set aside (the dead-letter list).
    return { state: "WORKING", facts: { adapter: "pg-boss (in our database)", ...(r.waiting === undefined ? {} : { waiting: String(r.waiting) }), ...(r.failed === undefined ? {} : { failed: String(r.failed) }) } };
  } });
  // Card payments (Stripe): billing, plan change and the client card rail share the one key.
  const key = i.config.stripe.secretKey;
  out.push(key
    ? { service: "payments", label: "Payments (Stripe)", whenBroken: "Sign-ups, plan changes and card payments fail until Stripe answers. Tell the engineer.", run: async () => {
        const not = i.notReady.billing ?? i.notReady.cardRail; if (not) throw new Error(not);
        const b = await i.probes.stripeBalance(key.reveal()); return { state: "WORKING", facts: { adapter: "Stripe", mode: b.livemode ? "LIVE" : "TEST" } };
      } }
    : local ? standIn("payments", "Payments", { adapter: "Billing stand-in (no card is charged)" })
    : notSetUp("payments", "Payments", { adapter: "None" }, "Tell the engineer: PLATFORM_STRIPE_SECRET_KEY is not set, so sign-ups and payments fail."));
  // E-signing: BoldSign's adapter exists but is never bound on main.
  out.push({ service: "e-signing", label: "E-signature", whenNotSetUp: "Tell the engineer: no e-signature provider is bound on this server, so documents are not sent for signature.",
    run: async (): Promise<CheckResult> => i.signingProvider() === "BOLDSIGN" ? { state: "WORKING", facts: { adapter: "BoldSign", region: "Canada" } }
      : { state: local ? "STAND_IN" : "NOT_SET_UP", facts: { adapter: "Fake signing (nothing is sent to sign)" } } });
  // Virus scanning (SA-08 §3.3).
  out.push(files === "s3"
    ? notSetUp("virus-scan", "Virus scanning", { adapter: "None" }, "Tell the engineer: no virus scanner is set up for Amazon S3 on this server, so uploaded files wait unscanned.")
    : standIn("virus-scan", "Virus scanning", { adapter: "Local test scan (EICAR test file only)" }));
  // PF-118 part 2 (SA-9-13, SA9-X2): the nightly Business numbers' line.
  if (i.businessNumbers) out.push(businessNumbersCheck(i.businessNumbers, () => new Date()));
  return out;
}

/** The real provider questions (only on a server whose configuration names a real adapter). Each free and read-only. */
/** Review I4 (as PF-23's SES adapter keeps only the error's name and status): a provider's error reduced to its name and
 *  HTTP status, never its message (account ids, addresses and request details stay out of the table). */
export function plainError(e: unknown, o2: { deployRole?: boolean } = {}): Error {
  const o = (e ?? {}) as { name?: unknown; $metadata?: { httpStatusCode?: unknown }; statusCode?: unknown };
  const name = typeof o.name === "string" && /^[A-Za-z][A-Za-z0-9_.]{0,60}$/.test(o.name) ? o.name : "Error";
  const status = Number(o.$metadata?.httpStatusCode ?? o.statusCode);
  const plain = Number.isInteger(status) && status > 0 ? `${name} (HTTP ${status})` : name;
  // Tech lead's answer (2) on #4959: an AWS refusal of ses:GetAccount or s3:ListBucket (HeadBucket) says what is missing.
  return new Error(o2.deployRole && (status === 403 || /AccessDenied/i.test(name)) ? `Permission missing on the deploy role: ${plain}` : plain);
}
/** Each probe gives up a little before the check's limit, so a hung provider does not keep its connection (review n1). */
const PROBE_MS = 4_000;
const plainly = async <T>(f: () => Promise<T>, deployRole = false): Promise<T> => { try { return await f(); } catch (e) { throw plainError(e, { deployRole }); } };

export const realProbes = (): Probes => ({
  sesAccount: (region) => plainly(async () => {
    const { SESv2Client, GetAccountCommand } = await import("@aws-sdk/client-sesv2");
    const c = new SESv2Client({ region });
    try {
      const a = await c.send(new GetAccountCommand({}), { abortSignal: AbortSignal.timeout(PROBE_MS) });
      return { productionAccess: a.ProductionAccessEnabled === true, sendingEnabled: a.SendingEnabled !== false };
    } finally { c.destroy(); }
  }, true),
  headBucket: (bucket, region) => plainly(async () => {
    const { S3Client, HeadBucketCommand } = await import("@aws-sdk/client-s3");
    const c = new S3Client({ region });
    try { await c.send(new HeadBucketCommand({ Bucket: bucket }), { abortSignal: AbortSignal.timeout(PROBE_MS) }); } finally { c.destroy(); }
  }, true),
  async cognitoKeys(poolId) {
    const r = await plainly(() => fetch(`https://cognito-idp.${CA_CENTRAL}.amazonaws.com/${encodeURIComponent(poolId)}/.well-known/jwks.json`, { signal: AbortSignal.timeout(PROBE_MS) }));
    if (!r.ok) throw new Error(`the pool's public keys answered ${r.status}`);
    const body = (await r.json()) as { keys?: unknown[] };
    return Array.isArray(body.keys) ? body.keys.length : 0;
  },
  stripeBalance: (key) => plainly(async () => {
    const { default: Stripe } = await import("stripe");
    const b = await new Stripe(key, { maxNetworkRetries: 0, timeout: PROBE_MS }).balance.retrieve();
    return { livemode: b.livemode };
  }),
});
