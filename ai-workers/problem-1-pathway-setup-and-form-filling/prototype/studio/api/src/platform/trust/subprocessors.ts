// PL-5 (R1.80; P-944, P-587): the one list of outside companies (subprocessors) that can hold a firm's data, shown on the
// public Trust page. Each entry names the settings or environment keys that turn it on (api/src/platform/config/settings.ts,
// and the keys the API reads from the environment); every other setting is ours and is listed in OWN_KEYS with the reason.
// tests/check_pl5_trust_extras.ts fails when a vendor key has no entry here. A data location we have not read in the
// vendor's own terms says "Not confirmed yet" (never guessed, AGENTS.md rule 4). No imports, so the web page and the check
// both read it as it is. Change it, and SUBPROCESSORS_AS_OF, in the PR that adds or removes a vendor.
export const SUBPROCESSORS_AS_OF = "11 December 2026";
export const NOT_CONFIRMED = "Not confirmed yet";

export type Subprocessor = {
  id: string; name: string; purpose: string; location: string;
  /** When a firm's data reaches it: always when hosted, or only once the service is set up. */
  when: string;
  /** The settings and environment keys that turn it on. */
  keys: readonly string[];
};

export const SUBPROCESSORS: readonly Subprocessor[] = [
  { id: "aws", name: "Amazon Web Services", purpose: "Hosting, database, file storage, backups and the locked audit archive", location: "Canada (ca-central-1; a backup copy in ca-west-1)",
    when: "Always, on the hosted service", keys: ["AWS_REGION", "DATABASE_URL", "APP_DATABASE_URL", "PLATFORM_FILES", "PLATFORM_FILES_REGION", "PLATFORM_FILES_BUCKET", "PLATFORM_FILES_KMS_KEY_ID",
      "PLATFORM_AUDIT_ARCHIVE_BUCKET", "PLATFORM_AUDIT_ARCHIVE_REGION", "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS", "PLATFORM_EDGE"] },
  { id: "aws-ses", name: "Amazon Simple Email Service", purpose: "Sending email", location: "Canada (ca-central-1)",
    when: "Always, on the hosted service", keys: ["PLATFORM_SES_REGION", "PLATFORM_SES_SENDER"] },
  { id: "aws-cognito", name: "Amazon Cognito", purpose: "Staff sign-in", location: "Canada (ca-central-1)",
    when: "Always, on the hosted service", keys: ["PLATFORM_IDENTITY", "PLATFORM_COGNITO_USER_POOL_ID", "PLATFORM_COGNITO_CLIENT_ID", "PLATFORM_COGNITO_PASSKEY_CLIENT_ID",
      "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", "PLATFORM_POOL_MFA_REQUIRED", "PLATFORM_SYSTEM_IDENTITY", "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", "PLATFORM_SYSTEM_COGNITO_CLIENT_ID"] },
  { id: "stripe", name: "Stripe", purpose: "Subscriptions and card payments", location: NOT_CONFIRMED,
    when: "When a firm subscribes or takes a card payment", keys: ["PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_WEBHOOK_SECRET", "PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET", "STRIPE_TEST_SECRET_KEY"] },
  { id: "boldsign", name: "BoldSign", purpose: "Electronic signature", location: NOT_CONFIRMED,
    when: "When a firm sends a document for signature", keys: ["PLATFORM_BOLDSIGN_API_KEY", "PLATFORM_BOLDSIGN_WEBHOOK_SECRET"] },
  { id: "zoom", name: "Zoom", purpose: "Video consultations", location: NOT_CONFIRMED,
    when: "When a firm connects Zoom", keys: ["PLATFORM_ZOOM_CLIENT_ID", "PLATFORM_ZOOM_CLIENT_SECRET", "PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN"] },
  { id: "google", name: "Google", purpose: "Calendar and Gmail connections (a firm's email with its clients)", location: NOT_CONFIRMED,
    when: "When a staff member connects a Google calendar or a Gmail mailbox", keys: ["PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"] },
  { id: "meta", name: "Meta (WhatsApp)", purpose: "WhatsApp messages with clients", location: NOT_CONFIRMED,
    when: "When a firm connects WhatsApp", keys: ["PLATFORM_META_APP_ID", "PLATFORM_META_APP_SECRET", "PLATFORM_WHATSAPP_APP_SECRET", "PLATFORM_WHATSAPP_VERIFY_TOKEN"] },
  { id: "anthropic", name: "Anthropic", purpose: "AI drafting suggestions", location: NOT_CONFIRMED,
    when: "Off today: live AI is off on every copy", keys: ["STUDIO_AI_LIVE", "STUDIO_PEOPLE_AI_LIVE"] },
];

/** Settings and keys that name no outside company, each with the reason. The document converter we run ourselves (a
 *  private network, no outbound access) is no subprocessor and its keys carry no vendor word, so it is not listed here:
 *  check_pffp_pdf.ts allows its key names in no app file but its own. */
export const OWN_KEYS: Readonly<Record<string, string>> = {
  PLATFORM_SECRET_BOX_KEYS: "our own encryption keys", PLATFORM_SECRET_BOX_KEY_VERSION: "our own encryption keys",
  PLATFORM_LOCAL_SECRET: "the local sign-in stand-in (local copies only)", PLATFORM_SYSTEM_LOCAL_SECRET: "the local sign-in stand-in (local copies only)",
  PLATFORM_SAMPLE_SEED: "Sample data switch", PLATFORM_FILES_LINK_KEY: "our own signing key for download links",
  PLATFORM_ADDRESS_SUFFIX: "our own web address", PLATFORM_GST_HST_NUMBER: "our own tax registration number",
  PLATFORM_CLIENT_TEST_SESSION_SECONDS: "a short client session for test copies (local copies only, QA-1421)",
};

/** The words in a key that point to an outside company. The check reads every key the API reads from the environment
 *  (process.env.X, env.X, env["X"]), every quoted PLATFORM_*, STUDIO_* or APP_* name in api/src (the named setting lists read
 *  with env[n]) and every PLATFORM_* or STUDIO_* name the deploy sets (deploy/cdk/lib), and asks that one carrying any of these words is in
 *  SUBPROCESSORS or OWN_KEYS. */
export const VENDOR_WORDS = ["AWS", "S3", "SES", "COGNITO", "STRIPE", "BOLDSIGN", "ZOOM", "GOOGLE", "GMAIL", "META", "WHATSAPP", "MICROSOFT", "GRAPH", "OUTLOOK",
  "ANTHROPIC", "OPENAI", "AI_LIVE", "TWILIO", "SENDGRID", "MAILGUN", "POSTMARK", "DOCUSIGN", "SENTRY", "DATADOG", "SLACK",
  "FILES_REGION", "FILES_BUCKET", "DATABASE_URL", "EDGE", "BUCKET", "KMS", "REGION", "ARCHIVE"] as const;

/** The security contact and the SOC 2 line, shown on the Trust page and in /.well-known/security.txt. */
export const SECURITY = {
  soc2: { line: "SOC 2 Type II: planned, not started.", asOf: "11 December 2026" },
  /** Unset SUPPORT_INBOX: the support address is a Sample (api/src/platform/support/support.ts). */
  policyPath: "/trust/security",
  /** RFC 9116 §2.5.5: Expires less than a year ahead; we write 180 days from the request. */
  expiresDays: 180,
  counsel: "Unconfirmed: no counsel.",
} as const;

// PL-5 (RFC 9116): /.well-known/security.txt's text for a given moment (security-txt.ts serves it).
const DAY_MS = 86_400_000;

/** The file's text for a given moment (pure, so the check reads it without a server too). */
/** The contact for security.txt from the configured inbox: trimmed; unset or blank gives the Sample support address, marked
 *  as a Sample (review N3, Copilot on #6404). */
export const securityContact = (configured: string | undefined, sampleAddress: string): { contact: string; sample: boolean } => {
  const v = configured?.trim();
  return v ? { contact: v, sample: false } : { contact: sampleAddress, sample: true };
};

/** `sample`: the contact is the Sample support address (SUPPORT_INBOX unset or blank), and the file says so. */
export function securityTxt(now: Date, contact: string, origin: string | null, sample = false): string {
  const expires = new Date(now.getTime() + SECURITY.expiresDays * DAY_MS);
  expires.setUTCMilliseconds(0);
  const lines = [
    "# ExpatReady security contact. Report a suspected vulnerability here; please do not test against firms' data.",
    `# ${SECURITY.counsel}`,
    ...(sample ? ["# Sample contact: this server's security inbox is not set up yet (SUPPORT_INBOX), so this address is not monitored."] : []),
    `Contact: mailto:${contact}`,
    `Expires: ${expires.toISOString().replace(".000Z", "Z")}`,
    "Preferred-Languages: en",
  ];
  if (origin) lines.push(`Policy: ${origin}${SECURITY.policyPath}`, `Canonical: ${origin}/.well-known/security.txt`);
  return lines.join("\n") + "\n";
}
