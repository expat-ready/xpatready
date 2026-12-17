// PF-24 (SA-8-1, SA-8-3, SA8-D1; SA-08 §3.1): the one typed configuration loader for every secret and service setting the
// platform reads. Read from the environment once (the deploy injects them from AWS Secrets Manager into the task's
// environment, PF-8; on the Mac and in lane copies they are simply unset). Rules:
//  * PLATFORM_ENVIRONMENT is required, with no default (PF-24w, rev 16.5 "fail closed"): unset or blank stops the start-up,
//    naming it and the three values; every launcher sets it (start.sh and isolated.sh `local`, the deploy its own).
//  * PLATFORM_ENVIRONMENT=test or production: every setting below is required (except the few marked optional, the
//    sign-in and Sample settings PF-4 reads); one missing stops the start-up, naming it.
//  * local: each may be unset (that service is then off on this server), but one that is set must be valid.
//  * PLATFORM_IDENTITY=local (PF-4's stand-in) is refused unless PLATFORM_ENVIRONMENT=local.
//  * a refusal names the setting and the rule it broke, never its value; a secret is held as a `Secret` (secret.ts), so
//    it prints, logs and serialises as "[secret NAME]".
//  * a Stripe live key is refused outside production (no live money from the Mac, a lane or the test environment).
// A later row adds its own setting as one entry in SETTINGS (and its field in PlatformConfig). PF-23's redaction reads
// SECRET_SETTING_NAMES. Rotation: deploy/RUNBOOK-secrets.md. Test: tests/check_pf24_secrets.ts.
import { z } from "zod";
import { Secret } from "./secret.ts";

export const ENVIRONMENTS = ["local", "test", "production"] as const;
export type PlatformEnvironment = (typeof ENVIRONMENTS)[number];
/** PF-8cf part 2: none (the load balancer is the one trusted hop) or cloudfront (CloudFront, then the load balancer). */
export type PlatformEdge = "none" | "cloudfront";

/** The demo database on the Mac and in lane copies (as api/src/core.ts DATABASE_URL); never used in test or production. */
export const LOCAL_DATABASE_URL = "postgresql://xr_studio@127.0.0.1:54329/xr_studio_demo";

/** PF-8b F2b: the firm-address domain when PLATFORM_ADDRESS_SUFFIX is unset (P-607 (2)). */
export const DEFAULT_ADDRESS_SUFFIX = "expatready.com";
/** Two or more DNS labels, lower case, each 1-63 characters with no hyphen at either end, a letters-only last label, 253
 *  characters at most. No port, no trailing dot, no wildcard. */
export const ADDRESS_SUFFIX_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** SES-SENDER: a bare email address, 254 characters at most (no display name: the firm's name is added per email). */
export const SES_SENDER_PATTERN = /^(?=.{6,254}$)[A-Za-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const KEY_ENTRY = /^[1-9][0-9]{0,5}:[A-Za-z0-9+/]{43}=$/;

type Setting = { name: string; secret: boolean; rule: z.ZodType<string>; expects: string; service: string; optional: boolean };
const s = (service: string, name: string, secret: boolean, rule: z.ZodType<string>, expects: string): Setting => ({ service, name, secret, rule, expects, optional: false });
/** A setting never required, in any environment (unset has a meaning of its own, written in `expects`'s setting). */
const opt = (service: string, name: string, secret: boolean, rule: z.ZodType<string>, expects: string): Setting => ({ ...s(service, name, secret, rule, expects), optional: true });

/** PLATFORM_GST_HST_NUMBER's plain shape (not the CRA's format rule, which is not yet cited): digits, capital letters and
 *  single spaces, 9 to 20 characters, at least one digit, and never the invoice's Sample number (break m1: the Sample set
 *  as the setting would print unlabelled, as if real). */
export const GST_HST_NUMBER_SHAPE = /^(?=.{9,20}$)(?=.*[0-9])(?!0{9} ?RT ?0{4}$)[0-9A-Z]+(?: [0-9A-Z]+)*$/;

/** Every setting, in the order a refusal lists them. */
export const SETTINGS: readonly Setting[] = Object.freeze([
  s("database", "DATABASE_URL", true, z.string().regex(/^postgres(ql)?:\/\/\S+$/), "a postgresql:// address"),
  s("cognito", "PLATFORM_COGNITO_USER_POOL_ID", false, z.string().regex(/^[a-z]{2}-[a-z]+-[0-9]_[A-Za-z0-9]{1,55}$/), "a user pool id such as ca-central-1_AbC123"),
  s("cognito", "PLATFORM_COGNITO_CLIENT_ID", false, z.string().regex(/^[A-Za-z0-9]{1,128}$/), "an app client id (letters and digits)"),
  // PF-4bp part 2 (concept screens/PF-4bp r2.1 §5): the staff pool's second app client, `Passkey`, which only takes USER_AUTH
  // (passkey sign-in) and refresh, and has a client secret so only this server can use it (SECRET_HASH). Optional: unset,
  // or the secret still the stack's placeholder (PASSKEY_PLACEHOLDER), passkey sign-in is off and only its door says so (503).
  opt("cognito", "PLATFORM_COGNITO_PASSKEY_CLIENT_ID", false, z.string().regex(/^[A-Za-z0-9]{1,128}$/), "the staff pool's Passkey app client id (letters and digits; unset: passkey sign-in is off on this server)"),
  opt("cognito", "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", true, z.string().regex(/^[A-Za-z0-9+/=_-]{16,512}$/), "the Passkey app client's secret as Cognito shows it (16 or more letters, digits, + / = _ -; unset: passkey sign-in is off on this server)"),
  // SOCIAL-SIGN-IN (product/screens/social-sign-in/concept.md): the staff pool's Social client (Cognito's built-in Google and
  // Microsoft federation), its domain, the providers the stack built and the key the kept code step is derived from. All
  // optional: unset, or the secret still the stack's placeholder, social sign-in is off and only its door says so.
  opt("cognito", "PLATFORM_COGNITO_SOCIAL_CLIENT_ID", false, z.string().regex(/^[A-Za-z0-9]{1,128}$/), "the staff pool's Social app client id (letters and digits; unset: social sign-in is off on this server)"),
  opt("cognito", "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET", true, z.string().regex(/^[A-Za-z0-9+/=_-]{16,512}$/), "the Social app client's secret as Cognito shows it (16 or more letters, digits, + / = _ -; unset: social sign-in is off on this server)"),
  opt("cognito", "PLATFORM_COGNITO_DOMAIN", false, z.string().regex(/^https:\/\/[a-z0-9-]{1,63}\.auth\.ca-central-1\.amazoncognito\.com$/), "the staff pool's sign-in domain, https://<prefix>.auth.ca-central-1.amazoncognito.com (unset: social sign-in is off on this server)"),
  opt("cognito", "PLATFORM_SOCIAL_PROVIDERS", false, z.enum(["google", "google,microsoft"]), "google, or google,microsoft: the providers the stack built (unset: social sign-in is off on this server)"),
  opt("cognito", "PLATFORM_SOCIAL_CODE_KEY", true, z.string().regex(/^[A-Za-z0-9]{32,128}$/), "32 or more random letters and digits: the key each person's code after social sign-in is derived from (unset: social sign-in is off on this server)"),
  s("stripe", "PLATFORM_STRIPE_SECRET_KEY", true, z.string().regex(/^(sk|rk)_(test|live)_[A-Za-z0-9]{8,255}$/), "a Stripe secret or restricted key (sk_… or rk_…)"),
  s("stripe", "PLATFORM_STRIPE_WEBHOOK_SECRET", true, z.string().regex(/^whsec_[A-Za-z0-9+/=]{8,255}$/), "a Stripe webhook signing secret (whsec_…)"),
  opt("stripe", "PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET", true, z.string().regex(/^whsec_[A-Za-z0-9+/=]{8,255}$/), "the signing secret of Stripe's connected-accounts webhook endpoint (whsec_…; FO-7c; unset: card payments are not set up on this server)"),
  // IR-8 (BR-5): the region this server runs in, as the hosting sets it (ECS gives every task AWS_REGION); shown on the
  // Trust page only. Unset: "Local copy: not hosted".
  opt("hosting", "AWS_REGION", false, z.string().regex(/^[a-z]{2}-[a-z]+-[0-9]$/), "an AWS region such as ca-central-1 (unset: this copy is not hosted; the Trust page says so)"),
  s("ses", "PLATFORM_SES_REGION", false, z.string().regex(/^[a-z]{2}-[a-z]+-[0-9]$/), "an AWS region such as ca-central-1 (SES signs with the task's role: no key)"),
  // SES-SENDER (R1.1): the address SES sends every email from, an identity verified in SES in PLATFORM_SES_REGION (the
  // firm's name stays the display name, ses.ts). Required in test and production: without it the SES adapter refuses every
  // send and the outbox fails one email at a time, so the start-up stops instead (Lead 46). Not a secret. Shape only (one
  // @, no spaces or angle brackets); whether SES verified it is SES's answer (deploy/cdk lib/service.ts sets it).
  s("ses", "PLATFORM_SES_SENDER", false, z.string().regex(SES_SENDER_PATTERN), "an email address verified in Amazon SES in PLATFORM_SES_REGION, such as no-reply@example.com (one @, no spaces or angle brackets; not a secret)"),
  s("boldsign", "PLATFORM_BOLDSIGN_API_KEY", true, z.string().regex(/^[A-Za-z0-9+/=_-]{16,512}$/), "a BoldSign API key (16 or more characters)"),
  // FO-6v part 2 (R1.54): the secret BoldSign signs its webhook calls with (WebhookUtility's HMAC key). Optional so a server
  // whose deploy does not supply it yet still starts: with the API key but without it, BoldSign is not bound and e-signature
  // stays on the stand-in (front-office/signing/choose.ts says so at start). Its shape is not known from the vendor's docs
  // (not reachable from a cloud lane): printable characters with no space, 16 to 512 (Sample rule).
  opt("boldsign", "PLATFORM_BOLDSIGN_WEBHOOK_SECRET", true, z.string().regex(/^[\x21-\x7e]{16,512}$/), "the BoldSign webhook's signing secret: 16 to 512 printable characters, no spaces (unset: BoldSign is not bound on this server; signing stays on the stand-in)"),
  // FO-11 part (d) (L-11i): the platform's one Meta app secret, which Meta signs every WhatsApp webhook call with
  // (X-Hub-Signature-256), and the verify token Meta's subscription check sends back. Optional: unset, the WhatsApp webhook
  // door answers 503 and the handshake 403 (front-office/whatsapp/webhook.ts). Shapes only: the app secret as Meta's app
  // dashboard shows it (32 hex characters, Sample rule: not read from Meta's docs in a cloud lane); the verify token is ours.
  opt("whatsapp", "PLATFORM_WHATSAPP_APP_SECRET", true, z.string().regex(/^[0-9a-f]{32}$/), "the Meta app's secret as its dashboard shows it, 32 lower-case hex characters (unset: the WhatsApp webhook answers 503)"),
  opt("whatsapp", "PLATFORM_WHATSAPP_VERIFY_TOKEN", true, z.string().regex(/^[A-Za-z0-9_-]{16,128}$/), "the verify token typed in Meta's webhook settings: 16 to 128 letters, digits, _ or - (unset: Meta's subscription check is refused)"),
  s("zoom", "PLATFORM_ZOOM_CLIENT_ID", false, z.string().regex(/^[A-Za-z0-9_-]{8,128}$/), "the Zoom app's client id"),
  s("zoom", "PLATFORM_ZOOM_CLIENT_SECRET", true, z.string().regex(/^[A-Za-z0-9_-]{16,256}$/), "the Zoom app's client secret (16 or more characters)"),
  s("zoom", "PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN", true, z.string().regex(/^[A-Za-z0-9_-]{16,256}$/), "the Zoom app's webhook secret token (16 or more characters)"),
  // R1.43 part 0 (FO-3s2's OAuth client, P-821): the Google OAuth web client (Calendar now; Gmail with PF-19mc). Both or
  // neither: unset, connecting a Google calendar is off on this server. The id is public (Google shows it on every consent
  // page); the secret comes from Secrets Manager (deploy/RUNBOOK-secrets.md). Shapes only, never Google's own rules.
  opt("google", "PLATFORM_GOOGLE_CLIENT_ID", false, z.string().regex(/^[0-9]{6,20}-[a-z0-9]{8,64}\.apps\.googleusercontent\.com$/), "a Google OAuth client id such as 123456789012-abc….apps.googleusercontent.com (unset, with the secret unset: Google calendar connections are off)"),
  opt("google", "PLATFORM_GOOGLE_CLIENT_SECRET", true, z.string().regex(/^[A-Za-z0-9_-]{20,128}$/), "the Google OAuth client's secret, as Google's copy button gives it (20 or more letters, digits, - or _)"),
  // FO-11 (b) (P-574 (4); gate note design/tech-gate-whatsapp-2026-12-07.md): our Meta app, for WhatsApp's Embedded
  // Signup. Both or neither: unset, connecting a firm's WhatsApp is off on this server. The id is public (Meta shows it
  // in the sign-up page's address); the secret is our app's, never a firm's. Shapes only, never Meta's own rules.
  opt("meta", "PLATFORM_META_APP_ID", false, z.string().regex(/^[0-9]{5,32}$/), "our Meta app's id, digits only (unset, with the secret unset: WhatsApp connections are off)"),
  opt("meta", "PLATFORM_META_APP_SECRET", true, z.string().regex(/^[0-9a-f]{32}$/), "our Meta app's secret, 32 hexadecimal characters as Meta's app settings show it"),
  s("secret-box", "PLATFORM_SECRET_BOX_KEYS", true, z.string().refine((v) => v.split(",").every((e) => KEY_ENTRY.test(e.trim()))), "version:key pairs, comma-separated, each key 32 random bytes in base64 (e.g. 2:…=,1:…=)"),
  s("secret-box", "PLATFORM_SECRET_BOX_KEY_VERSION", false, z.string().regex(/^[1-9][0-9]{0,5}$/), "the key version new values are sealed with, one of the versions in PLATFORM_SECRET_BOX_KEYS"),
  // PF-4's sign-in settings (identity/port.ts identityConfig reads them from here, PF-24w): unset identity = no staff sign-in.
  opt("identity", "PLATFORM_IDENTITY", false, z.enum(["local", "cognito"]), "local or cognito (unset: no staff sign-in on this server)"),
  opt("identity", "PLATFORM_POOL_MFA_REQUIRED", false, z.enum(["true", "false"]), "true or false (unset: true)"),
  opt("identity", "PLATFORM_LOCAL_SECRET", true, z.string().min(32), "at least 32 characters (unset: a random key per start)"),
  // PF-4s (SA-7-1, SA-7-2): our own staff's sign-in, a second pool apart from every firm's staff (system-identity/). Unset
  // identity = no sign-in for our staff on this server (every /api/system route answers 401).
  opt("system-identity", "PLATFORM_SYSTEM_IDENTITY", false, z.enum(["local", "cognito"]), "local or cognito (unset: no sign-in for our own staff on this server)"),
  opt("system-identity", "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", false, z.string().regex(/^[a-z]{2}-[a-z]+-[0-9]_[A-Za-z0-9]{1,55}$/), "our own staff's user pool id such as ca-central-1_AbC123 (never the firm staff's pool)"),
  opt("system-identity", "PLATFORM_SYSTEM_COGNITO_CLIENT_ID", false, z.string().regex(/^[A-Za-z0-9]{1,128}$/), "our own staff pool's app client id (letters and digits)"),
  opt("system-identity", "PLATFORM_SYSTEM_LOCAL_SECRET", true, z.string().min(32), "at least 32 characters, never PLATFORM_LOCAL_SECRET's value (unset: a random key per start)"),
  // PF-4 (P-571 (2)): the Sample seed at start-up (identity/sample-seed.ts).
  opt("sample-seed", "PLATFORM_SAMPLE_SEED", false, z.enum(["on", "off"]), "on or off (unset: off)"),
  opt("files", "PLATFORM_FILES_LINK_KEY", true, z.string().min(32).refine((v) => new Set(v).size >= 10), "at least 32 characters with 10 or more different ones, e.g. openssl rand -base64 32 (unset: no S3 download links; PLATFORM_FILES=s3 then refuses to start, PF-F1b)"),
  // PF-8b F2b: the domain firm addresses live under (`<firm>.<this>`); the deploy sets the stack's domain. `localhost` is
  // always kept as well (web-address/rules.ts).
  opt("web-address", "PLATFORM_ADDRESS_SUFFIX", false, z.string().regex(ADDRESS_SUFFIX_PATTERN), `a lower-case domain of two or more labels such as staging.example.com (unset: ${DEFAULT_ADDRESS_SUFFIX})`),
  // PF-8cf part 2 (R1.1): what stands in front of the load balancer. cloudfront: the sign-in doors read the client address
  // from the second-to-last X-Forwarded-For hop (CloudFront appends the viewer, the load balancer appends the edge); the
  // deploy sets it only in edge mode, where part 1 locks the load balancer to CloudFront. Unset: none.
  opt("edge", "PLATFORM_EDGE", false, z.enum(["none", "cloudfront"]), "none or cloudfront (unset: none, the load balancer is the one trusted hop)"),
  // R1.21 follow-up (Lead 4, 22 Nov): our own GST/HST registration number, printed on our invoices to firms. Unset: the
  // invoice shows a Sample number, labelled so. Only a plain shape is checked here (digits, capital letters, spaces): the
  // CRA's own description of the number's format is not yet read and cited (canada.ca is not reachable from a cloud lane;
  // the Mac reads it, P-601 (5)), so no stricter rule is guessed (AGENTS rule 4).
  opt("billing", "PLATFORM_GST_HST_NUMBER", false, z.string().regex(GST_HST_NUMBER_SHAPE), "the platform's own GST/HST registration number: 9 to 20 characters of capital letters, digits (at least one) and single spaces, never the invoice's Sample number (the CRA's own format is not checked yet; unset: the invoice shows a Sample number)"),
]);

/** The names whose values are secret: PF-23's log redaction drops them by name (and their values, wherever they appear). */
export const SECRET_SETTING_NAMES: readonly string[] = Object.freeze(SETTINGS.filter((x) => x.secret).map((x) => x.name));

export type SecretBoxKeys = { current: number; keys: ReadonlyMap<number, Secret> };
export type PlatformConfig = Readonly<{
  environment: PlatformEnvironment;
  databaseUrl: Secret;
  /** PF-4bp part 2: passkeyClientId and passkeyClientSecret, the Passkey client (null: passkey sign-in is off). */
  cognito: Readonly<{ userPoolId: string | null; clientId: string | null; passkeyClientId?: string | null; passkeyClientSecret?: Secret | null }>;
  /** SOCIAL-SIGN-IN: every part set, or social sign-in is off (its door says so). */
  social?: Readonly<{ clientId: string | null; clientSecret: Secret | null; domain: string | null; providers: readonly ("google" | "microsoft")[]; codeKey: Secret | null }>;
  stripe: Readonly<{ secretKey: Secret | null; webhookSecret: Secret | null; connectWebhookSecret?: Secret | null }>;
  /** SES-SENDER: sender, the SES-verified From address (null only on a local server, where SES is never chosen). */
  ses: Readonly<{ region: string | null; sender: string | null }>;
  /** IR-8 (BR-5): the region this server runs in (AWS_REGION; null: not hosted). */
  hosting?: Readonly<{ region: string | null }>;
  boldsign: Readonly<{ apiKey: Secret | null; webhookSecret: Secret | null }>;
  zoom: Readonly<{ clientId: string | null; clientSecret: Secret | null; webhookSecretToken: Secret | null }>;
  /** FO-11 (d): the Meta app secret and the webhook verify token; null when WhatsApp events are off on this server. */
  whatsapp?: Readonly<{ appSecret: Secret | null; verifyToken: Secret | null }>;
  /** R1.43 part 0: the Google OAuth web client; both null when Google connections are off on this server. */
  google: Readonly<{ clientId: string | null; clientSecret: Secret | null }>;
  /** FO-11 (b): our Meta app for WhatsApp's Embedded Signup; both null when WhatsApp connections are off on this server. */
  meta: Readonly<{ appId: string | null; appSecret: Secret | null }>;
  /** null when this server holds no secret-box key (local only): sealing or opening then says so. */
  secretBox: SecretBoxKeys | null;
  /** PF-4's sign-in: which adapter, the pool's two-step rule, the local stand-in's signing key (local only). */
  identity: Readonly<{ via: "local" | "cognito" | "none"; poolMfaRequired: boolean; localSecret: Secret | null }>;
  /** PF-4s: our own staff's sign-in: which adapter, its own pool and client, the local stand-in's own signing key. */
  systemIdentity: Readonly<{ via: "local" | "cognito" | "none"; userPoolId: string | null; clientId: string | null; localSecret: Secret | null }>;
  /** PF-4 (P-571 (2)): PLATFORM_SAMPLE_SEED=on (production never seeds; sample-seed.ts says so). */
  sampleSeed: boolean;
  /** PF-8b F2b: the domain firm addresses live under (PLATFORM_ADDRESS_SUFFIX, unset: expatready.com). */
  addressSuffix: string;
  /** QA-1060: whether PLATFORM_ADDRESS_SUFFIX was set (a domain stack sets it to its domain, the passkey relying party);
   *  optional so a hand-made config in a test needs no change (absent: not set). */
  addressSuffixGiven?: boolean;
  /** R1.21 follow-up: our own GST/HST registration number (PLATFORM_GST_HST_NUMBER); null: the invoice shows a Sample. */
  billing: Readonly<{ gstHstNumber: string | null }>;
  /** PF-8cf part 2: what stands in front of the load balancer (PLATFORM_EDGE, unset: none). */
  edge: PlatformEdge;
  /** PF-F1b: the key the S3 download links are signed with (PLATFORM_FILES_LINK_KEY; null: none). */ files: Readonly<{ linkKey: Secret | null }>;
}>;

/** PF-4bp part 2: the JSON a stack-made secret holds until its value is supplied at deploy (deploy/cdk lib/service.ts
 *  `secret()`: {"placeholder":"supplied at deploy","random":…}). Read as unset only for the Passkey client's secret, so a
 *  deploy before that step still starts (every other secret's rule refuses it, as before). */
export function isPlaceholder(v: string): boolean {
  if (!v.startsWith("{")) return false;
  try { return (JSON.parse(v) as { placeholder?: unknown })?.placeholder === "supplied at deploy"; } catch { return false; }
}

/** The configuration cannot start the app. Holds setting names only, never a value. */
export class ConfigRefused extends Error {
  constructor(readonly environment: string, readonly missing: string[], readonly invalid: { name: string; expects: string }[]) {
    super([
      `The app cannot start (PLATFORM_ENVIRONMENT=${environment}).`,
      missing.length ? `Missing required setting${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.` : "",
      missing.includes("PLATFORM_ENVIRONMENT") ? "Set PLATFORM_ENVIRONMENT to local, test or production (there is no default)." : "",
      ...invalid.map((i) => `${i.name} is set but not valid: expected ${i.expects}.`),
      "Values are never shown. How to supply them: deploy/RUNBOOK-secrets.md.",
    ].filter(Boolean).join(" "));
    this.name = "ConfigRefused";
  }
}

/** A read-only view of a private Map: no set, delete or clear, and not a Map, so Map.prototype.set.call on it throws
 *  too (break m6). The key ring is fixed once loaded. */
function frozenMap<K, V>(src: Map<K, V>): ReadonlyMap<K, V> {
  const m = new Map(src);
  const view: ReadonlyMap<K, V> = {
    get: (k) => m.get(k), has: (k) => m.has(k), get size() { return m.size; },
    forEach: (cb, self) => m.forEach((v, k) => cb.call(self, v, k, view)),
    entries: () => m.entries(), keys: () => m.keys(), values: () => m.values(), [Symbol.iterator]: () => m[Symbol.iterator](),
  };
  return Object.freeze(view);
}

/** Reads and checks every setting from `env`; throws ConfigRefused naming each missing or invalid one. */
export function loadPlatformConfig(env: NodeJS.ProcessEnv): PlatformConfig {
  const rawEnv = (env.PLATFORM_ENVIRONMENT ?? "").trim();
  // Required, no default (PF-24w): a deploy, a lane or a test that forgot it never starts as local, the most permissive
  // setting (rev 16.5; PF-24's break m7 refused it on AWS only).
  if (!rawEnv) throw new ConfigRefused("unset", ["PLATFORM_ENVIRONMENT"], []);
  // The refusal never repeats what was set (it may be a pasted key, break m1).
  if (!(ENVIRONMENTS as readonly string[]).includes(rawEnv)) throw new ConfigRefused("not recognised", [], [{ name: "PLATFORM_ENVIRONMENT", expects: "local, test or production" }]);
  const environment = rawEnv as PlatformEnvironment;
  const required = environment !== "local";
  const missing: string[] = [], invalid: { name: string; expects: string }[] = [];
  const got = new Map<string, string>();
  for (const x of SETTINGS) {
    const v = env[x.name]?.trim();
    if (!v || ((x.name === "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET" || x.name === "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET") && isPlaceholder(v))) { if (required && !x.optional) missing.push(x.name); continue; }
    if (!x.rule.safeParse(v).success) { invalid.push({ name: x.name, expects: x.expects }); continue; }
    got.set(x.name, v);
  }
  // Rules across settings (names only in what they say).
  const stripeKey = got.get("PLATFORM_STRIPE_SECRET_KEY");
  if (stripeKey && /^(sk|rk)_live_/.test(stripeKey) && environment !== "production") invalid.push({ name: "PLATFORM_STRIPE_SECRET_KEY", expects: `a test-mode key (sk_test_… or rk_test_…): a live key is refused when PLATFORM_ENVIRONMENT=${environment}` });
  // PF-4's rule, here since PF-24w: the local stand-in never runs in the test environment or production.
  if (got.get("PLATFORM_IDENTITY") === "local" && environment !== "local") invalid.push({ name: "PLATFORM_IDENTITY", expects: `cognito, or unset: PLATFORM_IDENTITY=local is refused when PLATFORM_ENVIRONMENT=${environment} (the local stand-in never runs in the test environment or production)` });
  // PF-4s: the same rule for our own staff's stand-in; and the two sign-in groups never share a pool or a signing key
  // (SA-7-1: a firm's token must never verify as our staff's, nor ours as a firm's).
  if (got.get("PLATFORM_SYSTEM_IDENTITY") === "local" && environment !== "local") invalid.push({ name: "PLATFORM_SYSTEM_IDENTITY", expects: `cognito, or unset: PLATFORM_SYSTEM_IDENTITY=local is refused when PLATFORM_ENVIRONMENT=${environment} (the local stand-in never runs in the test environment or production)` });
  // Cognito for our staff names its own pool and client, or the start-up stops (review m5: never a quiet "not set up").
  if (got.get("PLATFORM_SYSTEM_IDENTITY") === "cognito") for (const n of ["PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", "PLATFORM_SYSTEM_COGNITO_CLIENT_ID"])
    if (!got.has(n) && !invalid.some((i) => i.name === n)) missing.push(n);
  if (got.has("PLATFORM_SYSTEM_COGNITO_USER_POOL_ID") && got.get("PLATFORM_SYSTEM_COGNITO_USER_POOL_ID") === got.get("PLATFORM_COGNITO_USER_POOL_ID")) invalid.push({ name: "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", expects: "a pool of its own: our own staff never share PLATFORM_COGNITO_USER_POOL_ID's pool with firm staff" });
  if (got.has("PLATFORM_SYSTEM_LOCAL_SECRET") && got.get("PLATFORM_SYSTEM_LOCAL_SECRET") === got.get("PLATFORM_LOCAL_SECRET")) invalid.push({ name: "PLATFORM_SYSTEM_LOCAL_SECRET", expects: "a key of its own: never the same value as PLATFORM_LOCAL_SECRET" });
  // PF-4bp part 2: a Passkey client secret with no client id could sign nobody in; the id alone (its secret not supplied
  // yet) leaves passkey sign-in off, said at its door (concept m4), and the server still starts.
  if (got.has("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET") && !got.has("PLATFORM_COGNITO_PASSKEY_CLIENT_ID") && !invalid.some((i) => i.name === "PLATFORM_COGNITO_PASSKEY_CLIENT_ID")) missing.push("PLATFORM_COGNITO_PASSKEY_CLIENT_ID");
  if (got.has("PLATFORM_COGNITO_PASSKEY_CLIENT_ID") && got.get("PLATFORM_COGNITO_PASSKEY_CLIENT_ID") === got.get("PLATFORM_COGNITO_CLIENT_ID")) invalid.push({ name: "PLATFORM_COGNITO_PASSKEY_CLIENT_ID", expects: "a client of its own: never PLATFORM_COGNITO_CLIENT_ID, the public App client, not the Passkey client with its secret" });
  // SOCIAL-SIGN-IN: the Social client is never the App or Passkey client (only it may hold the code grant and its secret).
  if (got.has("PLATFORM_COGNITO_SOCIAL_CLIENT_ID") && [got.get("PLATFORM_COGNITO_CLIENT_ID"), got.get("PLATFORM_COGNITO_PASSKEY_CLIENT_ID")].includes(got.get("PLATFORM_COGNITO_SOCIAL_CLIENT_ID"))) invalid.push({ name: "PLATFORM_COGNITO_SOCIAL_CLIENT_ID", expects: "a client of its own: never the App or the Passkey client" });
  // R1.43 part 0: the Google client is a pair; half of it would send people to a consent page that can never finish.
  if (got.has("PLATFORM_GOOGLE_CLIENT_ID") !== got.has("PLATFORM_GOOGLE_CLIENT_SECRET"))
    for (const n of ["PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"])
      if (!got.has(n) && !invalid.some((i) => i.name === n)) missing.push(n);
  // FO-11 (b): the Meta app is a pair too; half of it could never exchange a sign-up code.
  if (got.has("PLATFORM_META_APP_ID") !== got.has("PLATFORM_META_APP_SECRET"))
    for (const n of ["PLATFORM_META_APP_ID", "PLATFORM_META_APP_SECRET"])
      if (!got.has(n) && !invalid.some((i) => i.name === n)) missing.push(n);
  // FO-6v part 2: a webhook secret with no API key can verify calls about envelopes this server could never send.
  if (got.has("PLATFORM_BOLDSIGN_WEBHOOK_SECRET") && !got.has("PLATFORM_BOLDSIGN_API_KEY") && !invalid.some((i) => i.name === "PLATFORM_BOLDSIGN_API_KEY") && !missing.includes("PLATFORM_BOLDSIGN_API_KEY")) missing.push("PLATFORM_BOLDSIGN_API_KEY");
  if (got.has("PLATFORM_BOLDSIGN_WEBHOOK_SECRET") && got.get("PLATFORM_BOLDSIGN_WEBHOOK_SECRET") === got.get("PLATFORM_BOLDSIGN_API_KEY")) invalid.push({ name: "PLATFORM_BOLDSIGN_WEBHOOK_SECRET", expects: "a secret of its own: never the same value as PLATFORM_BOLDSIGN_API_KEY" });
  let secretBox: SecretBoxKeys | null = null;
  const keysRaw = got.get("PLATFORM_SECRET_BOX_KEYS"), versionRaw = got.get("PLATFORM_SECRET_BOX_KEY_VERSION");
  if (keysRaw || versionRaw) {
    // One without the other is refused even locally: half a key ring would seal nothing and say nothing.
    for (const n of ["PLATFORM_SECRET_BOX_KEYS", "PLATFORM_SECRET_BOX_KEY_VERSION"])
      if (!got.has(n) && !missing.includes(n) && !invalid.some((i) => i.name === n)) missing.push(n);
    if (keysRaw && versionRaw) {
      const keys = new Map<number, Secret>();
      let dup = false;
      for (const e of keysRaw.split(",").map((t) => t.trim())) {
        const at = e.indexOf(":"), version = Number(e.slice(0, at));
        if (keys.has(version)) dup = true;
        keys.set(version, new Secret(`PLATFORM_SECRET_BOX_KEYS v${version}`, e.slice(at + 1)));
      }
      const current = Number(versionRaw);
      // Compared as bytes, in canonical base64 only: two spellings of one key never pass as two keys (break m2).
      const bytes = [...keys.values()].map((k) => Buffer.from(k.reveal(), "base64"));
      const canonical = [...keys.values()].every((k) => Buffer.from(k.reveal(), "base64").toString("base64") === k.reveal());
      const distinct = new Set(bytes.map((b) => b.toString("hex"))).size === keys.size;
      const random = bytes.every((b) => b.length === 32 && new Set(b).size > 8);
      if (dup || !distinct || !canonical || !random) invalid.push({ name: "PLATFORM_SECRET_BOX_KEYS", expects: "each version once, each with its own random 32-byte key written as openssl rand -base64 32 prints it" });
      else if (!keys.has(current)) invalid.push({ name: "PLATFORM_SECRET_BOX_KEY_VERSION", expects: "one of the versions listed in PLATFORM_SECRET_BOX_KEYS" });
      else secretBox = Object.freeze({ current, keys: frozenMap(keys) });
    }
  }
  if (missing.length || invalid.length) throw new ConfigRefused(environment, missing, invalid);
  const secret = (name: string) => (got.has(name) ? new Secret(name, got.get(name)!) : null);
  const plain = (name: string) => got.get(name) ?? null;
  return Object.freeze({
    environment,
    databaseUrl: secret("DATABASE_URL") ?? new Secret("DATABASE_URL", LOCAL_DATABASE_URL),
    cognito: Object.freeze({ userPoolId: plain("PLATFORM_COGNITO_USER_POOL_ID"), clientId: plain("PLATFORM_COGNITO_CLIENT_ID"),
      passkeyClientId: plain("PLATFORM_COGNITO_PASSKEY_CLIENT_ID"), passkeyClientSecret: secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET") }),
    social: Object.freeze({ clientId: plain("PLATFORM_COGNITO_SOCIAL_CLIENT_ID"), clientSecret: secret("PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET"), domain: plain("PLATFORM_COGNITO_DOMAIN"),
      providers: (plain("PLATFORM_SOCIAL_PROVIDERS")?.split(",") ?? []) as ("google" | "microsoft")[], codeKey: secret("PLATFORM_SOCIAL_CODE_KEY") }),
    stripe: Object.freeze({ secretKey: secret("PLATFORM_STRIPE_SECRET_KEY"), webhookSecret: secret("PLATFORM_STRIPE_WEBHOOK_SECRET"), connectWebhookSecret: secret("PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET") }),
    ses: Object.freeze({ region: plain("PLATFORM_SES_REGION"), sender: plain("PLATFORM_SES_SENDER") }),
    hosting: Object.freeze({ region: plain("AWS_REGION") }),
    boldsign: Object.freeze({ apiKey: secret("PLATFORM_BOLDSIGN_API_KEY"), webhookSecret: secret("PLATFORM_BOLDSIGN_WEBHOOK_SECRET") }),
    zoom: Object.freeze({ clientId: plain("PLATFORM_ZOOM_CLIENT_ID"), clientSecret: secret("PLATFORM_ZOOM_CLIENT_SECRET"), webhookSecretToken: secret("PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN") }),
    whatsapp: Object.freeze({ appSecret: secret("PLATFORM_WHATSAPP_APP_SECRET"), verifyToken: secret("PLATFORM_WHATSAPP_VERIFY_TOKEN") }),
    google: Object.freeze({ clientId: plain("PLATFORM_GOOGLE_CLIENT_ID"), clientSecret: secret("PLATFORM_GOOGLE_CLIENT_SECRET") }),
    meta: Object.freeze({ appId: plain("PLATFORM_META_APP_ID"), appSecret: secret("PLATFORM_META_APP_SECRET") }),
    secretBox,
    identity: Object.freeze({ via: (plain("PLATFORM_IDENTITY") ?? "none") as "local" | "cognito" | "none", poolMfaRequired: plain("PLATFORM_POOL_MFA_REQUIRED") !== "false", localSecret: secret("PLATFORM_LOCAL_SECRET") }),
    systemIdentity: Object.freeze({ via: (plain("PLATFORM_SYSTEM_IDENTITY") ?? "none") as "local" | "cognito" | "none", userPoolId: plain("PLATFORM_SYSTEM_COGNITO_USER_POOL_ID"), clientId: plain("PLATFORM_SYSTEM_COGNITO_CLIENT_ID"), localSecret: secret("PLATFORM_SYSTEM_LOCAL_SECRET") }),
    sampleSeed: plain("PLATFORM_SAMPLE_SEED") === "on",
    addressSuffix: plain("PLATFORM_ADDRESS_SUFFIX") ?? DEFAULT_ADDRESS_SUFFIX,
    addressSuffixGiven: plain("PLATFORM_ADDRESS_SUFFIX") !== null,
    billing: Object.freeze({ gstHstNumber: plain("PLATFORM_GST_HST_NUMBER") }),
    files: Object.freeze({ linkKey: secret("PLATFORM_FILES_LINK_KEY") }),
    edge: (plain("PLATFORM_EDGE") ?? "none") as PlatformEdge,
  });
}

/**
 * Secret settings taken out of process.env once loaded, so a child process (a PDF reader, the AI launcher, the form
 * filler: each starts with the server's environment) never inherits them (break M1). DATABASE_URL stays: api/src/core.ts
 * reads it from the environment itself (outside api/src/platform/; a later row moves it to this loader) and child jobs
 * may use it.
 */
export const SCRUBBED_FROM_ENV: readonly string[] = Object.freeze(SECRET_SETTING_NAMES.filter((n) => n !== "DATABASE_URL"));

/** PF-15 (SA-3-40): our shared team inbox, alerted when a firm with no account manager goes over its storage limit.
 *  Sample: no real address until the founder names one (there is no account manager on main). */
export const TEAM_INBOX_SAMPLE = "team-inbox@expatready.example";

let loaded: PlatformConfig | null = null;
/** This process's configuration, read from process.env the first time it is asked for and then kept (read once). */
export function platformConfig(): PlatformConfig {
  if (!loaded) {
    loaded = loadPlatformConfig(process.env);
    for (const n of SCRUBBED_FROM_ENV) delete process.env[n];
  }
  return loaded;
}
