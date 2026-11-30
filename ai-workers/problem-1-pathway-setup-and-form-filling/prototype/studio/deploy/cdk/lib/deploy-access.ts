// PF-8c: GitHub Actions' way into the founder's AWS account, by OpenID Connect (no long-lived key in GitHub). One stack,
// `xr-deploy-access`, in ca-central-1, separate from the estate's app (bin/deploy-access.ts), so the estate's allow lists
// (checks.ts: only AWS services may assume a role) stay as they are and this role has its own exact checks below.
//  * The provider: GitHub's token issuer, audience `sts.amazonaws.com`. An account holds one provider per issuer, so an
//    account that already has it passes its ARN as `-c xr:oidcProviderArn=<arn>` and none is created.
//  * The role `xr-github-deploy`: assumable only with a GitHub token whose `aud` is `sts.amazonaws.com` and whose `sub`
//    is one of DEPLOY_SUBJECTS: this repository's main, its release tags (`v*`), or a job running in its `production`
//    environment (GitHub writes `environment:<name>` instead of the ref when a job names an environment). Nothing else:
//    no pull request, no other branch, no fork, no other repository (a fork's token names the fork).
//  * What it may do (DEPLOY_ACTIONS): push the studio image to the two stages' repositories, read the two estate stacks
//    and update them (the deploy changes only the `ImageDigest` parameter, with the previous template), run the
//    migration task from a copy of the stack's own migration task definition, and read the app's log group. Every
//    resource is named in ca-central-1 in this account; "*" only where AWS has no resource (ecr:GetAuthorizationToken).
// Known limit (stated in the PR and the runbook): CloudFormation runs an update with the stack's own service role (the
// CDK bootstrap's execution role), so a stolen token could change the two estate stacks through CloudFormation, not
// only their image. The trust above (main, v* tags, production after approval) is what keeps that to reviewed code.
import { CfnOutput, Stack, type StackProps, aws_iam as iam } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { HOME_REGION, type Stage } from "./estate.ts";

export const REPOSITORY = "expat-ready/xpatready";
export const ISSUER_HOST = "token.actions.githubusercontent.com";
export const AUDIENCE = "sts.amazonaws.com";
export const ROLE_NAME = "xr-github-deploy";
export const PRODUCTION_ENVIRONMENT = "production";
/** The only `sub` values the role trusts (GitHub's OIDC subject formats). `v*` is the one wildcard: release tags. */
export const DEPLOY_SUBJECTS = [
  `repo:${REPOSITORY}:ref:refs/heads/main`,
  `repo:${REPOSITORY}:ref:refs/tags/v*`,
  `repo:${REPOSITORY}:environment:${PRODUCTION_ENVIRONMENT}`,
] as const;
export const STAGES: Stage[] = ["staging", "production"];
export const stackName = (s: Stage) => `xr-${s}`;
export const repositoryName = (s: Stage) => `xr-${s}-studio`; // service.ts: the stage's ECR repository
/** The family the deploy registers its migration copy under (.github/workflows/deploy.yml); RunTask is limited to it. */
export const migrationFamily = (s: Stage) => `xr-${s}-migrate-deploy`;
export const OIDC_PROVIDER_ARN = /^arn:aws:iam::[0-9]{12}:oidc-provider\/token\.actions\.githubusercontent\.com$/;

/** Every action the role may take, by statement. The checks compare the template against exactly this. */
export const DEPLOY_ACTIONS = {
  EcrLogin: ["ecr:GetAuthorizationToken"],
  EcrPush: ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload", "ecr:DescribeImages", "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart"],
  StackRead: ["cloudformation:DescribeStackEvents", "cloudformation:DescribeStacks", "cloudformation:ListStackResources"],
  StackUpdate: ["cloudformation:UpdateStack"],
  BootstrapVersion: ["ssm:GetParameters"],
  TaskDefinitionRead: ["ecs:DescribeTaskDefinition"],
  TaskDefinitionCopy: ["ecs:DeregisterTaskDefinition", "ecs:RegisterTaskDefinition"],
  MigrationRun: ["ecs:DescribeTasks", "ecs:RunTask"],
  MigrationRoles: ["iam:PassRole"],
  MigrationLogs: ["logs:GetLogEvents"],
} as const;

export interface DeployAccessProps extends StackProps {
  /** An existing GitHub provider in the account (`xr:oidcProviderArn`); otherwise this stack creates it. */
  oidcProviderArn?: string;
}

export class DeployAccessStack extends Stack {
  readonly role: iam.Role;

  constructor(scope: Construct, id: string, props: DeployAccessProps = {}) {
    // The region is fixed here, as the estate's is: the role's resources are ca-central-1's.
    super(scope, id, { ...props, env: { account: props.env?.account, region: HOME_REGION } });
    if (props.oidcProviderArn !== undefined && !OIDC_PROVIDER_ARN.test(props.oidcProviderArn))
      throw new Error("xr:oidcProviderArn must be arn:aws:iam::<12-digit account>:oidc-provider/token.actions.githubusercontent.com");
    // L1, not the L2 OpenIdConnectProvider: the L2 deploys a Lambda custom resource (an asset); this is AWS's own type.
    // No thumbprint: AWS trusts GitHub's issuer by its certificate authorities (Unconfirmed: AWS docs unreachable here).
    const providerArn = props.oidcProviderArn ?? new iam.CfnOIDCProvider(this, "GitHub", { url: `https://${ISSUER_HOST}`, clientIdList: [AUDIENCE] }).attrArn;

    this.role = new iam.Role(this, "Deploy", {
      roleName: ROLE_NAME,
      description: `PF-8c: GitHub Actions deploys from ${REPOSITORY} (main, v* tags, the production environment) by OIDC`,
      maxSessionDuration: undefined, // one hour, the default: a deploy that takes longer asks again
      assumedBy: new iam.FederatedPrincipal(providerArn, {
        StringEquals: { [`${ISSUER_HOST}:aud`]: AUDIENCE },
        StringLike: { [`${ISSUER_HOST}:sub`]: [...DEPLOY_SUBJECTS] },
      }, "sts:AssumeRoleWithWebIdentity"),
    });

    const at = (service: string, path: string, region: string = HOME_REGION) => `arn:${this.partition}:${service}:${region}:${this.account}:${path}`;
    const allow = (sid: keyof typeof DEPLOY_ACTIONS, resources: string[], conditions?: Record<string, unknown>) =>
      this.role.addToPrincipalPolicy(new iam.PolicyStatement({ sid, actions: [...DEPLOY_ACTIONS[sid]], resources, conditions }));

    allow("EcrLogin", ["*"]); // AWS: GetAuthorizationToken takes no resource
    allow("EcrPush", STAGES.map((s) => at("ecr", `repository/${repositoryName(s)}`)));
    allow("StackRead", STAGES.map((s) => at("cloudformation", `stack/${stackName(s)}/*`)));
    allow("StackUpdate", STAGES.map((s) => at("cloudformation", `stack/${stackName(s)}/*`)));
    // CDK's template reads the bootstrap version from SSM when a stack is updated (its BootstrapVersion parameter)
    allow("BootstrapVersion", [at("ssm", "parameter/cdk-bootstrap/*/version")]);
    allow("TaskDefinitionRead", ["*"]); // AWS: DescribeTaskDefinition takes no resource
    // The migration's copy: the stack's migration family, registered again with the new image, then deregistered
    allow("TaskDefinitionCopy", ["*"], { StringEquals: { "aws:RequestedRegion": HOME_REGION } }); // AWS: Register takes no resource; region only
    // RunTask on the copy's family only, in a stage's own cluster (CloudFormation names it `xr-<stage>-…`); DescribeTasks on its tasks
    allow("MigrationRun", [...STAGES.map((s) => at("ecs", `task-definition/${migrationFamily(s)}:*`)), ...STAGES.map((s) => at("ecs", `task/${stackName(s)}-*/*`))],
      { ArnLike: { "ecs:cluster": STAGES.map((s) => at("ecs", `cluster/${stackName(s)}-*`)) } });
    allow("MigrationRoles", STAGES.map((s) => `arn:${this.partition}:iam::${this.account}:role/${stackName(s)}-*`), { StringEquals: { "iam:PassedToService": "ecs-tasks.amazonaws.com" } });
    allow("MigrationLogs", STAGES.map((s) => at("logs", `log-group:/xr/${s}/app:log-stream:migrate/*`)));

    new CfnOutput(this, "RoleArn", { value: this.role.roleArn, description: "Put this in the repository variable AWS_DEPLOY_ROLE_ARN (a variable, not a secret)" });
  }
}

// ---- checks (test/deploy-access.test.ts): each passes on the real stack and fails on a widened one ----
type Res = { Type: string; Properties?: Record<string, unknown> };
type Tpl = { Resources?: Record<string, Res> };
const json = (v: unknown) => JSON.stringify(v);
/** A resource as text: Fn::Join parts joined, Ref / pseudo parameters as ${Name}; anything else cannot be read. */
const render = (v: unknown): string => {
  if (typeof v === "string") return v;
  const o = v as Record<string, unknown>;
  if (o && typeof o.Ref === "string") return `\${${o.Ref}}`;
  const j = o?.["Fn::Join"] as [string, unknown[]] | undefined;
  if (j && j[0] === "" && Array.isArray(j[1])) return j[1].map(render).join("");
  return `<unreadable ${JSON.stringify(v)}>`;
};
const ARN = (service: string, path: string) => new RegExp(`^arn:\\$\\{AWS::Partition\\}:${service}:${HOME_REGION}:\\$\\{AWS::AccountId\\}:${path}$`);
const STAGE = "xr-(?:staging|production)";
/** The exact resource shapes each statement may name (besides "*" where AWS has no resource). */
export const RESOURCE_SHAPES: Record<string, RegExp[]> = {
  EcrPush: [ARN("ecr", `repository/${STAGE}-studio`)],
  StackRead: [ARN("cloudformation", `stack/${STAGE}/\\*`)],
  StackUpdate: [ARN("cloudformation", `stack/${STAGE}/\\*`)],
  BootstrapVersion: [ARN("ssm", "parameter/cdk-bootstrap/\\*/version")],
  MigrationRun: [ARN("ecs", `task-definition/${STAGE}-migrate-deploy:\\*`), ARN("ecs", `task/${STAGE}-\\*/\\*`)],
  MigrationRoles: [new RegExp(`^arn:\\$\\{AWS::Partition\\}:iam::\\$\\{AWS::AccountId\\}:role/${STAGE}-\\*$`)],
  MigrationLogs: [ARN("logs", "log-group:/xr/(?:staging|production)/app:log-stream:migrate/\\*")],
};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined ? [] : [v]);

/** Every role in the template: one statement, sts:AssumeRoleWithWebIdentity only, from GitHub's provider (this stack's
 *  own or a context ARN of the right shape), `aud` exactly sts.amazonaws.com by StringEquals, `sub` by StringLike exactly
 *  DEPLOY_SUBJECTS (each once, nothing more), and no other condition operator, key or qualifier (ForAnyValue: …). */
export function trustFindings(t: Tpl, subjects: readonly string[] = DEPLOY_SUBJECTS): string[] {
  const out: string[] = [];
  const res = Object.entries(t.Resources ?? {});
  const providers = new Set(res.filter(([, r]) => r.Type === "AWS::IAM::OIDCProvider").map(([id]) => id));
  for (const [id, r] of res.filter(([, r]) => r.Type === "AWS::IAM::OIDCProvider")) {
    const p = r.Properties ?? {};
    if (p.Url !== `https://${ISSUER_HOST}`) out.push(`${id}: provider URL ${json(p.Url)}, not GitHub's issuer`);
    if (json(p.ClientIdList) !== json([AUDIENCE])) out.push(`${id}: provider audiences ${json(p.ClientIdList)}, not exactly ["${AUDIENCE}"]`);
  }
  const roles = res.filter(([, r]) => r.Type === "AWS::IAM::Role");
  if (roles.length !== 1) out.push(`${roles.length} roles in the stack, not exactly one`);
  for (const [id, r] of roles) {
    const doc = r.Properties?.AssumeRolePolicyDocument as { Statement?: unknown } | undefined;
    const sts = list(doc?.Statement) as Record<string, unknown>[];
    if (sts.length !== 1) { out.push(`${id}: ${sts.length} trust statements, not exactly one`); continue; }
    const s = sts[0];
    const extraKeys = Object.keys(s).filter((k) => !["Effect", "Action", "Principal", "Condition", "Sid"].includes(k));
    if (extraKeys.length) out.push(`${id}: trust statement has ${extraKeys.join(", ")} (NotAction, NotPrincipal … cannot be read)`);
    if (s.Effect !== "Allow") out.push(`${id}: trust Effect ${json(s.Effect)}`);
    if (json(list(s.Action)) !== json(["sts:AssumeRoleWithWebIdentity"])) out.push(`${id}: trust actions ${json(s.Action)}, not only sts:AssumeRoleWithWebIdentity`);
    const pr = s.Principal as Record<string, unknown> | undefined;
    const fed = pr && Object.keys(pr).length === 1 ? pr.Federated : undefined;
    const fedRef = (fed as { "Fn::GetAtt"?: [string, string] } | undefined)?.["Fn::GetAtt"];
    const fedOk = (fedRef && providers.has(fedRef[0]) && fedRef[1] === "Arn") || (typeof fed === "string" && OIDC_PROVIDER_ARN.test(fed));
    if (!fedOk) out.push(`${id}: trusted principal ${json(pr)}, not only GitHub's provider`);
    const c = (s.Condition ?? {}) as Record<string, Record<string, unknown>>;
    const ops = Object.keys(c).sort();
    if (json(ops) !== json(["StringEquals", "StringLike"])) out.push(`${id}: trust condition operators ${json(ops)}, not exactly StringEquals (aud) and StringLike (sub)`);
    const eq = c.StringEquals ?? {}, like = c.StringLike ?? {};
    if (json(Object.keys(eq)) !== json([`${ISSUER_HOST}:aud`]) || json(list(eq[`${ISSUER_HOST}:aud`])) !== json([AUDIENCE]))
      out.push(`${id}: aud condition ${json(eq)}, not exactly ${ISSUER_HOST}:aud = ${AUDIENCE}`);
    if (json(Object.keys(like)) !== json([`${ISSUER_HOST}:sub`])) out.push(`${id}: StringLike keys ${json(Object.keys(like))}, not only ${ISSUER_HOST}:sub`);
    const subs = list(like[`${ISSUER_HOST}:sub`]);
    for (const sub of subs) if (typeof sub !== "string" || !subjects.includes(sub)) out.push(`${id}: trusts subject ${json(sub)}, which is not main, a v* tag or the production environment`);
    for (const want of subjects) if (!subs.includes(want)) out.push(`${id}: does not name subject ${want}`);
    if (new Set(subs.map((v) => json(v))).size !== subs.length) out.push(`${id}: a subject is named twice`);
  }
  return out;
}

/** Every policy statement in the template: an Allow whose Sid is a DEPLOY_ACTIONS key and whose actions are exactly
 *  that key's; "*" only for the actions AWS gives no resource; every other resource one of RESOURCE_SHAPES (ca-central-1,
 *  this account, the stages' own names; IAM role ARNs are global); no NotAction or NotResource; PassRole only to ECS
 *  tasks. One inline policy, on the role. */
export function permissionFindings(t: Tpl): string[] {
  const out: string[] = [];
  const res = Object.entries(t.Resources ?? {});
  const policies = res.filter(([, r]) => ["AWS::IAM::Policy", "AWS::IAM::ManagedPolicy", "AWS::IAM::User", "AWS::IAM::Group"].includes(r.Type));
  const stars: Record<string, boolean> = { EcrLogin: true, TaskDefinitionRead: true, TaskDefinitionCopy: true };
  for (const [id, r] of res) {
    if (r.Type === "AWS::IAM::Role") {
      const p = r.Properties ?? {};
      if (p.ManagedPolicyArns !== undefined) out.push(`${id}: managed policies attached ${json(p.ManagedPolicyArns)}`);
      if (p.Policies !== undefined) out.push(`${id}: an inline Policies property (the role's grants live in one AWS::IAM::Policy)`);
      if (p.PermissionsBoundary !== undefined) out.push(`${id}: a permissions boundary set (not expected)`);
    }
  }
  if (policies.length !== 1 || policies[0][1].Type !== "AWS::IAM::Policy") out.push(`policies: ${json(policies.map(([id, r]) => `${id} ${r.Type}`))}, not exactly one AWS::IAM::Policy`);
  const seen = new Set<string>();
  for (const [id, r] of policies) {
    const sts = list((r.Properties?.PolicyDocument as { Statement?: unknown } | undefined)?.Statement) as Record<string, unknown>[];
    for (const s of sts) {
      const sid = String(s.Sid ?? "");
      const where = `${id}/${sid || "(no Sid)"}`;
      if (!(sid in DEPLOY_ACTIONS)) { out.push(`${where}: not one of the deploy's statements`); continue; }
      seen.add(sid);
      if (s.Effect !== "Allow") out.push(`${where}: Effect ${json(s.Effect)}`);
      for (const k of Object.keys(s)) if (!["Sid", "Effect", "Action", "Resource", "Condition"].includes(k)) out.push(`${where}: ${k} (cannot be read)`);
      const want = [...DEPLOY_ACTIONS[sid as keyof typeof DEPLOY_ACTIONS]].sort();
      const got = list(s.Action).map(String).sort();
      if (json(got) !== json(want)) out.push(`${where}: actions ${json(got)}, not exactly ${json(want)}`);
      for (const v of list(s.Resource)) {
        const text = render(v);
        if (text === "*") { if (!stars[sid]) out.push(`${where}: resource "*"`); continue; }
        if (!(RESOURCE_SHAPES[sid] ?? []).some((re) => re.test(text))) out.push(`${where}: resource ${text} is not one the deploy needs`);
      }
      const cond = s.Condition as Record<string, Record<string, unknown>> | undefined;
      if (sid === "MigrationRoles" && json(cond) !== json({ StringEquals: { "iam:PassedToService": "ecs-tasks.amazonaws.com" } })) out.push(`${where}: PassRole not limited to ECS tasks (${json(cond)})`);
      if (sid === "MigrationRun" && !json(cond?.ArnLike?.["ecs:cluster"] ?? "").includes("cluster/xr-")) out.push(`${where}: RunTask not limited to the stages' clusters`);
      if (sid === "TaskDefinitionCopy" && json(cond) !== json({ StringEquals: { "aws:RequestedRegion": HOME_REGION } })) out.push(`${where}: task definitions not limited to ${HOME_REGION}`);
    }
  }
  for (const sid of Object.keys(DEPLOY_ACTIONS)) if (!seen.has(sid)) out.push(`statement ${sid} is missing`);
  return out;
}
