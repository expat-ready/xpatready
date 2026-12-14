// PF-8cf part 1 (R1.1; founder A556, as the tech lead relays it: no DNS, AWS's own address; A565 approved the row): edge
// mode, `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id>`. CloudFront serves the app at the
// distribution's own address `https://<id>.cloudfront.net` on CloudFront's default certificate (no ACM certificate, no
// us-east-1 stack, no alternate domain name); its one origin is the load balancer by its AWS name over HTTP port 80 (no
// trusted certificate can be issued for an `*.elb.amazonaws.com` name, and CloudFront refuses a self-signed origin
// (Unconfirmed: AWS's page was not readable from this lane): the row's Question 1). The load balancer answers only CloudFront (lib/service.ts: the managed prefix list on its
// security group, and a listener that forwards only with this distribution's X-Origin-Verify header). Checked by
// lib/service-checks.ts edgeFindings; why each setting: ../README.md "Edge mode". Built in the stage's ca-central-1
// stack; CloudFront itself is global (tech gate entry 24, product/design/tech-gate-cloudfront-2026-12-01.md).
import { Aws, Duration, Fn, RemovalPolicy, aws_cloudfront as cloudfront, aws_cloudfront_origins as origins, aws_elasticloadbalancingv2 as elbv2, aws_s3 as s3 } from "aws-cdk-lib";
import { Construct } from "constructs";

export const EDGE = "cloudfront";
/** The AWS-managed prefix list `com.amazonaws.global.cloudfront.origin-facing`, read once in the account and given as
 *  `-c xr:cfPrefixList` (synth needs no account, so no lookup), refused unless it has this shape. */
export const PREFIX_LIST_PATTERN = /^pl-[0-9a-f]{8,17}$/;
/** The distribution's logical id, fixed: a replaced distribution gets a new address. */
export const DISTRIBUTION_ID = "EdgeDistribution";
export const ORIGIN_HEADER = "X-Origin-Verify";
/** CloudFront tells the origin the viewer's TLS version in this header (the origin request policy forwards it). Its value
 *  starts with the protocol (`TLSv1.2:<cipher>:...`) and the load balancer's header condition matches `*` as a wildcard
 *  (both Unconfirmed: AWS's pages were not readable from this lane; the AWS proof's `openssl s_client -tls1_1` shows it). */
export const VIEWER_TLS_HEADER = "CloudFront-Viewer-TLS";
export const VIEWER_TLS_OK = ["TLSv1.2*", "TLSv1.3*"];
/** The origin header's value: the stack id's GUID, so it is in no code, no secret and no parameter, and a new stack gets
 *  a new one. Not secret from people who can read the account; it stops other accounts' distributions. */
export const originSecret = () => Fn.select(2, Fn.split("/", Aws.STACK_ID));
/** Origin timeouts (seconds). Read 60: the app's longest answers (a PDF pack) finish inside it (Sample). Keep-alive 30
 *  (Sample) stays below the load balancer's idle timeout (60), itself below the API's 65 (LR-110), so CloudFront never
 *  reuses a connection the load balancer is closing (a 502). */
export const ORIGIN_READ_SECONDS = 60;
export const ORIGIN_KEEPALIVE_SECONDS = 30;
export const LB_IDLE_SECONDS = 60;
export const HSTS_SECONDS = 31536000;
/** Log lines kept 90 days (NFR5-14) and an unfinished upload aborted after 1 day: the same as checks.ts ACCESS_LOG_DAYS and
 *  ABORT_UPLOAD_DAYS, which bucketFindings holds this bucket to (not imported: checks.ts imports the service, a cycle). */
export const EDGE_LOG_DAYS = 90;
export const EDGE_ABORT_DAYS = 1;

export interface EdgeProps {
  stage: "staging" | "production";
  loadBalancer: elbv2.IApplicationLoadBalancer;
  /** AWS-WAF: the stage's web ACL ARN (xr:webAclArn:<stage>, the WAF stack's WebAclArn output; lib/waf.ts). */
  webAclArn: string;
}

export class Edge extends Construct {
  readonly distribution: cloudfront.Distribution;
  readonly logs: s3.Bucket;

  constructor(scope: Construct, id: string, props: EdgeProps) {
    super(scope, id);
    const { stage } = props;
    // CloudFront's request log lines (who asked for which path, from which address: personal data, SA-8-30) in this
    // stage's ca-central-1 stack, kept EDGE_LOG_DAYS, never backed up. S3's own key, as the access-log bucket: CloudFront's
    // standard logs write with ACLs (OBJECT_WRITER, aws-cdk-lib's own Logging example), so owner-enforced is not possible
    // here (Unconfirmed: AWS's page was not readable from this lane). Public access stays blocked: the log delivery's grant
    // is to one AWS account, not the public.
    this.logs = new s3.Bucket(this, "LogsBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.OBJECT_WRITER,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ id: "edge-logs", expiration: Duration.days(EDGE_LOG_DAYS), abortIncompleteMultipartUploadAfter: Duration.days(EDGE_ABORT_DAYS) }],
    });

    // Every viewer header (Host above all: the app reads the firm from it), CloudFront's TLS header, every cookie and
    // query string go to the app; nothing is cached by default (the API, the SPA's HTML, tus uploads, Stripe's webhooks).
    const forwardAll = new cloudfront.OriginRequestPolicy(this, "ForwardAll", {
      originRequestPolicyName: `xr-${stage}-forward-all`,
      comment: "Expat Ready: every viewer header including Host, CloudFront-Viewer-TLS, cookies and query strings",
      headerBehavior: cloudfront.OriginRequestHeaderBehavior.all(VIEWER_TLS_HEADER),
      cookieBehavior: cloudfront.OriginRequestCookieBehavior.all(),
      queryStringBehavior: cloudfront.OriginRequestQueryStringBehavior.all(),
    });
    // /assets/*: hashed build files. Minimum TTL 0, so CloudFront follows the app's Cache-Control (part 2 makes a real file
    // immutable and a missing one no-store): a higher minimum would cache the SPA's fallback page under a missing name.
    const assets = new cloudfront.CachePolicy(this, "Assets", {
      cachePolicyName: `xr-${stage}-assets`,
      comment: "Expat Ready: build files; follows the origin's Cache-Control",
      minTtl: Duration.seconds(0), defaultTtl: Duration.seconds(0), maxTtl: Duration.days(365),
      headerBehavior: cloudfront.CacheHeaderBehavior.none(), cookieBehavior: cloudfront.CacheCookieBehavior.none(), queryStringBehavior: cloudfront.CacheQueryStringBehavior.none(),
      enableAcceptEncodingGzip: true, enableAcceptEncodingBrotli: true,
    });
    // HSTS on the distribution's own name only (cloudfront.net is not ours: no includeSubDomains, no preload). No
    // X-Frame-Options and no CSP: FO-2's web form is framed on a firm's site under the app's own frame-ancestors.
    const headers = new cloudfront.ResponseHeadersPolicy(this, "Headers", {
      responseHeadersPolicyName: `xr-${stage}-headers`,
      comment: "Expat Ready: HSTS, nosniff, a referrer policy the app may override; X-Powered-By and Server removed",
      securityHeadersBehavior: {
        strictTransportSecurity: { accessControlMaxAge: Duration.seconds(HSTS_SECONDS), includeSubdomains: false, preload: false, override: true },
        contentTypeOptions: { override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: false }, // /sign/ and /link keep no-referrer
      },
      removeHeaders: ["X-Powered-By", "Server"],
    });

    const origin = new origins.LoadBalancerV2Origin(props.loadBalancer, {
      protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY, httpPort: 80,
      readTimeout: Duration.seconds(ORIGIN_READ_SECONDS), keepaliveTimeout: Duration.seconds(ORIGIN_KEEPALIVE_SECONDS),
      customHeaders: { [ORIGIN_HEADER]: originSecret() },
    });
    this.distribution = new cloudfront.Distribution(this, "Distribution", {
      comment: `Expat Ready ${stage}: the app on AWS's own address (PF-8cf)`,
      defaultBehavior: {
        origin, viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS, allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED, originRequestPolicy: forwardAll, responseHeadersPolicy: headers, compress: true,
      },
      additionalBehaviors: {
        "/assets/*": {
          origin, viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS, allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
          cachePolicy: assets, originRequestPolicy: forwardAll, responseHeadersPolicy: headers, compress: true,
        },
      },
      httpVersion: cloudfront.HttpVersion.HTTP2,
      enableIpv6: true,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // the cheapest; cannot be limited to Canada. No geo restriction: expats apply from abroad
      enableLogging: true, logBucket: this.logs, logIncludesCookies: false,
      webAclId: props.webAclArn, // AWS-WAF: the us-east-1 web ACL (lib/waf.ts), checked by service-checks.ts edgeFindings
    });
    (this.distribution.node.defaultChild as cloudfront.CfnDistribution).overrideLogicalId(DISTRIBUTION_ID);
  }
}
