// AWS-WAF (vendor audit item 2; PF-8cf named WAF as a later row): AWS WAF in front of the edge mode's CloudFront
// distribution. Two stacks per stage, built only in edge mode (`-c xr:edge=cloudfront`):
//  * `xr-<stage>-waf-logs` (ca-central-1): the WAF log bucket, in the home region like every log of the stage (the lines
//    name viewers' addresses: personal data, SA-8-30).
//  * `xr-<stage>-waf` (us-east-1): the web ACL and its logging. A CloudFront web ACL must be made in us-east-1 (aws-cdk-lib
//    2.278.0, CfnWebACL `scope`: "For `CLOUDFRONT`, you must create your WAFv2 resources in the US East (N. Virginia)
//    Region, `us-east-1`."); checks.ts REGION_ALLOW lets that stack hold these two types only. LegacyStackSynthesizer, as
//    proof/audit-archive-proof.ts: deployed with the CLI's own credentials, so us-east-1 needs no CDK bootstrap (no
//    staging bucket or image repository outside Canada).
// The distribution takes the web ACL's ARN as `-c xr:webAclArn:<stage>=<the WebAclArn output>` (lib/edge.ts), read once after the
// WAF stack's deploy, like xr:cfPrefixList: synth needs no account and no cross-region lookup. Order and why: README.
//
// Rules, in order (the first match that allows or blocks ends the evaluation; a count goes on):
//  1. xr-sign-in-rate: per viewer address, the sign-in doors (SIGN_IN_PATHS) over SIGN_IN_LIMIT in WINDOW_SECONDS → block (count in count mode).
//  2. xr-hooks-rate: per viewer address, /api/hooks/* over HOOKS_LIMIT → COUNT ONLY, in both modes. Stripe's webhooks
//     arrive there and must never be blocked: the row allows "that rule counts, or allows Stripe's published IP list".
//     Stripe's list (stripe.com/files/ips, docs.stripe.com/ips) was not reached from this lane (the proxy refuses both
//     hosts; Lead 8: no new environment), so the rule counts. Switching it to block with Stripe's list allowed is a
//     later row once the list is read and cited.
//  3–5. AWS's managed groups: core rule set, known bad inputs, IP reputation; each scoped to every path but /api/hooks/*
//     (a webhook body is the sender's, not a person's form: the core set's body rules would read Stripe's JSON).
//     The core set's SizeRestrictions_BODY counts, never blocks: tus uploads and document uploads send large bodies.
// Mode (`-c xr:wafMode:<stage>`, required, no default: review F-2): `count` (first, one week on staging, the row) or
// `block`. Without it the stage's WAF and home stacks are not built, so a deploy that forgets it stops, never downgrades.
// Sampled requests are OFF (review F-1): AWS keeps sampled requests whole in the ACL's region, and "any field redaction
// that you specify in your logging configuration doesn't affect sampling" (aws-cdk-lib 2.278.0, VisibilityConfig
// `sampledRequestsEnabled`): with it on, viewers' addresses and session headers would sit in us-east-1. Metrics (counts
// only) stay on.
// Limits are Sample values (not from an official source): the WAF log of the count week sets the real ones.
import { CfnOutput, LegacyStackSynthesizer, Stack, Aws, Duration, RemovalPolicy, aws_iam as iam, aws_s3 as s3, aws_wafv2 as wafv2, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";

export type Stage = "staging" | "production";
export type WafMode = "count" | "block";
export const WAF_MODES: WafMode[] = ["count", "block"];
export const WAF_REGION = "us-east-1";
export const WAF_STACK_TYPES = ["AWS::WAFv2::WebACL", "AWS::WAFv2::LoggingConfiguration"];
export const webAclName = (stage: Stage) => `xr-${stage}-edge`;
/** The web ACL's ARN as CloudFront takes it (aws-cdk-lib 2.278.0, Distribution `webAclId`: "use the ACL ARN, for example
 *  arn:aws:wafv2:us-east-1:123456789012:global/webacl/ExampleWebACL/473e64fd-..."), this stage's ACL name only. */
export const webAclArnPattern = (stage: Stage) => new RegExp(`^arn:aws:wafv2:us-east-1:\\d{12}:global/webacl/${webAclName(stage)}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`);
/** The WAF log bucket's name: AWS WAF needs the `aws-waf-logs-` prefix (aws-cdk-lib 2.278.0, CfnLoggingConfiguration:
 *  "The name that you give the destination must start with `aws-waf-logs-`"); the account makes it unique. */
export const WAF_LOG_PREFIX = "aws-waf-logs-";
export const wafLogBucketName = (stage: Stage) => `${WAF_LOG_PREFIX}xr-${stage}-${Aws.ACCOUNT_ID}`;
/** The sign-in doors, by prefix: every route the API marks @StaffSignIn, @PortalSignIn or @SystemSignIn (no session yet:
 *  staff password, code, passkey and callback; the client portal's password, forgot-password and invitation doors; our
 *  staff's invitations; and the staff invitation link `/api/public/invitations/:token[/accept]`, marked @OpenRead, review
 *  R2-3) sits under one of these. test/waf.test.ts reads the API's routes and fails on a door outside them.
 *  Staff session refresh and end sit under the first too (Sample limit; the count week shows whether a shared office
 *  address needs a higher one). */
export const SIGN_IN_PATHS = ["/api/platform/session/", "/api/portal/session/", "/api/portal/password/", "/api/portal/invitations/", "/api/system/session/", "/api/system/invites/", "/api/public/invitations/"];
export const HOOKS_PATH = "/api/hooks/";
/** Sample: requests per viewer address per window. Valid windows are 60, 120, 300 and 600 seconds (aws-cdk-lib 2.278.0,
 *  RateBasedStatement `evaluationWindowSec`). */
export const WINDOW_SECONDS = 300;
export const SIGN_IN_LIMIT = 100;
export const HOOKS_LIMIT = 300;
export const MANAGED_GROUPS = ["AWSManagedRulesCommonRuleSet", "AWSManagedRulesKnownBadInputsRuleSet", "AWSManagedRulesAmazonIpReputationList"];
/** The core set's rules that only count: uploads (tus chunks, documents) are large bodies. */
export const COUNTED_CORE_RULES = ["SizeRestrictions_BODY"];
/** Never written to the WAF log: every request header that carries a credential (review R1-1): the bearer token, the
 *  cookies, the staff session (web/src/lib/api.ts), our staff's support session (platform/support-session), our staff's Studio session (IJ-4, api/src/core.ts SYSTEM_SESSION), and an API
 *  key header (the app only sends one, to BoldSign; redacted should a caller ever send one to us). */
export const REDACTED_HEADERS = ["authorization", "cookie", "x-staff-session", "x-support-session", "x-system-session", "x-api-key"];

const startsWith = (path: string): wafv2.CfnWebACL.StatementProperty => ({
  byteMatchStatement: { fieldToMatch: { uriPath: {} }, positionalConstraint: "STARTS_WITH", searchString: path, textTransformations: [{ priority: 0, type: "LOWERCASE" }] },
});
const visibility = (name: string): wafv2.CfnWebACL.VisibilityConfigProperty => ({ cloudWatchMetricsEnabled: true, metricName: name, sampledRequestsEnabled: false });

/** The ca-central-1 stack holding the WAF log bucket: lines kept EDGE_LOG_DAYS (90, as CloudFront's), S3's own key,
 *  owner-enforced (no ACLs), plain HTTP refused. WAF's log delivery writes with the policy below (written here so
 *  CloudFormation owns the whole policy; AWS WAF would otherwise add one itself, aws-cdk-lib 2.278.0
 *  CfnLoggingConfiguration: "For an Amazon S3 bucket, AWS WAF creates a bucket policy"). The grant's exact shape
 *  (delivery.logs.amazonaws.com, the bucket-owner-full-control ACL condition, AWSLogs/<account>/ prefix) is
 *  Unconfirmed: AWS's WAF logging page was not reachable from this lane. */
export class WafLogsStack extends Stack {
  readonly bucket: s3.Bucket;
  constructor(scope: Construct, id: string, props: StackProps & { stage: Stage; logDays: number; abortDays: number }) {
    super(scope, id, { ...props, env: { region: "ca-central-1" }, description: `Expat Ready ${props.stage}: the AWS WAF log bucket (AWS-WAF)` });
    this.bucket = new s3.Bucket(this, "WafLogs", {
      bucketName: wafLogBucketName(props.stage),
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ id: "waf-logs", expiration: Duration.days(props.logDays), abortIncompleteMultipartUploadAfter: Duration.days(props.abortDays) }],
    });
    const delivery = new iam.ServicePrincipal("delivery.logs.amazonaws.com");
    const fromThisAccount = { StringEquals: { "aws:SourceAccount": Aws.ACCOUNT_ID } };
    this.bucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "WafLogDeliveryWrite", principals: [delivery], actions: ["s3:PutObject"], resources: [this.bucket.arnForObjects(`AWSLogs/${Aws.ACCOUNT_ID}/*`)],
      conditions: { StringEquals: { "aws:SourceAccount": Aws.ACCOUNT_ID, "s3:x-amz-acl": "bucket-owner-full-control" } },
    }));
    this.bucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "WafLogDeliveryAclCheck", principals: [delivery], actions: ["s3:GetBucketAcl"], resources: [this.bucket.bucketArn], conditions: fromThisAccount,
    }));
  }
}

/** The us-east-1 stack: the stage's web ACL (scope CLOUDFRONT) and its logging to the ca-central-1 bucket. */
export class WafStack extends Stack {
  readonly webAcl: wafv2.CfnWebACL;
  constructor(scope: Construct, id: string, props: StackProps & { stage: Stage; mode: WafMode }) {
    super(scope, id, { ...props, env: { region: WAF_REGION }, synthesizer: new LegacyStackSynthesizer(), description: `Expat Ready ${props.stage}: AWS WAF on the CloudFront distribution (AWS-WAF), ${props.mode} mode` });
    const { stage, mode } = props;
    if (!WAF_MODES.includes(mode)) throw new Error(`xr:wafMode:${stage} must be one of ${WAF_MODES.join(", ")}`);
    const blockOrCount = mode === "block" ? { block: {} } : { count: {} };
    const notHooks: wafv2.CfnWebACL.StatementProperty = { notStatement: { statement: startsWith(HOOKS_PATH) } };
    const managed = (name: string, priority: number): wafv2.CfnWebACL.RuleProperty => ({
      name: `aws-${name}`, priority,
      overrideAction: mode === "block" ? { none: {} } : { count: {} },
      statement: { managedRuleGroupStatement: {
        vendorName: "AWS", name, scopeDownStatement: notHooks,
        ...(name === "AWSManagedRulesCommonRuleSet" ? { ruleActionOverrides: COUNTED_CORE_RULES.map((r) => ({ name: r, actionToUse: { count: {} } })) } : {}),
      } },
      visibilityConfig: visibility(`xr-${stage}-${name}`),
    });
    this.webAcl = new wafv2.CfnWebACL(this, "WebAcl", {
      name: webAclName(stage), scope: "CLOUDFRONT", defaultAction: { allow: {} },
      description: `Expat Ready ${stage} edge - AWS managed groups, sign-in and webhook rate rules, ${mode} mode`,
      visibilityConfig: visibility(`xr-${stage}-edge`),
      rules: [
        { name: "xr-sign-in-rate", priority: 0, action: blockOrCount, visibilityConfig: visibility(`xr-${stage}-sign-in-rate`),
          statement: { rateBasedStatement: { limit: SIGN_IN_LIMIT, evaluationWindowSec: WINDOW_SECONDS, aggregateKeyType: "IP",
            scopeDownStatement: { orStatement: { statements: SIGN_IN_PATHS.map(startsWith) } } } } },
        { name: "xr-hooks-rate", priority: 1, action: { count: {} }, visibilityConfig: visibility(`xr-${stage}-hooks-rate`),
          statement: { rateBasedStatement: { limit: HOOKS_LIMIT, evaluationWindowSec: WINDOW_SECONDS, aggregateKeyType: "IP", scopeDownStatement: startsWith(HOOKS_PATH) } } },
        ...MANAGED_GROUPS.map((g, i) => managed(g, 2 + i)),
      ],
    });
    this.webAcl.overrideLogicalId("WebAcl");
    const logging = new wafv2.CfnLoggingConfiguration(this, "WebAclLogging", {
      resourceArn: this.webAcl.attrArn,
      logDestinationConfigs: [`arn:aws:s3:::${wafLogBucketName(stage)}`],
      redactedFields: REDACTED_HEADERS.map((name) => ({ singleHeader: { Name: name } })),
    });
    logging.overrideLogicalId("WebAclLogging");
    new CfnOutput(this, "WebAclArn", { value: this.webAcl.attrArn, description: "Give it to the home stack as -c xr:webAclArn:<stage>=<this> (README, AWS WAF)" });
  }
}
