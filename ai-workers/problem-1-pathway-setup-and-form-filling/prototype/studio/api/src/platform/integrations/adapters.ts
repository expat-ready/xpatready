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
import type { PlatformConfig } from "../config/settings.ts";
import type { CheckResult, IntegrationCheck } from "./checks.ts";

const CA_CENTRAL = "ca-central-1";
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
  jobsReady(): Promise<{ ok: boolean; words: string }>;
  /** The bound signing port's provider, read when the check runs (the signing feature binds it at its own start). */
  signingProvider(): string;
  probes: Probes;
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
      run: async () => { const a = await i.probes.sesAccount(region); if (!a.sendingEnabled) throw new Error("Amazon SES says sending is paused for this account"); return { state: "WORKING", facts: { adapter: "Amazon SES", region, productionAccess: a.productionAccess ? "Yes" : "No" } }; } });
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
  const pool = (service: string, label: string, via: string, poolId: string | null) => {
    if (via === "local") return standIn(service, label, { adapter: "Local sign-in stand-in" });
    if (via !== "cognito" || !poolId) return notSetUp(service, label, { adapter: via === "cognito" ? "Amazon Cognito" : "None" }, "Tell the engineer: sign-in is not set up on this server, so nobody can sign in here.");
    return { service, label: `${label} (Amazon Cognito)`, whenBroken: "Sign-in may fail. Tell the engineer.", run: async () => { const n = await i.probes.cognitoKeys(poolId); if (n < 1) throw new Error("the pool published no signing keys"); return { state: "WORKING" as const, facts: { adapter: "Amazon Cognito", region: CA_CENTRAL } }; } } satisfies IntegrationCheck;
  };
  out.push(pool("firm-sign-in", "Firm staff sign-in", i.config.identity.via, i.config.cognito.userPoolId));
  out.push(pool("staff-sign-in", "ExpatReady staff sign-in", i.config.systemIdentity.via, i.config.systemIdentity.userPoolId));
  out.push(i.config.identity.via === "local" ? standIn("client-sign-in", "Client portal sign-in", { adapter: "Local sign-in stand-in" })
    : notSetUp("client-sign-in", "Client portal sign-in", { adapter: "None" }, "Tell the engineer: the client portal's sign-in is not set up on this server."));
  // The AI provider: never a model call (US$0); the newest live run's outcome.
  out.push(i.aiLive
    ? { service: "ai", label: "AI drafting (Anthropic)", whenBroken: "AI drafting stops; nothing else is affected. Tell the engineer.", run: async () => {
        const last = await i.lastAiCall();
        if (last?.status === "FAILED") throw new Error(last.message ?? "the last live AI run failed");
        return { state: "WORKING", facts: { adapter: "Anthropic (live runs on)", lastRun: last?.finishedAt ? last.finishedAt.toISOString() : "none yet" } };
      } }
    : standIn("ai", "AI drafting", { adapter: "Stub runs (live AI is off on this copy)" }));
  // Background jobs (SA-08 §3.2: a stuck queue is visible).
  out.push({ service: "jobs", label: "Background jobs", whenBroken: "Reminders and other background jobs wait. Restart the API, then tell the engineer.", run: async () => {
    const r = await i.jobsReady(); if (!r.ok) throw new Error(r.words); return { state: "WORKING", facts: { adapter: "pg-boss (in our database)" } };
  } });
  // Card payments (Stripe): billing, plan change and the client card rail share the one key.
  const key = i.config.stripe.secretKey;
  out.push(key
    ? { service: "payments", label: "Payments (Stripe)", whenBroken: "Sign-ups, plan changes and card payments fail until Stripe answers. Tell the engineer.", run: async () => {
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
  return out;
}

/** The real provider questions (only on a server whose configuration names a real adapter). Each free and read-only. */
export const realProbes = (): Probes => ({
  async sesAccount(region) {
    const { SESv2Client, GetAccountCommand } = await import("@aws-sdk/client-sesv2");
    const a = await new SESv2Client({ region }).send(new GetAccountCommand({}));
    return { productionAccess: a.ProductionAccessEnabled === true, sendingEnabled: a.SendingEnabled !== false };
  },
  async headBucket(bucket, region) {
    const { S3Client, HeadBucketCommand } = await import("@aws-sdk/client-s3");
    await new S3Client({ region }).send(new HeadBucketCommand({ Bucket: bucket }));
  },
  async cognitoKeys(poolId) {
    const r = await fetch(`https://cognito-idp.${CA_CENTRAL}.amazonaws.com/${encodeURIComponent(poolId)}/.well-known/jwks.json`);
    if (!r.ok) throw new Error(`the pool's public keys answered ${r.status}`);
    const body = (await r.json()) as { keys?: unknown[] };
    return Array.isArray(body.keys) ? body.keys.length : 0;
  },
  async stripeBalance(key) {
    const { default: Stripe } = await import("stripe");
    const b = await new Stripe(key, { maxNetworkRetries: 0, timeout: 4_000 }).balance.retrieve();
    return { livemode: b.livemode };
  },
});
