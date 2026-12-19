// PF-8a (map row 1, R1.14's base): the Canadian estate as code, synth only. One stack per environment, pinned to
// ca-central-1 (P-559). Network over two zones with the database in isolated subnets (no route to the internet), one
// KMS key per environment, RDS PostgreSQL (the version deploy/compose.test.yml runs) with 35-day automated backups and
// point-in-time restore (SA-2-21, SA-11-32), and three private buckets. Nothing here is deployed: there is no AWS
// account (P-551); `cdk synth` and the assertion tests in ../test prove the template. PF-8b adds the service and its
// secrets, PF-8c the deploy; PF-8rc's backup plan and ca-west-1 copy are in backup.ts.
// Instance sizes are Sample (no load measured yet); ASSUMPTIONS-style values are marked Sample where they appear.
import { Duration, RemovalPolicy, Stack, Tags, type StackProps, aws_backup as backup, aws_ec2 as ec2, aws_iam as iam, aws_kms as kms, aws_rds as rds, aws_s3 as s3 } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { backupPlan } from "./backup.ts";
import { ABORT_UPLOAD_DAYS, ACCESS_LOG_DAYS, PI_DAYS } from "./checks.ts";
import { Observability } from "./observability.ts";
import { AuditArchive } from "./audit-archive.ts"; // AUD-2c
import { MalwareScan, malwareScanRole } from "./malware-scan.ts"; // PF-F3g

import { AppService, NO_DOMAIN } from "./service.ts"; // PF-8b
export const HOME_REGION = "ca-central-1";
export const BACKUP_DAYS = 35; // the RDS maximum; SA-2-21's and SA-11-32's "backups 35 days"
export type Stage = "staging" | "production";
export const BUCKETS = ["documents", "exports", "imports"] as const;

export interface EstateProps extends StackProps { stage: Stage }

export class EstateStack extends Stack {
  readonly key: kms.Key;
  readonly vpc: ec2.Vpc;
  readonly database: rds.DatabaseInstance;
  readonly service: AppService;
  readonly buckets: Record<(typeof BUCKETS)[number], s3.Bucket>;
  readonly observability: Observability; // PF-23c: the app's log group (PF-8b's task logs here), filters and alarms
  readonly archive: AuditArchive; // AUD-2c: the audit archive, Object Lock in compliance mode
  readonly malwareScan: MalwareScan; // PF-F3g: GuardDuty Malware Protection on the documents bucket

  constructor(scope: Construct, id: string, props: EstateProps) {
    // The region is fixed here, never taken from the caller's environment: a stray AWS_REGION cannot move the estate.
    super(scope, id, { ...props, env: { account: props.env?.account, region: HOME_REGION } });
    // PF-F1c: S3's logging service writes the access logs by a bucket policy, never an ACL (the buckets enforce the owner).
    // Set on the stack, so every way of building it (the CLI, buildApp, a test's own App) writes the same template.
    this.node.setContext("@aws-cdk/aws-s3:serverAccessLogsUseBucketPolicy", true);
    const production = props.stage === "production";
    Tags.of(this).add("xr:stage", props.stage);

    this.key = new kms.Key(this, "DataKey", {
      alias: `alias/xr-${props.stage}-data`,
      description: `Expat Ready ${props.stage}: database, files and backups`,
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.vpc = new ec2.Vpc(this, "Network", {
      maxAzs: 2,
      natGateways: production ? 2 : 1, // Sample: one per zone in production, one in staging (cost, P-562)
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 }, // the load balancer only (PF-8b)
        { name: "app", subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 22 }, // the service's tasks (PF-8b)
        { name: "data", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 }, // the database: no internet route
      ],
    });

    const parameters = new rds.ParameterGroup(this, "DbParameters", {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_18_3 }),
      parameters: { "rds.force_ssl": "1", log_error_verbosity: "terse" }, // TLS only; rev 16.2 break 11 (no row values in logs)
    });

    this.database = new rds.DatabaseInstance(this, "Database", {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_18_3 }),
      instanceType: production ? ec2.InstanceType.of(ec2.InstanceClass.M7G, ec2.InstanceSize.LARGE) : ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MEDIUM), // Sample
      vpc: this.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      publiclyAccessible: false,
      multiAz: production, // production over two zones; staging single-zone (cost, P-562)
      storageEncrypted: true,
      storageEncryptionKey: this.key,
      allocatedStorage: 50, // Sample
      maxAllocatedStorage: 500, // Sample
      backupRetention: Duration.days(BACKUP_DAYS), // automated backups with point-in-time restore
      deletionProtection: true,
      removalPolicy: RemovalPolicy.SNAPSHOT,
      parameterGroup: parameters,
      // RDS-ROTATION-INSIGHTS: RDS manages the admin password in Secrets Manager, encrypted with the stage key, and
      // rotates it itself (no rotation Lambda, so nothing needs a route out of the isolated subnets). Was
      // fromGeneratedSecret, which CDK made once and nothing ever rotated. Never in code or env.
      credentials: rds.Credentials.fromUsername("xr_admin", { encryptionKey: this.key }),
      manageMasterUserPassword: true,
      // Performance Insights on, its data encrypted with the stage key, kept 7 days (the CloudFormation default and
      // the free retention; PI_DAYS in checks.ts)
      enablePerformanceInsights: true,
      performanceInsightEncryptionKey: this.key,
      performanceInsightRetention: PI_DAYS as rds.PerformanceInsightRetention,
      copyTagsToSnapshot: true,
      autoMinorVersionUpgrade: true,
    });
    // PF-23c: log group kept 90 days, metric filters and alarms to the on-call address (lib/observability.ts). Built
    // before the app service, whose containers log to its group (PF-8b F1).
    this.observability = new Observability(this, "Observability", { stage: props.stage });

    // PF-F1c: S3's request log lines for the three buckets (who asked for which key, when), kept ACCESS_LOG_DAYS. S3's
    // own key: aws-cdk-lib 2.275.0 refuses the aws/s3 KMS key for a log target, and a customer key would put S3's logging
    // service on the data key's policy. Not versioned and not backed up: the lines expire on their own.
    const accessLogs = new s3.Bucket(this, "AccessLogsBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED, // S3's logging service writes by a bucket policy, no ACLs
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ id: "access-logs", expiration: Duration.days(ACCESS_LOG_DAYS), abortIncompleteMultipartUploadAfter: Duration.days(ABORT_UPLOAD_DAYS) }],
    });
    // PF-F3g: GuardDuty's role for the documents bucket's malware plan, made first: that bucket's put denies name it
    const scanRole = malwareScanRole(this);
    const bucket = (name: (typeof BUCKETS)[number]) => {
      const b = new s3.Bucket(this, `${name[0].toUpperCase()}${name.slice(1)}Bucket`, {
        blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
        versioned: true,
        encryption: s3.BucketEncryption.KMS,
        encryptionKey: this.key,
        bucketKeyEnabled: true,
        enforceSSL: true, // a bucket policy refusing any request without TLS
        objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
        removalPolicy: RemovalPolicy.RETAIN,
        serverAccessLogsBucket: accessLogs, serverAccessLogsPrefix: `${name}/`, // PF-F1c
        lifecycleRules: [
          // PF-8rc: an overwritten or deleted file's old version is kept 35 days, then expires (the backups keep their own)
          { id: "old-versions", noncurrentVersionExpiration: Duration.days(BACKUP_DAYS) },
          { id: "unfinished-uploads", abortIncompleteMultipartUploadAfter: Duration.days(ABORT_UPLOAD_DAYS) }, // PF-F1c
        ],
      });
      // PF-F1c: the bucket itself refuses a put encrypted other than with aws:kms (AES256 was accepted, AWS proof 22 Nov)
      // or naming no encryption; the app always names aws:kms and the data key (api/src/platform/files/s3-files.ts).
      // PF-F3g: on the documents bucket only, both denies exempt GuardDuty's plan role and no one else (its own policy
      // lets it put the validation object alone; default KMS encryption still applies to it)
      const exempt = name === "documents" ? { ArnNotEquals: { "aws:PrincipalArn": scanRole.roleArn } } : {};
      for (const [sid, condition] of [["DenyPutNotKms", { StringNotEquals: { "s3:x-amz-server-side-encryption": "aws:kms" } }], ["DenyPutNoEncryption", { Null: { "s3:x-amz-server-side-encryption": "true" } }]] as const)
        b.addToResourcePolicy(new iam.PolicyStatement({ sid, effect: iam.Effect.DENY, principals: [new iam.AnyPrincipal()], actions: ["s3:PutObject"], resources: [b.arnForObjects("*")], conditions: { ...condition, ...exempt } }));
      return b;
    };
    this.buckets = { documents: bucket("documents"), exports: bucket("exports"), imports: bucket("imports") };
    // AUD-2c: the audit archive (lib/audit-archive.ts): production locks 7 years, staging 1 day (Lead 61). Wired into both
    // services (AUD-2s): staging's task also gets PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS = stagingRetentionDays, so the app never
    // asks its bucket for a 7-year keep-until date (service-checks.ts archiveCapFindings holds it).
    this.archive = new AuditArchive(this, "AuditArchive", { stage: props.stage, accessLogs });
    // PF-F3g: the plan, tagging on, with GuardDuty's template scoped to the documents bucket and the data key (lib/malware-scan.ts)
    this.malwareScan = new MalwareScan(this, "DocumentsMalwareScan", { role: scanRole, bucket: this.buckets.documents, key: this.key });

    // PF-8b: the app service, its secrets, mail, firm addresses and sign-in pools (lib/service.ts). PF-8b F3: `-c
    // xr:domain=none` means staging has no domain while production keeps its default (the app synthesizes both stacks).
    // xr:certArn names the imported certificate (no-domain staging only); xr:serviceTasks=0|1|2 (default 2) sets staging's task
    // count (production always runs 2: a 0 there would be an outage, break 2).
    // PF-8cf: `-c xr:edge=cloudfront` (with xr:domain=none and xr:cfPrefixList) puts CloudFront in front of both stages'
    // load balancers; it is the only way production runs without a domain (never on the self-signed certificate)
    const edge = this.node.tryGetContext("xr:edge") as string | undefined;
    const domain = this.node.tryGetContext("xr:domain") as string | undefined, noDomainHere = domain === NO_DOMAIN && (props.stage !== "production" || edge !== undefined);
    this.service = new AppService(this, "App", {
      stage: props.stage, vpc: this.vpc, key: this.key, database: this.database, appLogs: this.observability.appLogs,
      domain: domain === NO_DOMAIN && !noDomainHere ? undefined : domain,
      certArn: domain === NO_DOMAIN && !noDomainHere ? undefined : this.node.tryGetContext("xr:certArn"),
      edge, cfPrefixList: this.node.tryGetContext("xr:cfPrefixList"), webAclArn: this.node.tryGetContext(`xr:webAclArn:${props.stage}`), // AWS-WAF
      serviceTasks: props.stage === "production" ? undefined : this.node.tryGetContext("xr:serviceTasks"),
      // SES-SENDER (R1.1): xr:sesSender, the SES-verified From address, for staging and for any stage with no domain (each
      // needs it: lib/service.ts sesSenderOf); production on its domain always sends as no-reply@<domain>
      sesSender: noDomainHere || props.stage !== "production" ? this.node.tryGetContext("xr:sesSender") : undefined,
      // SIGNUP-NO-EMAIL: xr:sesIdentity on the same stages (a staging with a domain refuses it in words: sesIdentityOf)
      sesIdentity: noDomainHere || props.stage !== "production" ? this.node.tryGetContext("xr:sesIdentity") : undefined,
      files: this.buckets.documents, // PF-F1c: the cloud FilesPort's bucket (PLATFORM_FILES=s3)
      archive: this.archive, // AUD-2c, AUD-2s: both stages; staging capped
    });

    // PF-8rc: the daily AWS Backup plan over the database and every bucket, copied to ca-west-1 (lib/backup.ts)
    backupPlan(this, props.stage, [backup.BackupResource.fromRdsDatabaseInstance(this.database), ...Object.values(this.buckets).map((b) => backup.BackupResource.fromArn(b.bucketArn))], this.key);
  }
}
