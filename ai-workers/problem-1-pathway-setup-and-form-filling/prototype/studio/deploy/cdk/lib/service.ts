// PF-8b (map row 1; the cloud halves of rows 15 and 24): the app service on Fargate with its secrets, mail and firm
// addresses, added to each environment's stack. Synth only: nothing is deployed, no AWS account (P-551). What each part
// does and why (ECR by digest, 2 tasks over two zones, HTTPS-only ALB, secrets supplied at deploy, the migration task,
// SES, the wildcard zone and certificate, three Cognito pools): ../README.md "The service". Log groups and alarms are
// PF-23c's; deploy, rollback and smoke test PF-8c's. Sizes, timings, DMARC and password policy are Sample.
import { ArnFormat, CfnOutput, CfnParameter, Duration, Fn, RemovalPolicy, Stack, Tags, aws_certificatemanager as acm, aws_cognito as cognito, aws_ec2 as ec2, aws_ecr as ecr, aws_ecs as ecs, aws_elasticloadbalancingv2 as elbv2, aws_iam as iam, aws_kms as kms, aws_logs as logs, aws_rds as rds, aws_route53 as route53, aws_route53_targets as targets, aws_s3 as s3, aws_secretsmanager as sm, aws_ses as ses, SecretValue } from "aws-cdk-lib";
import { Construct } from "constructs";
import type { AuditArchive } from "./audit-archive.ts"; // AUD-2c
import { webAclArnPattern, webAclName } from "./waf.ts";
import { EDGE, Edge, LB_IDLE_SECONDS, ORIGIN_HEADER, PREFIX_LIST_PATTERN, VIEWER_TLS_HEADER, VIEWER_TLS_OK, originSecret } from "./edge.ts";

export type Stage = "staging" | "production";
/** P-607 (2): firms at `<firm>.expatready.com` on Route 53 in the founder's account, with a `staging.` sub-zone. */
export const DEFAULT_DOMAIN = "expatready.com";
export const CONTAINER_PORT = 8080; // deploy/container-entry.mjs (PF-7)
export const MIN_TASKS = 2;
/** PF-8b F3: `-c xr:domain=none` builds staging with no domain (the staging domain is blocked, Lead 15, 21 Nov): no hosted
 *  zone, no DNS-validated certificate, no SES domain identity; HTTPS on a self-signed certificate the deploy imports into
 *  ACM (bin/self-signed-cert.sh) and names with `-c xr:certArn=<arn>` (context, not a template parameter: the region
 *  guard admits only the image digest and the on-call address); the app's host is the load balancer's AWS name. Never
 *  production (a synth error). */
export const NO_DOMAIN = "none";
/** An ACM certificate ARN in ca-central-1, nothing else (xr:certArn). */
export const CERT_ARN_PATTERN = /^arn:aws:acm:ca-central-1:[0-9]{12}:certificate\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** PF-8b F3: the service's task count, `-c xr:serviceTasks=0|1|2` (default 2). 0 for a first deploy, before the secrets hold
 *  values: tasks started on placeholder secrets crash, trip the circuit breaker, and the rollback leaves retained names.
 *  1: staging with one app copy (the founder's choice, Lead 7, 3 Dec; R1.1), to halve its task cost. Production: 2 only. */
export const SERVICE_TASK_CHOICES = [0, 1, MIN_TASKS] as const;
/** A domain (`xr:domain`): lower-case DNS labels, two or more, a letters-only last one; or exactly NO_DOMAIN. A near miss
 *  (`None`, `none.`) is refused rather than built as a zone that can never validate (break 3). */
export const DOMAIN_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** SES-SENDER (R1.1, Lead 46): PF-24's PLATFORM_SES_SENDER shape (api/src/platform/config/settings.ts SES_SENDER_PATTERN):
 *  one bare email address. */
export const SES_SENDER_PATTERN = /^(?=.{6,254}$)[A-Za-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
/** The address SES sends from (PLATFORM_SES_SENDER), `-c xr:sesSender=<address>`. A domain stack verifies its own domain
 *  (the EmailIdentity below), so it defaults to `no-reply@<domain>` (the app's platform From, PF-19p) and takes only an
 *  address there. No domain (F3, edge): this stack verifies nothing, so the deploy names the address SES already verified in
 *  ca-central-1 (PF-4bv; the founder's own, so it is never written in the repository); without it synth stops, as the app
 *  would at start. */
export function sesSenderOf(raw: unknown, noDomain: boolean, domain: string): string {
  if (raw === undefined) {
    if (noDomain) throw new Error("xr:domain=none needs -c xr:sesSender=<the email address verified in Amazon SES in ca-central-1> (PF-4bv; deploy/RUNBOOK-secrets.md): without it the app refuses to start and no email leaves");
    return `no-reply@${domain}`;
  }
  if (typeof raw !== "string" || !SES_SENDER_PATTERN.test(raw)) throw new Error("xr:sesSender must be one bare email address such as no-reply@example.com (no display name, no spaces)");
  if (!noDomain && !raw.toLowerCase().endsWith(`@${domain}`)) throw new Error(`xr:sesSender must be an address @${domain}: the one SES identity this stack verifies (omit it for no-reply@${domain})`);
  return raw;
}

/** SIGNUP-NO-EMAIL (Lead 13, 18 Dec): with no domain, `-c xr:sesIdentity=<domain>` names a domain identity verified in SES
 *  ca-central-1 outside this stack (staging: its retained domain identity, Easy DKIM), so the sender is an address of that
 *  domain and its mail is DKIM-aligned. Sending as the founder's own hand-verified address, the sign-up email reached his
 *  own mailbox From himself through SES and never showed (#7667). Optional: without it the grant stays on the address
 *  alone. Refused with a domain (that stack verifies and grants its own domain), off-shape, or when the sender is not @it. */
export const SES_IDENTITY_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export function sesIdentityOf(raw: unknown, noDomain: boolean, sender: string): string | null {
  if (raw === undefined) return null;
  if (!noDomain) throw new Error("xr:sesIdentity is only for xr:domain=none: a domain stack sends on the domain identity it verifies");
  if (typeof raw !== "string" || !SES_IDENTITY_PATTERN.test(raw)) throw new Error("xr:sesIdentity must be one lower-case domain name verified in Amazon SES in ca-central-1, such as staging.example.com");
  if (!sender.toLowerCase().endsWith(`@${raw}`)) throw new Error(`xr:sesSender must be an address @${raw} when xr:sesIdentity names that domain (e.g. no-reply@${raw})`);
  return raw;
}

/** The values PF-24's loader requires in production that are unknown at synth: each one a Secrets Manager secret named
 *  `xr/<stage>/<NAME>`, supplied at deploy (deploy/RUNBOOK-secrets.md). The Cognito ids and the SES region are known
 *  here, so they are plain settings. PF-12 as the team's code has it: every request's query runs as the app role xr_app
 *  (APP_DATABASE_URL, firm-scope.ts appDatabaseUrl); the job runner (pg-boss, platform-jobs.ts) connects with DATABASE_URL
 *  and creates its own schema, so the service's DATABASE_URL is the owner's address, as the migration task's (review M2;
 *  a separate jobs role is a question for the tech lead, PF-8b/challenge.md). */
export const SERVICE_SECRETS = [
  "APP_DATABASE_URL", "PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_WEBHOOK_SECRET", "PLATFORM_BOLDSIGN_API_KEY",
  "PLATFORM_ZOOM_CLIENT_ID", "PLATFORM_ZOOM_CLIENT_SECRET", "PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN", "PLATFORM_SECRET_BOX_KEYS", "PLATFORM_SECRET_BOX_KEY_VERSION",
] as const;
/** SES-SENDER: what the task may do with the SES identity it sends from (as grantSendEmail on a domain identity). */
export const SES_SEND_ACTIONS = ["ses:SendEmail", "ses:SendRawEmail"] as const;
export const POOLS = ["staff", "own-staff", "clients"] as const;
/** R1.43 part 0 (P-821, 25 Nov): settings one stage has and the other not yet. Staging has the Google OAuth test app
 *  (project expatready-staging, Testing mode): its client secret was made by hand in Secrets Manager before this stack
 *  named it, so it is imported by name (creating it again would fail the deploy: "already exists") and read with the
 *  stack's key, as the secrets above. Production has no Google client yet: no setting, so Google connections are off
 *  there (the loader takes the pair as both or neither). The client id is public (Google shows it on every consent page),
 *  so it is a plain setting. */
export const STAGE_SECRETS: Record<Stage, readonly string[]> = { staging: ["PLATFORM_GOOGLE_CLIENT_SECRET"], production: [] };
/** The one form an imported secret may take in a template, for the estate's guards (checks.ts, service-checks.ts): this
 *  account's and this region's ARN of a name in STAGE_SECRETS of the checked stack's own `stage` (review M1 = break F1:
 *  never another stage's), exactly as formatArn writes it; `wildcard` is the form IAM's grant takes (Secrets Manager adds
 *  six random characters to every secret's ARN). No stage, or anything else, is undefined. */
export function importedSecretName(v: unknown, stage: Stage | undefined, wildcard = false): string | undefined {
  if (!stage) return undefined;
  const at = (name: string) => JSON.stringify({ "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, ":secretsmanager:ca-central-1:", { Ref: "AWS::AccountId" }, `:secret:${name}${wildcard ? "-??????" : ""}`]] });
  const got = JSON.stringify(v ?? null);
  for (const n of STAGE_SECRETS[stage]) if (got === at(`xr/${stage}/${n}`)) return `xr/${stage}/${n}`;
  return undefined;
}
/** A synthesized stack's stage, read from the names of the secrets it creates (`xr/<stage>/…`); a secret with no name is
 *  skipped (RDS names the database's admin password). Two stages, a name outside that form, or none: undefined, and then
 *  nothing imported is accepted (review M1 = break F1). */
export function templateStage(t: { Resources?: Record<string, { Type: string; Properties?: Record<string, unknown> }> }): Stage | undefined {
  const seen = new Set<string>();
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::SecretsManager::Secret" && r.Properties?.Name !== undefined) {
    const m = /^xr\/(staging|production)\//.exec(String(r.Properties.Name));
    if (!m) return undefined;
    seen.add(m[1]);
  }
  return seen.size === 1 ? ([...seen][0] as Stage) : undefined;
}
export const GOOGLE_CLIENT_ID: Record<Stage, string | null> = { staging: "944392513043-74l9f3bhl99tkiv4e3nt24tf3qfomfj1.apps.googleusercontent.com", production: null };
/** PF-4bs (concept screens/PF-4bs r3 §4; Lead 23, 24 Nov): the only Cognito actions the app may call, each with its caller,
 *  on the staff pool's ARN only (held by service-checks.ts signInTaskFindings and checks.ts ECS_TASK_ACTIONS; the one other
 *  Cognito grant is staging's SYSTEM_SIGN_IN_ACTIONS on the own-staff pool, SA7-AUTH-STG1). Sign-in and
 *  its code: AdminInitiateAuth, AdminRespondToAuthChallenge; the set-password callback: AdminSetUserPassword, AdminGetUser;
 *  PF-4bc: AdminCreateUser (accept), AdminSetUserMFAPreference (reset two-step), AdminUserGlobalSignOut (sign out
 *  everywhere), AdminGetUserAuthFactors (two-step state and the first step of reset two-step: provider.ts factors(), which
 *  tells a passkey from an app; read only; its own IAM action, Lead 24's ruling on #3429, 24 Nov). The deploy test
 *  sign-in-task.test.ts ties this list to the commands the app imports. AssociateSoftwareToken, VerifySoftwareToken and RespondToAuthChallenge take no IAM permission (AWS: "you
 *  can't use IAM credentials to authorize requests"), so they are not here. */
export const SIGN_IN_ACTIONS = ["cognito-idp:AdminInitiateAuth", "cognito-idp:AdminRespondToAuthChallenge", "cognito-idp:AdminSetUserPassword", "cognito-idp:AdminGetUser",
  "cognito-idp:AdminCreateUser", "cognito-idp:AdminSetUserMFAPreference", "cognito-idp:AdminUserGlobalSignOut", "cognito-idp:AdminGetUserAuthFactors"] as const;
/** PF-4bs: minutes a staff member has to answer a sign-in challenge (AWS `AuthSessionValidity`, 3 to 15): a first-time
 *  invitee installs an authenticator app inside it (challenge round 1, M4). */
export const CHALLENGE_MINUTES = 15;
/** STAGING-SYSTEM-POOL: the stages whose service signs our own staff in (PF-4s on the own-staff pool), and how. */
export const SYSTEM_IDENTITY_STAGES: readonly Stage[] = ["staging"];
export const SYSTEM_IDENTITY_SETTING = { PLATFORM_SYSTEM_IDENTITY: "cognito" } as const;
/** SA7-AUTH-STG1 (the tech lead, Lead 4 on #7282, 15 Dec): the actions our own staff's sign-in door calls on the own-staff
 *  pool (api/src/platform/system-identity/cognito-door.ts through identity/session/cognito-sign-in.ts: the password step and
 *  the code step). Granted to the service's task role only where SYSTEM_IDENTITY_STAGES names the stage (staging), on that
 *  one pool's ARN; never production, never another action (no admin, invite or sign-out calls on our staff's pool). */
export const SYSTEM_SIGN_IN_ACTIONS = ["cognito-idp:AdminInitiateAuth", "cognito-idp:AdminRespondToAuthChallenge"] as const;
/** PF-4br part 2 (R1.5; AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days
 *  unused, sign in again"): the firm staff app client's refresh token lasts 28 days, as the brief and AG1-D20 (2) say (the
 *  tech lead, Lead 45 on #5530, 7 Dec: no to the longest Cognito allows, a security change nobody approved). Our API refreshes with AdminInitiateAuth REFRESH_TOKEN_AUTH, which does not
 *  rotate the refresh token (rotation is GetTokensFromRefreshToken's), so the token issued at sign-in is the session's for
 *  its whole life (so a person signed in every day still signs in again after 28 days: the tech lead's call); the 28-day idle rule is ours (api/src/platform/identity/session/refresh.ts, STAFF_REMEMBERED_IDLE_DAYS).
 *  Source, read 7 Dec 2026: aws-cdk-lib 2.278.0 UserPoolClientOptions.refreshTokenValidity, "Values between 60 minutes and
 *  10 years are valid" (validated as Duration.days(10 * 365)); the SDK's model (@aws-sdk/client-cognito-identity-provider
 *  3.1161.0): "If you don't specify otherwise in the configuration of your app client, your refresh tokens are valid for
 *  30 days." Unconfirmed against a real pool (the staging walk, the founder's). In minutes, as CDK writes it. */
/** SOCIAL-SIGN-IN (design product/screens/social-sign-in/concept.md; the founder, 17 Dec 15:3x and 15:4x IST, typed: "use
 *  Amazon Cognito's own built-in federation"): invited staff may sign in with Google (and, per firm, Microsoft) through the
 *  staff pool's own built-ins: a prefix domain (AWS: "A user pool with an app client and a user pool domain" is a
 *  prerequisite for an OIDC provider, cognito-user-pools-oidc-idp.html, read 17 Dec 2026), the Google provider with
 *  `openid email profile` (AWS Google page: "For Authorized scopes, enter profile email openid"), and one confidential
 *  `Social` client (code grant only, a secret, our exact callback). Built only where the stage has a Google sign-in client
 *  and the stack has its own public address to call back to (edge mode today: staging on CloudFront). The Google client
 *  id is public (Google shows it on its sign-in page); `-c xr:googleSignIn:<stage>=<id>` supplies or overrides it. Its
 *  secret is never here: the founder's step puts it in Secrets Manager as xr/<stage>/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET
 *  before the deploy, and CloudFormation reads it there by dynamic reference (the one place outside RDS a dynamic
 *  reference is allowed, service-checks.ts). Not the Calendar/Gmail connector's client (GOOGLE_CLIENT_ID, R1.43). */
// staging: the founder's "Expat Ready staging sign-in" client in Google project expatready-staging (tech lead, #7585, 17 Dec
// 22:26 IST); public by design. Production stays separate and unset.
export const GOOGLE_SIGNIN_CLIENT_ID: Record<Stage, string | null> = { staging: "944392513043-3a5v8lobet22bgq76alb0mlqvafup2vl.apps.googleusercontent.com", production: null };
export const GOOGLE_SIGNIN_CLIENT_PATTERN = /^[0-9]{6,20}-[a-z0-9]{8,64}\.apps\.googleusercontent\.com$/;
/** Microsoft (off unless named): one OIDC provider for one firm's own Entra tenant, `-c xr:entraTenant:<stage>=<tenant id>
 *  -c xr:entraClientId:<stage>=<app id>`; the issuer fixes the tenant (the design's tid). Entra's `xms_edov` (email domain
 *  owner verified) is mapped to email_verified, so the API keeps one rule. */
export const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const SOCIAL_CALLBACK_PATH = "/api/platform/session/social/callback";
export const SOCIAL_SIGN_OUT_PATH = "/sign-in";
/** The two extra Cognito actions social sign-in needs, on the staff pool only: AdminDeleteUser (the new provider-only user
 *  Cognito makes on a first sign-in, before linking or on a refusal; AWS: "To link a federated user who has previously
 *  signed in, you must first delete their existing profile") and AdminLinkProviderForUser. IAM cannot narrow a delete to
 *  provider users; the API deletes only a username that starts with its provider's prefix (api PR, tested). */
export const SOCIAL_SIGN_IN_ACTIONS = ["cognito-idp:AdminDeleteUser", "cognito-idp:AdminLinkProviderForUser"] as const;
export const SOCIAL_SECRET_NAME = "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET";
export const SOCIAL_CODE_KEY = "PLATFORM_SOCIAL_CODE_KEY";
export const googleSignInSecretName = (stage: Stage) => `xr/${stage}/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET`;
export const microsoftSignInSecretName = (stage: Stage) => `xr/${stage}/PLATFORM_MICROSOFT_SIGNIN_CLIENT_SECRET`;
/** The prefix domain's name (AWS: "You can't use the text aws, amazon, or cognito in the name of an Amazon Cognito prefix domain"). */
export const socialDomainPrefix = (stage: Stage) => `expatready-${stage}-staff`;
export const MICROSOFT_PROVIDER = "Microsoft";
export const STAFF_REFRESH_DAYS = 28;
export const STAFF_REFRESH_MINUTES = STAFF_REFRESH_DAYS * 24 * 60;

export interface AppServiceProps {
  stage: Stage;
  vpc: ec2.IVpc;
  key: kms.IKey;
  database: rds.DatabaseInstance;
  /** Overrides the domain (default `expatready.com`; staging uses `staging.<domain>`); `none` (staging only): no domain. */
  domain?: string;
  /** No-domain mode: the imported certificate's ARN (xr:certArn), required there and refused otherwise (and in edge mode). */
  certArn?: string;
  /** PF-8cf edge mode (xr:edge=cloudfront, with xr:domain=none only): CloudFront in front of the load balancer, the app at
   *  the distribution's own address; the only way production runs without a domain. */
  edge?: string;
  /** Edge mode: the CloudFront origin-facing managed prefix list's id (xr:cfPrefixList), required there, refused otherwise. */
  cfPrefixList?: string;
  /** AWS-WAF: edge mode's web ACL ARN (xr:webAclArn:<stage>, the xr-<stage>-waf stack's WebAclArn output), required there, refused otherwise. */
  webAclArn?: string;
  /** SES-SENDER: the SES-verified From address (xr:sesSender): required with no domain, else default no-reply@<domain>. */
  sesSender?: string;
  /** SIGNUP-NO-EMAIL: with no domain, the SES domain identity the sender belongs to (xr:sesIdentity; sesIdentityOf). */
  sesIdentity?: string;
  /** The service's task count (xr:serviceTasks): 0, 1 (staging only) or 2, default 2. */
  serviceTasks?: string | number;
  /** PF-23c's app log group (`/xr/<stage>/app`): both containers send stdout and stderr here (PF-8b F1). Required, so a
   *  service can never be built that logs nowhere. */
  appLogs: logs.ILogGroup;
  /** PF-F1c: the cloud FilesPort's bucket (the documents bucket, KMS-encrypted with `key`). Required, so a service is
   *  never built that stores firms' files on its own disk. */
  files: s3.IBucket;
  /** AUD-2c: the locked audit archive (PLATFORM_AUDIT_ARCHIVE_BUCKET, AUD-2's adapter) and its grants; unset: no archive
   *  is wired (PF-11c then closes no firm). Kept in days (staging): also PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS (AUD-2s). */
  archive?: AuditArchive;
}

export class AppService extends Construct {
  readonly service: ecs.FargateService;
  readonly task: ecs.FargateTaskDefinition;
  readonly migration: ecs.FargateTaskDefinition;

  constructor(scope: Construct, id: string, props: AppServiceProps) {
    super(scope, id);
    const { stage, vpc, key } = props;
    const region = Stack.of(this).region;
    const noDomain = props.domain === NO_DOMAIN;
    if (props.domain !== undefined && !noDomain && !(typeof props.domain === "string" && DOMAIN_PATTERN.test(props.domain))) throw new Error(`xr:domain must be a lower-case domain such as example.com, or ${NO_DOMAIN}`);
    // PF-8cf: edge mode only with no domain; it takes the prefix list and no imported certificate
    if (props.edge !== undefined && props.edge !== EDGE) throw new Error(`xr:edge must be ${EDGE}`);
    const edge = props.edge === EDGE;
    if (edge && !noDomain) throw new Error("xr:edge=cloudfront is for xr:domain=none only (a domain stack serves its own certificate)");
    if (edge && props.certArn !== undefined) throw new Error("xr:certArn is not used with xr:edge=cloudfront (CloudFront serves its own certificate)");
    if (edge ? !(typeof props.cfPrefixList === "string" && PREFIX_LIST_PATTERN.test(props.cfPrefixList)) : props.cfPrefixList !== undefined)
      throw new Error(edge ? "xr:edge=cloudfront needs -c xr:cfPrefixList=<the id of com.amazonaws.global.cloudfront.origin-facing in ca-central-1> (pl- and 8 to 17 hex)" : "xr:cfPrefixList is for xr:edge=cloudfront only");
    if (edge ? !(typeof props.webAclArn === "string" && webAclArnPattern(stage).test(props.webAclArn)) : props.webAclArn !== undefined)
      throw new Error(edge ? `xr:edge=cloudfront needs -c xr:webAclArn:${stage}=<the WebAclArn output of xr-${stage}-waf> (arn:aws:wafv2:us-east-1:<account>:global/webacl/${webAclName(stage)}/<id>; README "AWS WAF")` : `xr:webAclArn:${stage} is for xr:edge=cloudfront only`);
    if (noDomain && !edge && stage === "production") throw new Error("xr:domain=none is for staging only: production needs its domain (a self-signed certificate never serves real clients)");
    if (noDomain && !edge ? !(typeof props.certArn === "string" && CERT_ARN_PATTERN.test(props.certArn)) : !edge && props.certArn !== undefined)
      throw new Error(noDomain ? "xr:domain=none needs -c xr:certArn=<the imported certificate's ACM ARN in ca-central-1> (bin/self-signed-cert.sh prints it)" : "xr:certArn is for xr:domain=none only (a domain stack issues its own certificate)");
    const rawTasks = props.serviceTasks ?? MIN_TASKS, tasks = Number(rawTasks);
    if (!(typeof rawTasks === "number" || (typeof rawTasks === "string" && /^[0-9]$/.test(rawTasks))) || !(SERVICE_TASK_CHOICES as readonly number[]).includes(tasks)) throw new Error(`xr:serviceTasks must be ${SERVICE_TASK_CHOICES.join(" or ")} (default ${MIN_TASKS})`);
    if (tasks < MIN_TASKS && stage === "production") throw new Error(`xr:serviceTasks=${tasks} is for staging only: production always runs ${MIN_TASKS} tasks`);
    const base = props.domain ?? DEFAULT_DOMAIN;
    const domain = stage === "production" ? base : `staging.${base}`;
    const sender = sesSenderOf(props.sesSender, noDomain, domain); // SES-SENDER (R1.1)
    const sesIdentity = sesIdentityOf(props.sesIdentity, noDomain, sender); // SIGNUP-NO-EMAIL: null keeps the address-only grant
    // Lead 13 ruling (3): staging runs as `test`, which PF-24's loader holds to test-mode Stripe keys (a live key refused)
    const platformEnv = stage === "production" ? "production" : "test";

    // --- the image: ECR, run by digest only
    const repository = new ecr.Repository(this, "Images", {
      repositoryName: `xr-${stage}-studio`,
      imageTagMutability: ecr.TagMutability.IMMUTABLE,
      imageScanOnPush: true,
      encryption: ecr.RepositoryEncryption.KMS,
      encryptionKey: key,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const digest = new CfnParameter(this, "ImageDigest", {
      type: "String",
      allowedPattern: "^sha256:[a-f0-9]{64}$",
      description: "The studio image's digest in this stack's repository (PF-8c's deploy fills it; never a tag)",
    });
    const image = ecs.ContainerImage.fromRegistry(repository.repositoryUriForDigest(digest.valueAsString));

    // --- secrets: names only here, values supplied at deploy (SA-8-1)
    // The description's "every loader rule refuses" holds for all but PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET, which the loader
    // reads as unset while it holds the placeholder (PF-4bp part 2). The text is left as it is: changing it re-stamps every stack.
    const secret = (name: string) => new sm.Secret(this, `Secret${name}`, {
      secretName: `xr/${stage}/${name}`,
      description: `Expat Ready ${stage}: ${name} (supplied at deploy; deploy/RUNBOOK-secrets.md). Created holding a JSON placeholder, which every loader rule refuses.`,
      generateSecretString: { secretStringTemplate: JSON.stringify({ placeholder: "supplied at deploy" }), generateStringKey: "random", passwordLength: 16 }, // review m2
      encryptionKey: key,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const ownerUrl = secret("DATABASE_OWNER_URL"); // the table owner's address: migrations and the job runner
    // PF-F1c: the key the S3 download links are signed with (PF-F1b), made by Secrets Manager as 48 random letters and
    // digits: nobody types or sees it, so it needs no deploy step (rotating it ends the links already handed out, which
    // last 5 minutes). Not a placeholder: PF-24's loader would take the placeholder's JSON as a key.
    const linkKey = new sm.Secret(this, "SecretPLATFORM_FILES_LINK_KEY", {
      secretName: `xr/${stage}/PLATFORM_FILES_LINK_KEY`,
      description: `Expat Ready ${stage}: PLATFORM_FILES_LINK_KEY, the S3 download links' signing key (random, made by Secrets Manager)`,
      generateSecretString: { passwordLength: 48, excludePunctuation: true, includeSpace: false },
      encryptionKey: key,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    // R1.43 part 0: a secret made by hand before the stack named it, imported by its name (no placeholder, no create).
    const imported = (name: string) => sm.Secret.fromSecretAttributes(this, `Secret${name}`, {
      secretPartialArn: Stack.of(this).formatArn({ service: "secretsmanager", resource: "secret", resourceName: `xr/${stage}/${name}`, arnFormat: ArnFormat.COLON_RESOURCE_NAME }),
      encryptionKey: key,
    });
    const appSecrets: Record<string, sm.ISecret> = { DATABASE_URL: ownerUrl, ...Object.fromEntries(SERVICE_SECRETS.map((n) => [n, secret(n)])), ...Object.fromEntries(STAGE_SECRETS[stage].map((n) => [n, imported(n)])), PLATFORM_FILES_LINK_KEY: linkKey };

    // --- Cognito: three separate pools (PF-4b staff, PF-4s our own staff, PF-4p clients)
    // QA-643 (PF-4b; AWS's cognito-idp API model 2016-04-18, botocore 1.44.9, read 21 Nov 2026): a staff member signs in
    // with a password plus the authenticator app, or with a passkey that verifies the person as the first factor
    // (`FactorConfiguration` MULTI_FACTOR_WITH_USER_VERIFICATION: "passkey authentication with user verification satisfies
    // MFA requirements"; a passkey is never a second step to a password: EnabledMfas has no passkey). This is the pool's
    // half only: AWS also needs each person's passkey MFA switch on (`WebAuthnMfaSettings.Enabled`, SetUserMFAPreference),
    // and "the user must also have at least one other MFA method ... activated to prevent account lockout", so staff
    // still enrol the authenticator app first. Needs the Essentials tier (the API's default, made explicit) and, once the
    // passkey row builds the app side, the client's ALLOW_USER_AUTH (R1.5 PF-4bp-stg: on where the pool takes passkeys,
    // beside our API's admin password flow and refresh; see addClient below). The relying party is the stack's
    // domain, so a passkey works at every `<firm>.<domain>`. No-domain staging has no domain to name: passkeys stay off
    // there (password plus app only).
    const passkeys = (staff: boolean) => staff && !noDomain;
    const pool = (name: (typeof POOLS)[number], staff: boolean) => {
      const p = new cognito.UserPool(this, `Pool-${name}`, {
        featurePlan: cognito.FeaturePlan.ESSENTIALS,
        ...(passkeys(staff) ? { signInPolicy: { allowedFirstAuthFactors: { password: true, passkey: true } }, passkeyRelyingPartyId: domain, passkeyUserVerification: cognito.PasskeyUserVerification.REQUIRED } : {}),
        userPoolName: `xr-${stage}-${name}`,
        selfSignUpEnabled: false, // staff are invited (PF-4b); our own staff added by us (PF-4s); clients invited by a firm (PF-4p)
        signInAliases: { email: true },
        signInCaseSensitive: false,
        mfa: staff ? cognito.Mfa.REQUIRED : cognito.Mfa.OPTIONAL, // P-567: two-step for every staff member; clients: not known (PF-4p)
        mfaSecondFactor: { otp: true, sms: false }, // Sample: an authenticator app only, no SMS
        passwordPolicy: { minLength: 12, requireDigits: true, requireLowercase: true, requireUppercase: true, requireSymbols: false }, // Sample
        accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
        deletionProtection: true,
        removalPolicy: RemovalPolicy.RETAIN,
      });
      // STAGING-SEED part 2 (review I1): each pool names itself, so a grant can reach one pool by tag (deploy-access.ts
      // WallUserPassword: staging's staff pool only). UserPoolTags: "Update requires: No interruption" (CloudFormation's
      // AWS::Cognito::UserPool reference, read 12 Dec 2026)
      Tags.of(p).add("xr:pool", name);
      if (passkeys(staff)) (p.node.defaultChild as cognito.CfnUserPool).webAuthnFactorConfiguration = "MULTI_FACTOR_WITH_USER_VERIFICATION"; // no L2 property in aws-cdk-lib 2.275.0
      // PF-4bs (Lead 23, 24 Nov): a staff member signs in only on our page, through our API's admin password flow (AWS:
      // "Server-side username-password authentication"), so the one-session rule, the limits and the audit at our door
      // cannot be gone around with the public client id. R1.5 PF-4bp-stg (below) changes that where passkeys are: the
      // separate SRP and plain password flows stay off, but USER_AUTH itself offers a password (and SRP) first factor, so
      // there the public id can sign in at Cognito around our door. The clients' pool is PF-4p's: unchanged. No hosted UI.
      p.addClient("App", { generateSecret: false, preventUserExistenceErrors: true, disableOAuth: true,
        // R1.5 PF-4bp-stg (staging 10 Dec, StartWebAuthnRegistration → WebAuthnNotEnabledException on this client's access
        // token, correlationId 5574b746): Cognito's passkey calls are refused on a token from a client without choice-based
        // sign-in (Lead 97's reading; AWS's pages not read, the staging walk is the proof), so where the pool takes passkeys
        // (a domain, staging and production) this client also allows USER_AUTH. What still holds: a password needs the app
        // code too (MFA required) and a passkey counts only with user verification; the 15-minute challenge; on the token's
        // first call our API's active-person, firm-lock and one-session checks and the sign-in audit line
        // (identity/service.ts authenticate). What a sign-in made at Cognito directly skips: our door's limits, its refusal
        // audit lines and its same-answer refusals (Cognito's own lockout applies). Reverses PF-4bs's "goes around nothing"
        // and P-934's secret-only passkey door: the tech lead's acceptance is asked on the PR. No domain: unchanged.
        ...(staff ? { authFlows: { adminUserPassword: true, ...(passkeys(staff) ? { user: true } : {}) }, authSessionValidity: Duration.minutes(CHALLENGE_MINUTES) } : { authFlows: { userSrp: true } }),
        ...(name === "staff" ? { refreshTokenValidity: Duration.days(STAFF_REFRESH_DAYS) } : {}) });   // PF-4br part 2: the firm staff pool only
      // PF-4bp part 2 (concept screens/PF-4bp r2.1 §5, question 1; P-934, Lead 39 on #5293): passkey sign-in is Cognito's
      // choice-based flow (USER_AUTH, PREFERRED_CHALLENGE WEB_AUTHN). Our server's passkey door uses a second client,
      // `Passkey`, with a client secret (since R1.5 PF-4bp-stg the App client also allows USER_AUTH, so the secret no longer
      // keeps a direct Cognito sign-in out; it still binds this door's tokens to our server): only our server, holding the
      // secret, can compute SECRET_HASH ("Add a SECRET_HASH parameter if your app client
      // has a client secret", SDK 3.1161.0 AdminInitiateAuthRequest.AuthParameters). Flows exactly USER_AUTH and refresh, no
      // existence errors, the same 15-minute challenge, no OAuth. Only where the pool takes passkeys (a domain). Its secret
      // is xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET, supplied at deploy (deploy/RUNBOOK-secrets.md); until then the
      // loader reads the placeholder as unset and only the passkey door answers 503 (concept m4).
      if (passkeys(staff)) p.addClient("Passkey", { userPoolClientName: `xr-${stage}-${name}-passkey`, generateSecret: true, preventUserExistenceErrors: true, disableOAuth: true,
        authFlows: { user: true }, authSessionValidity: Duration.minutes(CHALLENGE_MINUTES),
        ...(name === "staff" ? { refreshTokenValidity: Duration.days(STAFF_REFRESH_DAYS) } : {}) });   // PF-4br part 2 (Lead 45 on #5530): one session rule, one refresh life
      return p;
    };
    const pools = { staff: pool("staff", true), "own-staff": pool("own-staff", true), clients: pool("clients", false) };
    const staffClient = pools.staff.node.findChild("App") as cognito.UserPoolClient;
    const ownStaffClient = pools["own-staff"].node.findChild("App") as cognito.UserPoolClient;
    const passkeyClient = passkeys(true) ? pools.staff.node.findChild("Passkey") as cognito.UserPoolClient : null;
    if (passkeyClient) appSecrets.PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET = secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET");

    // --- the service's task: settings explicit, secrets by reference
    this.task = new ecs.FargateTaskDefinition(this, "Task", { cpu: 1024, memoryLimitMiB: 2048, runtimePlatform: { cpuArchitecture: ecs.CpuArchitecture.X86_64, operatingSystemFamily: ecs.OperatingSystemFamily.LINUX } }); // Sample sizes
    this.task.addContainer("studio", {
      image,
      portMappings: [{ containerPort: CONTAINER_PORT }],
      environment: {
        PLATFORM_ENVIRONMENT: platformEnv, // rev 16.5: explicit, never defaulted
        // STUDIO_WORKSPACE_KEY is not set here, so the task's workspace is named "demo" (api/src/core.ts WORKSPACE_KEY). The name
        // opens no demo control: off local every /api/demo/* route answers 404 by PLATFORM_ENVIRONMENT (api/src/demo-off.ts,
        // DEMO-OFF, Lead 43 on #5518). Setting it to another name later changes which content may release (P-240), not that.
        PLATFORM_IDENTITY: "cognito",
        PLATFORM_COGNITO_USER_POOL_ID: pools.staff.userPoolId,
        PLATFORM_COGNITO_CLIENT_ID: staffClient.userPoolClientId,
        ...(passkeyClient ? { PLATFORM_COGNITO_PASSKEY_CLIENT_ID: passkeyClient.userPoolClientId } : {}), // PF-4bp part 2: public, a plain setting
        // STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): our own staff sign in on their own pool (PF-4s), never
        // the firm staff's; two-step required there (P-567, the pool above). Staging only: production keeps no sign-in
        // for our staff until the tech lead names it (the production hold, STATE). The staging reset runs this same
        // task definition (tools/staging-reset-task.sh), so it carries these too. Pool and client ids are public.
        ...(SYSTEM_IDENTITY_STAGES.includes(stage) ? { ...SYSTEM_IDENTITY_SETTING, PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: pools["own-staff"].userPoolId, PLATFORM_SYSTEM_COGNITO_CLIENT_ID: ownStaffClient.userPoolClientId } : {}),
        PLATFORM_SES_REGION: region,
        PLATFORM_SES_SENDER: sender, // SES-SENDER (R1.1): not a secret; the loader refuses test or production without it
        ...(GOOGLE_CLIENT_ID[stage] ? { PLATFORM_GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID[stage]! } : {}), // R1.43 part 0: public, a plain setting
        // PF-F1c: the cloud FilesPort (api/src/platform/files/choose.ts): the documents bucket, the data key, this region
        PLATFORM_FILES: "s3", PLATFORM_FILES_BUCKET: props.files.bucketName, PLATFORM_FILES_KMS_KEY_ID: key.keyArn, PLATFORM_FILES_REGION: region,
        ...(noDomain ? {} : { PLATFORM_ADDRESS_SUFFIX: domain }), // PF-8b F2b: firm addresses under this stack's zone (F3: no-domain mode sets the load balancer's name below)
        // PF-8pu: the https origin staff emails link to (api/src/platform/identity/session/links.ts refuses every invitation and
        // set-password link without it outside a local copy); app.<domain> answers through the wildcard record below. Edge and
        // no-domain modes set the distribution's or the load balancer's name below. Always https.
        ...(noDomain ? {} : { STUDIO_PUBLIC_URL: `https://app.${domain}` }),
      },
      secrets: Object.fromEntries(Object.entries(appSecrets).map(([n, s]) => [n, ecs.Secret.fromSecretsManager(s)])),
      readonlyRootFilesystem: false, // the image writes var/ (PF-7)
      logging: ecs.LogDrivers.awsLogs({ logGroup: props.appLogs, streamPrefix: "studio" }), // PF-8b F1: to PF-23c's group
    });
    repository.grantPull(this.task.obtainExecutionRole());
    // PF-F1c: the task reads and writes keys with a folder (`*/*`; that the folder is the firm id, `<firm id>/<key>`, is the
    // adapter's rule, AG-9-17, not IAM's) and nothing else in the bucket: no delete
    // (a deleted file is a tombstone put, PF-Fd), no other bucket. ListBucket gives a missing key 404, not 403, and serves
    // usedBytes' per-firm listing. The data key only through S3 in this region.
    const taskRole = this.task.taskRole;
    // PF-F3 follow-up (GuardDuty, R1.66): s3:GetObjectTagging on the same firm keys only, so the scan job reads GuardDuty's
    // scan tag (GuardDutyMalwareScanStatus); never PutObjectTagging (only GuardDuty's own role writes the tag, PF-F3g).
    taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ["s3:GetObject", "s3:GetObjectTagging", "s3:PutObject"], resources: [props.files.arnForObjects("*/*")] }));
    taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ["s3:ListBucket"], resources: [props.files.bucketArn] }));
    taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ["kms:GenerateDataKey", "kms:Decrypt"], resources: [key.keyArn], conditions: { StringEquals: { "kms:ViaService": `s3.${region}.amazonaws.com` } } }));
    // PF-4bs: the firm staff pool's sign-in grant (never the clients pool). Never own-staff, with one exception
    // (SA7-AUTH-STG1, the tech lead, Lead 4 on #7282, 15 Dec): where SYSTEM_IDENTITY_STAGES names the stage (staging only,
    // never production), our own staff's sign-in door needs AdminInitiateAuth and AdminRespondToAuthChallenge on the
    // own-staff pool, without which it answers 503; exactly those two actions, on that one pool's ARN, as its own statement.
    taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: [...SIGN_IN_ACTIONS], resources: [pools.staff.userPoolArn] }));
    if (SYSTEM_IDENTITY_STAGES.includes(stage)) taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: [...SYSTEM_SIGN_IN_ACTIONS], resources: [pools["own-staff"].userPoolArn] }));
    // AUD-2c: the bucket's name (not a secret) and region for AUD-2's adapter, and the archive's exact grants
    // AUD-2s (R1.97): an archive kept in days (staging's stagingRetentionDays) caps every put's keep-until date at that
    // many days (PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS), so staging never locks test lines for 7 years (Lead 61 on #1875);
    // production's archive is kept in years and gets no cap (the app keeps ARCHIVE_YEARS)
    if (props.archive) {
      this.task.defaultContainer!.addEnvironment("PLATFORM_AUDIT_ARCHIVE_BUCKET", props.archive.bucket.bucketName);
      this.task.defaultContainer!.addEnvironment("PLATFORM_AUDIT_ARCHIVE_REGION", region);
      if ("days" in props.archive.retention) this.task.defaultContainer!.addEnvironment("PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS", String(props.archive.retention.days));
      props.archive.grantArchiveWrite(taskRole);
    }

    // --- the migration task: the owner's address only, the same image, `prisma migrate deploy`
    this.migration = new ecs.FargateTaskDefinition(this, "Migrate", { cpu: 512, memoryLimitMiB: 1024 }); // Sample sizes
    this.migration.addContainer("migrate", {
      image,
      command: ["./node_modules/.bin/prisma", "migrate", "deploy"],
      environment: { PLATFORM_ENVIRONMENT: platformEnv },
      secrets: { DATABASE_URL: ecs.Secret.fromSecretsManager(ownerUrl) },
      logging: ecs.LogDrivers.awsLogs({ logGroup: props.appLogs, streamPrefix: "migrate" }), // PF-8b F1
    });
    repository.grantPull(this.migration.obtainExecutionRole());

    // --- mail: SES with DKIM, SPF on a MAIL FROM subdomain, DMARC (Sample policy). No-domain mode: none (no mail sent)
    const zone = noDomain ? undefined : new route53.PublicHostedZone(this, "Zone", { zoneName: domain, comment: `Expat Ready ${stage}: firm addresses <firm>.${domain} (PF-25)` });
    if (zone) {
      const identity = new ses.EmailIdentity(this, "Mail", {
        identity: ses.Identity.publicHostedZone(zone),
        dkimSigning: true,
        // STAGING-DKIM-UNBLOCK: no key length in the template (no DkimSigningAttributes). SES Easy DKIM defaults to 2048 bits and
        // refuses a "change" to the length already set (400, every deploy rolled back after PL-4 pinned it); the check refuses
        // any explicit length other than 2048, and RUNBOOK-deploy §2 proves the live identity reads RSA_2048_BIT twice
        dkimIdentity: ses.DkimIdentity.easyDkim(),
        mailFromDomain: `mail.${domain}`,
      });
      new route53.TxtRecord(this, "Dmarc", { zone: zone, recordName: `_dmarc.${domain}`, values: ["v=DMARC1; p=none; adkim=s; aspf=r"] }); // Sample: monitor first; SPF relaxed (MAIL FROM is mail.<domain>), DKIM strict
      identity.grantSendEmail(this.task.taskRole);
    } else {
      // SES-SENDER (R1.1): no domain identity here; the task may send only as the one address the deploy named, which SES
      // verified by hand (PF-4bv). No other identity, no other SES action. SIGNUP-NO-EMAIL: with xr:sesIdentity, also that
      // sender's own domain identity (verified outside the stack): SES authorises an address it has not verified on its
      // domain's identity (Unconfirmed: AWS's SES identity docs; both are granted so either reading works).
      const identityArn = (name: string) => Stack.of(this).formatArn({ service: "ses", resource: "identity", resourceName: name });
      this.task.taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: [...SES_SEND_ACTIONS], resources: [identityArn(sender), ...(sesIdentity ? [identityArn(sesIdentity)] : [])] }));
    }

    // --- network: load balancer in the public subnets, tasks in the app subnets, the database reachable from both tasks
    const albSg = new ec2.SecurityGroup(this, "LbSg", { vpc, allowAllOutbound: false, description: edge ? "load balancer: CloudFront origin-facing addresses on 80 only (PF-8cf)" : "load balancer: 443 and 80 (redirect) in" });
    if (edge) albSg.addIngressRule(ec2.Peer.prefixList(props.cfPrefixList!), ec2.Port.tcp(80), "CloudFront origin-facing only");
    else {
      albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), "HTTPS");
      albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), "HTTP, answered with a redirect only");
    }
    const svcSg = new ec2.SecurityGroup(this, "ServiceSg", { vpc, description: "studio tasks: the load balancer only" });
    svcSg.addIngressRule(albSg, ec2.Port.tcp(CONTAINER_PORT), "from the load balancer");
    albSg.addEgressRule(svcSg, ec2.Port.tcp(CONTAINER_PORT), "to the tasks");
    const migrateSg = new ec2.SecurityGroup(this, "MigrateSg", { vpc, description: "migration task: no inbound" });
    props.database.connections.allowDefaultPortFrom(svcSg, "studio tasks");
    props.database.connections.allowDefaultPortFrom(migrateSg, "migration task");
    new CfnOutput(this, "MigrateSecurityGroup", { value: migrateSg.securityGroupId });
    new CfnOutput(this, "AppSubnets", { value: vpc.selectSubnets({ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }).subnetIds.join(",") });

    this.service = new ecs.FargateService(this, "Service", {
      cluster: new ecs.Cluster(this, "Cluster", { vpc, containerInsightsV2: ecs.ContainerInsights.ENABLED }),
      taskDefinition: this.task,
      desiredCount: tasks, // F3: 0 for a first deploy before the secrets hold values; staging may run 1; else 2
      minHealthyPercent: 100, // Sample: never below the desired count during a deploy (2; staging may run 1)
      maxHealthyPercent: 200,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [svcSg],
      assignPublicIp: false,
      circuitBreaker: { enable: true, rollback: true }, // PF-8c proves the rollback in the account
    });

    // PF-8b F3: no domain → the self-signed certificate the deploy imported (xr:certArn, checked above); edge mode: none
    // (CloudFront serves its own). Made before the load balancer, so a domain template stays byte for byte as before.
    const certificate = edge ? undefined : zone
      ? new acm.Certificate(this, "Wildcard", { domainName: `*.${domain}`, validation: acm.CertificateValidation.fromDns(zone) })
      : acm.Certificate.fromCertificateArn(this, "Imported", props.certArn!);
    const loadBalancer = new elbv2.ApplicationLoadBalancer(this, "Lb", {
      vpc, internetFacing: true, securityGroup: albSg, vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC }, dropInvalidHeaderFields: true,
      // F3: a fixed lower-case name, so the AWS host name is lower case, as PLATFORM_ADDRESS_SUFFIX requires (the loader refuses capitals)
      ...(noDomain ? { loadBalancerName: `xr-${stage}-app` } : {}),
      // PF-8cf: stated, as the origin's keep-alive is held below it; X-Forwarded-For appended (the edge's address after the
      // viewer's), never preserved as the viewer sent it, with no client port: part 2 reads the second-to-last hop
      ...(edge ? { idleTimeout: Duration.seconds(LB_IDLE_SECONDS), xffHeaderProcessingMode: elbv2.XffHeaderProcessingMode.APPEND } : {}),
    });
    const targetProps = {
      port: CONTAINER_PORT, protocol: elbv2.ApplicationProtocol.HTTP, targets: [this.service],
      healthCheck: { path: "/api/health/live", healthyHttpCodes: "200", interval: Duration.seconds(15) }, // Sample timings
      deregistrationDelay: Duration.seconds(30),
    };
    if (edge) {
      loadBalancer.setAttribute("routing.http.xff_client_port.enabled", "false"); // written out: CDK leaves preserveXffClientPort=false unwritten
      // PF-8cf: port 80 only, reached only from CloudFront (the security group above); a request forwards to the tasks
      // only with this distribution's origin header and a viewer on TLS 1.2 or newer; an older viewer gets 426; anything
      // else (another account's distribution) the fixed 403
      const http = loadBalancer.addListener("Http", { port: 80, open: false, defaultAction: elbv2.ListenerAction.fixedResponse(403, { contentType: "text/plain", messageBody: "Not through ExpatReady's address" }) });
      const fromUs = elbv2.ListenerCondition.httpHeader(ORIGIN_HEADER, [originSecret()]);
      http.addTargets("Studio", { ...targetProps, priority: 1, conditions: [fromUs, elbv2.ListenerCondition.httpHeader(VIEWER_TLS_HEADER, VIEWER_TLS_OK)] });
      http.addAction("OldTls", { priority: 2, conditions: [fromUs], action: elbv2.ListenerAction.fixedResponse(426, { contentType: "text/plain", messageBody: "Your browser's connection is too old; update it" }) });
      const { distribution } = new Edge(this, "Edge", { stage, loadBalancer, webAclArn: props.webAclArn! });
      // the app's host is the distribution's AWS name (lower case, as the loader requires); firm addresses wait for the domain (R1.24)
      this.task.defaultContainer!.addEnvironment("PLATFORM_ADDRESS_SUFFIX", distribution.distributionDomainName);
      this.task.defaultContainer!.addEnvironment("STUDIO_PUBLIC_URL", `https://${distribution.distributionDomainName}`); // PF-8pu
      this.task.defaultContainer!.addEnvironment("PLATFORM_EDGE", EDGE);
      new CfnOutput(this, "EdgeAddress", { value: distribution.distributionDomainName, description: "Edge mode: the app at https://<this> (CloudFront's certificate)" });
      this.socialSignIn(stage, pools.staff, `https://${distribution.distributionDomainName}`, secret, (name) => new sm.Secret(this, `Secret${name}`, {
        secretName: `xr/${stage}/${name}`,
        description: `Expat Ready ${stage}: ${name}, the key the social sign-in code step is derived from (random, made by Secrets Manager)`,
        generateSecretString: { passwordLength: 48, excludePunctuation: true, includeSpace: false },
        encryptionKey: key, removalPolicy: RemovalPolicy.RETAIN,
      }));
      return;
    }
    const https = loadBalancer.addListener("Https", { port: 443, protocol: elbv2.ApplicationProtocol.HTTPS, certificates: [certificate!], sslPolicy: elbv2.SslPolicy.RECOMMENDED_TLS, open: false });
    https.addTargets("Studio", targetProps);
    loadBalancer.addListener("Http", { port: 80, open: false, defaultAction: elbv2.ListenerAction.redirect({ protocol: "HTTPS", port: "443", permanent: true }) });

    if (!zone) {
      // F3: the app's host is the load balancer's AWS name (one setting, as F2b); firm addresses wait for the real domain (R1.24)
      this.task.defaultContainer!.addEnvironment("PLATFORM_ADDRESS_SUFFIX", loadBalancer.loadBalancerDnsName);
      this.task.defaultContainer!.addEnvironment("STUDIO_PUBLIC_URL", `https://${loadBalancer.loadBalancerDnsName}`); // PF-8pu
      new CfnOutput(this, "LoadBalancerHost", { value: loadBalancer.loadBalancerDnsName, description: "No-domain mode: the app at https://<this> (self-signed certificate)" });
      return;
    }
    new route53.ARecord(this, "Firms", { zone: zone, recordName: `*.${domain}`, target: route53.RecordTarget.fromAlias(new targets.LoadBalancerTarget(loadBalancer)) });
    // Delegation: these name servers go at the parent (the registrar for production, `base`'s zone for staging; README).
    new CfnOutput(this, "NameServers", { value: Fn.join(",", zone.hostedZoneNameServers!), description: `NS records for ${domain} at its parent` });
  }

  /** SOCIAL-SIGN-IN: the staff pool's domain, its Google (and named Microsoft) provider, and the Social client, with the
   *  service's settings and the two extra actions. Nothing is built without a Google sign-in client id for the stage. */
  private socialSignIn(stage: Stage, pool: cognito.UserPool, base: string, secret: (name: string) => sm.Secret, random: (name: string) => sm.Secret) {
    const googleId = (this.node.tryGetContext(`xr:googleSignIn:${stage}`) as string | undefined) ?? GOOGLE_SIGNIN_CLIENT_ID[stage];
    if (googleId === null || googleId === undefined || googleId === "off") return; // "off": the rollback, `-c xr:googleSignIn:<stage>=off`
    if (!GOOGLE_SIGNIN_CLIENT_PATTERN.test(googleId)) throw new Error(`xr:googleSignIn:${stage} must be a Google OAuth client id (<digits>-<letters and digits>.apps.googleusercontent.com)`);
    const tenant = this.node.tryGetContext(`xr:entraTenant:${stage}`) as string | undefined, entraId = this.node.tryGetContext(`xr:entraClientId:${stage}`) as string | undefined;
    if ((tenant === undefined) !== (entraId === undefined)) throw new Error(`Microsoft sign-in needs both -c xr:entraTenant:${stage} and -c xr:entraClientId:${stage}, or neither`);
    if (tenant !== undefined && !(GUID_PATTERN.test(tenant) && GUID_PATTERN.test(entraId!))) throw new Error(`xr:entraTenant:${stage} and xr:entraClientId:${stage} must be lower-case GUIDs`);
    const domain = pool.addDomain("SignInDomain", { cognitoDomain: { domainPrefix: socialDomainPrefix(stage) } });
    const google = new cognito.UserPoolIdentityProviderGoogle(this, "GoogleSignIn", {
      userPool: pool, clientId: googleId, clientSecretValue: SecretValue.secretsManager(googleSignInSecretName(stage)),
      scopes: ["openid", "email", "profile"],
      attributeMapping: { email: cognito.ProviderAttribute.GOOGLE_EMAIL, emailVerified: cognito.ProviderAttribute.GOOGLE_EMAIL_VERIFIED, givenName: cognito.ProviderAttribute.GOOGLE_GIVEN_NAME, familyName: cognito.ProviderAttribute.GOOGLE_FAMILY_NAME },
    });
    // OIDC takes a string in 2.278.0: still a dynamic reference, resolved by CloudFormation, never a value.
    const entraRef = tenant === undefined ? "" : SecretValue.secretsManager(microsoftSignInSecretName(stage)).unsafeUnwrap();
    const microsoft = tenant === undefined ? null : new cognito.UserPoolIdentityProviderOidc(this, "MicrosoftSignIn", {
      userPool: pool, name: MICROSOFT_PROVIDER, clientId: entraId!, clientSecret: entraRef,
      issuerUrl: `https://login.microsoftonline.com/${tenant}/v2.0`, scopes: ["openid", "email", "profile"],
      attributeRequestMethod: cognito.OidcAttributeRequestMethod.GET,
      attributeMapping: { email: cognito.ProviderAttribute.other("email"), emailVerified: cognito.ProviderAttribute.other("xms_edov") },
    });
    const client = pool.addClient("Social", {
      userPoolClientName: `xr-${stage}-staff-social`, generateSecret: true, preventUserExistenceErrors: true,
      oAuth: { flows: { authorizationCodeGrant: true }, scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: [`${base}${SOCIAL_CALLBACK_PATH}`], logoutUrls: [`${base}${SOCIAL_SIGN_OUT_PATH}`] },
      supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.GOOGLE, ...(microsoft ? [cognito.UserPoolClientIdentityProvider.custom(MICROSOFT_PROVIDER)] : [])],
      refreshTokenValidity: Duration.days(STAFF_REFRESH_DAYS), // PF-4br part 2: one refresh life on the firm staff pool
    });
    // CDK writes no ExplicitAuthFlows for an empty set, and Cognito then turns on SRP and custom sign-in: refresh only, written out
    (client.node.defaultChild as cognito.CfnUserPoolClient).explicitAuthFlows = ["ALLOW_REFRESH_TOKEN_AUTH"];
    client.node.addDependency(google); if (microsoft) client.node.addDependency(microsoft);
    const c = this.task.defaultContainer!;
    c.addEnvironment("PLATFORM_COGNITO_SOCIAL_CLIENT_ID", client.userPoolClientId);
    c.addEnvironment("PLATFORM_COGNITO_DOMAIN", domain.baseUrl()); // https://<prefix>.auth.ca-central-1.amazoncognito.com: public, a plain setting
    c.addEnvironment("PLATFORM_SOCIAL_PROVIDERS", microsoft ? "google,microsoft" : "google");
    c.addSecret(SOCIAL_SECRET_NAME, ecs.Secret.fromSecretsManager(secret(SOCIAL_SECRET_NAME)));
    // The authenticator code kept after social sign-in (Cognito asks federated users for no second factor): each person's
    // code secret is derived from this key, so it needs no table and no deploy step. Rotating it re-enrols everyone's code.
    c.addSecret(SOCIAL_CODE_KEY, ecs.Secret.fromSecretsManager(random(SOCIAL_CODE_KEY)));
    this.task.taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ actions: [...SOCIAL_SIGN_IN_ACTIONS], resources: [pool.userPoolArn] }));
  }
}
