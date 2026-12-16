// PF-8c: GitHub Actions' way into the founder's AWS account, by OpenID Connect (no long-lived key in GitHub). One stack,
// `xr-deploy-access`, in ca-central-1, separate from the estate's app (bin/deploy-access.ts), so the estate's allow lists
// (checks.ts: only AWS services may assume a role) stay as they are and these roles have their own exact checks below.
//  * The provider: GitHub's token issuer, audience `sts.amazonaws.com`. An account holds one provider per issuer, so an
//    account that already has it passes its ARN as `-c xr:oidcProviderArn=<arn>` and none is created.
//  * Two roles, one per stage, so the founder's approval is enforced by AWS, not only by the workflow file (break B1):
//      `xr-github-deploy-staging`     trusts only this repository's main (deploys start by hand from main; deploy
//                                     by tag is a later row, Lead 6 on #4426); acts on staging only, and may push the image to both stages' repositories
//      `xr-github-deploy-production`  trusts only a job running in the `production` environment (GitHub writes
//                                     `environment:<name>` instead of the ref when a job names an environment, and
//                                     runs it only after the environment's required reviewer approves); acts on
//                                     production only, and may read staging's stack (what staging runs now)
//    Each also needs `aud` = `sts.amazonaws.com`. No pull request, other branch, fork or other repository is trusted.
//  * What each may do (grantsFor): read and update its stage's stack (the deploy changes only the image digest
//    parameter, with the previous template), run the migration from a copy of the stack's own migration task
//    definition, and the ECR calls the deploy makes; staging's also reads the smoke test's staff user (PF-8cs). Every
//    resource is in ca-central-1 in this account; "*" only where AWS takes no resource.
// Known limit (PR body, RUNBOOK-deploy.md §5): CloudFormation runs an update with the stack's own execution role (CDK's,
// an administrator), so a token can change its stage's stack, not only the image. The trust is what keeps that to
// reviewed code (staging) and to the founder's approval (production).
import { CfnOutput, Stack, type StackProps, aws_iam as iam } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { HOME_REGION, type Stage } from "./estate.ts";

export const REPOSITORY = "expat-ready/xpatready";
/** How GitHub starts this repository's token subject. The repository issues immutable subjects (owner and repository
 *  ids after the names, so a renamed or re-created namesake never matches): read 3 Dec 2026 from
 *  `GET /repos/expat-ready/xpatready/actions/oidc/customization/sub` → `use_immutable_subject: true`, `sub_claim_prefix`
 *  as below. The name-only form `repo:expat-ready/xpatready:…` is never presented (deploy run 47100941880 was refused
 *  by AWS on it) and is not trusted. */
export const SUBJECT_PREFIX = "repo:expat-ready@357687357/xpatready@1430948535";
export const ISSUER_HOST = "token.actions.githubusercontent.com";
export const AUDIENCE = "sts.amazonaws.com";
export const PRODUCTION_ENVIRONMENT = "production";
export const STAGES: Stage[] = ["staging", "production"];
export const roleName = (s: Stage) => `xr-github-deploy-${s}`;
export const stackName = (s: Stage) => `xr-${s}`;
export const repositoryName = (s: Stage) => `xr-${s}-studio`; // service.ts: the stage's ECR repository
/** The family the deploy registers its migration copy under (.github/workflows/deploy.yml). */
export const migrationFamily = (s: Stage) => `xr-${s}-migrate-deploy`;
/** STAGING-SEED part 2: the family the wall-user job registers its copy of the service's task definition under
 *  (.github/workflows/staging-wall-user.yml; staging only). */
export const WALL_OWNER_FAMILY = "xr-staging-wall-owner";
/** L-PIPE11 route A2 (Lead 9): staging's service task definition family, as CDK names it from the construct path
 *  xr-staging/App/Task (lib/service.ts; Names.uniqueId). test/deploy-access.test.ts synthesises the estate and fails if
 *  the family drifts. .github/workflows/staging-reset.yml runs tools/staging-reset.ts from it. */
export const STAGING_SERVICE_FAMILY = "xrstagingAppTask7031B6E4";
/** The app's log group (lib/observability.ts) and the service container's stream prefix (lib/service.ts: prefix
 *  "studio", container "studio"; ECS writes studio/studio/<task id>). */
export const STAGING_APP_LOGS = "/xr/staging/app";
export const SERVICE_LOG_STREAMS = "studio/studio/*";
/** The only `sub` values each role trusts. No tag: a tag can point at an unmerged commit whose own workflow then runs
 *  (product/tools/write-token.py, W0/W1); deploy by tag waits for a row whose check main's copy runs (Lead 6 on #4426). */
export const DEPLOY_SUBJECTS: Record<Stage, readonly string[]> = {
  staging: [`${SUBJECT_PREFIX}:ref:refs/heads/main`],
  production: [`${SUBJECT_PREFIX}:environment:${PRODUCTION_ENVIRONMENT}`],
};
export const OIDC_PROVIDER_ARN = /^arn:aws:iam::[0-9]{12}:oidc-provider\/token\.actions\.githubusercontent\.com$/;
export const SESSION_SECONDS = 3600;
/** PF-8cs: the smoke test's staff user on staging (tools/deploy-smoke.sh reads it by this name). */
export const SMOKE_STAFF_SECRET_ID = "xr/staging/SMOKE_STAFF_TOTP";
/** STAGING-SYSTEM-POOL: the three Sample content staff's sign-ins (email, password, authenticator key each), made by hand
 *  on staging as {} (the founder's step) and filled only by tools/staging-content-staff.sh. */
export const CONTENT_STAFF_SECRET_ID = "xr/staging/CONTENT_STAFF";
/** The Cognito actions the content-staff job calls on staging's own-staff pool (AssociateSoftwareToken and
 *  VerifySoftwareToken take the challenge's session and no IAM permission, as service.ts SIGN_IN_ACTIONS says). */
export const CONTENT_STAFF_POOL_ACTIONS = ["cognito-idp:AdminCreateUser", "cognito-idp:AdminGetUser", "cognito-idp:AdminInitiateAuth", "cognito-idp:AdminRespondToAuthChallenge", "cognito-idp:AdminSetUserPassword"] as const;

// ---- the grants: one table, read by the stack and by the checks ----
const ARN = (service: string, path: string) => `arn:\${AWS::Partition}:${service}:${HOME_REGION}:\${AWS::AccountId}:${path}`;
const IAM_ROLE = (name: string) => `arn:\${AWS::Partition}:iam::\${AWS::AccountId}:role/${name}`;
const other = (s: Stage): Stage => (s === "staging" ? "production" : "staging");
export type Grant = { actions: string[]; resources: string[]; conditions?: Record<string, Record<string, unknown>> };
/** Every statement a stage's role holds, exactly. Resources are written with ${AWS::Partition} and ${AWS::AccountId}. */
export function grantsFor(s: Stage): Record<string, Grant> {
  return {
    // staging's role builds and pushes to both repositories (pushing is not deploying: tags are immutable and nothing
    // runs by tag); production's only checks the digest is in its repository (rollback.sh)
    ...(s === "staging"
      ? { EcrLogin: { actions: ["ecr:GetAuthorizationToken"], resources: ["*"] }, // AWS: no resource
          EcrPush: { actions: ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload", "ecr:DescribeImages", "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart"], resources: STAGES.map((x) => ARN("ecr", `repository/${repositoryName(x)}`)) } }
      : { EcrRead: { actions: ["ecr:DescribeImages"], resources: [ARN("ecr", `repository/${repositoryName(s)}`)] } }),
    // production also reads staging's stack: its job refuses a digest staging does not run now (break W4)
    StackRead: { actions: ["cloudformation:DescribeStackEvents", "cloudformation:DescribeStacks", "cloudformation:ListStackResources"], resources: (s === "production" ? [s, other(s)] : [s]).map((x) => ARN("cloudformation", `stack/${stackName(x as Stage)}/*`)) },
    StackUpdate: { actions: ["cloudformation:UpdateStack"], resources: [ARN("cloudformation", `stack/${stackName(s)}/*`)] },
    // The stack's own execution role (CDK bootstrap, qualifier any), to CloudFormation only (break M3; Unconfirmed
    // whether AWS asks for it on an update that names no role)
    StackRole: { actions: ["iam:PassRole"], resources: [IAM_ROLE(`cdk-*-cfn-exec-role-\${AWS::AccountId}-${HOME_REGION}`)], conditions: { StringEquals: { "iam:PassedToService": "cloudformation.amazonaws.com" } } },
    BootstrapVersion: { actions: ["ssm:GetParameters"], resources: [ARN("ssm", "parameter/cdk-bootstrap/*/version")] },
    TaskDefinitionRead: { actions: ["ecs:DescribeTaskDefinition"], resources: ["*"] }, // AWS: no resource
    TaskDefinitionRegister: { actions: ["ecs:RegisterTaskDefinition"], resources: ["*"], conditions: { StringEquals: { "aws:RequestedRegion": HOME_REGION } } }, // AWS: no resource
    // Unconfirmed whether AWS reads a resource here (it may take "*" only); the workflow warns when a deregister is refused
    TaskDefinitionDeregister: { actions: ["ecs:DeregisterTaskDefinition"], resources: [ARN("ecs", `task-definition/${migrationFamily(s)}:*`)] },
    // RunTask on the copy's family only, in the stage's own cluster (CloudFormation names it `xr-<stage>-…`)
    MigrationRun: { actions: ["ecs:DescribeTasks", "ecs:RunTask"], resources: [ARN("ecs", `task-definition/${migrationFamily(s)}:*`), ARN("ecs", `task/${stackName(s)}-*/*`)], conditions: { ArnLike: { "ecs:cluster": ARN("ecs", `cluster/${stackName(s)}-*`) } } },
    MigrationRoles: { actions: ["iam:PassRole"], resources: [IAM_ROLE(`${stackName(s)}-*`)], conditions: { StringEquals: { "iam:PassedToService": "ecs-tasks.amazonaws.com" } } },
    // PF-8cs: the smoke test's signed-in step reads its test staff user (email, password, authenticator key) from this one
    // secret, made by hand on staging (RUNBOOK-deploy.md §2); `-??????` is the six characters Secrets Manager appends.
    // Staging only: production has no smoke staff user.
    ...(s === "staging" ? { SmokeStaffRead: { actions: ["secretsmanager:GetSecretValue"], resources: [ARN("secretsmanager", `secret:${SMOKE_STAFF_SECRET_ID}-??????`)] } } : {}),
    // STAGING-SEED part 2 (Lead 6 on #6466, (d)), staging only: the wall-user job (tools/staging-wall-user.sh) runs
    // tools/first-owner.ts --accept-in-task from a copy of the service's task definition, registered under its own
    // family (TaskDefinitionRegister above) and run in staging's cluster only (its task roles are xr-staging-*, so
    // MigrationRoles' PassRole already covers them, and MigrationRun's DescribeTasks reads the task); then it sets the new
    // Owner's password with AdminSetUserPassword on staging's STAFF pool only: the estate tags every resource xr:stage
    // (estate.ts) and each pool xr:pool with its name (service.ts), and AWS's service authorization reference lists
    // aws:ResourceTag/${TagKey} for AdminSetUserPassword on userpool; and writes the "wall" field into the smoke secret.
    // No deregister grant (review I2): AWS lists no resource type for ecs:DeregisterTaskDefinition, so only "*" would
    // allow it, and that would reach production's task definitions; the copy stays registered (it runs only through
    // WallOwnerRun, in staging's cluster).
    ...(s === "staging" ? {
      WallOwnerRun: { actions: ["ecs:RunTask"], resources: [ARN("ecs", `task-definition/${WALL_OWNER_FAMILY}:*`)], conditions: { ArnLike: { "ecs:cluster": ARN("ecs", `cluster/${stackName(s)}-*`) } } },
      WallUserPassword: { actions: ["cognito-idp:AdminSetUserPassword"], resources: [ARN("cognito-idp", "userpool/*")], conditions: { StringEquals: { "aws:ResourceTag/xr:stage": "staging", "aws:ResourceTag/xr:pool": "staff" } } },
      SmokeStaffWrite: { actions: ["secretsmanager:PutSecretValue"], resources: [ARN("secretsmanager", `secret:${SMOKE_STAFF_SECRET_ID}-??????`)] },
      // L-PIPE11 route A2 (Lead 9), staging only: .github/workflows/staging-reset.yml (tools/staging-reset-task.sh) runs
      // tools/staging-reset.ts as one task of the service's own task definition family, in staging's cluster only, and
      // prints that task's log. No new PassRole: the family's task and execution roles are xr-staging-AppTask… roles, so
      // MigrationRoles above (xr-staging-* to ecs-tasks only) already passes them; a narrower second PassRole would grant
      // nothing more and nothing less. DescribeTasks: MigrationRun (task/xr-staging-*/*).
      ResetRun: { actions: ["ecs:RunTask"], resources: [ARN("ecs", `task-definition/${STAGING_SERVICE_FAMILY}:*`)], conditions: { ArnLike: { "ecs:cluster": ARN("ecs", `cluster/${stackName(s)}-*`) } } },
      ResetLogRead: { actions: ["logs:GetLogEvents"], resources: [ARN("logs", `log-group:${STAGING_APP_LOGS}:log-stream:${SERVICE_LOG_STREAMS}`)] },
      // STAGING-SYSTEM-POOL (Lead 2's ruling on #6529), staging only: tools/staging-content-staff.sh makes the three Sample
      // content staff. Their pool users on staging's OWN-STAFF pool only (by the tags service.ts and estate.ts put on
      // every pool: xr:stage, xr:pool; the same way WallUserPassword reaches the staff pool), their sign-ins in their one
      // secret, and their rows through ResetRun (the service's own task definition, tools/staging-content-staff.ts).
      // Unconfirmed against AWS: that every action here takes aws:ResourceTag on userpool (AWS's service authorization
      // reference was read for AdminSetUserPassword only, STAGING-SEED part 2); the job's first call is AdminGetUser, a read,
      // so a refusal stops it before any change.
      ContentStaffPool: { actions: [...CONTENT_STAFF_POOL_ACTIONS], resources: [ARN("cognito-idp", "userpool/*")], conditions: { StringEquals: { "aws:ResourceTag/xr:stage": "staging", "aws:ResourceTag/xr:pool": "own-staff" } } },
      ContentStaffSecret: { actions: ["secretsmanager:GetSecretValue", "secretsmanager:PutSecretValue"], resources: [ARN("secretsmanager", `secret:${CONTENT_STAFF_SECRET_ID}-??????`)] },
    } : {}),
  };
}

export interface DeployAccessProps extends StackProps {
  /** An existing GitHub provider in the account (`xr:oidcProviderArn`); otherwise this stack creates it. */
  oidcProviderArn?: string;
}

export class DeployAccessStack extends Stack {
  readonly roles: Record<Stage, iam.Role>;

  constructor(scope: Construct, id: string, props: DeployAccessProps = {}) {
    // The region is fixed here, as the estate's is: the roles' resources are ca-central-1's.
    super(scope, id, { ...props, env: { account: props.env?.account, region: HOME_REGION } });
    if (props.oidcProviderArn !== undefined && !OIDC_PROVIDER_ARN.test(props.oidcProviderArn))
      throw new Error("xr:oidcProviderArn must be arn:aws:iam::<12-digit account>:oidc-provider/token.actions.githubusercontent.com");
    // L1, not the L2 OpenIdConnectProvider: the L2 deploys a Lambda custom resource (an asset); this is AWS's own type.
    // No thumbprint: AWS trusts GitHub's issuer by its certificate authorities (Unconfirmed: AWS docs unreachable here).
    const providerArn = props.oidcProviderArn ?? new iam.CfnOIDCProvider(this, "GitHub", { url: `https://${ISSUER_HOST}`, clientIdList: [AUDIENCE] }).attrArn;
    const sub = (v: string) => v.replaceAll("${AWS::Partition}", this.partition).replaceAll("${AWS::AccountId}", this.account);

    this.roles = Object.fromEntries(STAGES.map((s) => {
      const role = new iam.Role(this, s === "staging" ? "Staging" : "Production", {
        roleName: roleName(s),
        description: `PF-8c: GitHub Actions deploys ${s} from ${REPOSITORY} by OIDC (${s === "staging" ? "main" : "the production environment, after approval"})`,
        assumedBy: new iam.FederatedPrincipal(providerArn, {
          StringEquals: { [`${ISSUER_HOST}:aud`]: AUDIENCE },
          StringLike: { [`${ISSUER_HOST}:sub`]: [...DEPLOY_SUBJECTS[s]] },
        }, "sts:AssumeRoleWithWebIdentity"),
      });
      for (const [sid, g] of Object.entries(grantsFor(s)))
        role.addToPrincipalPolicy(new iam.PolicyStatement({ sid, actions: g.actions, resources: g.resources.map(sub),
          conditions: g.conditions && JSON.parse(sub(JSON.stringify(g.conditions))) }));
      new CfnOutput(this, `${s === "staging" ? "Staging" : "Production"}RoleArn`, { value: role.roleArn, description: `Repository variable AWS_${s.toUpperCase()}_DEPLOY_ROLE_ARN (a variable, not a secret)` });
      return [s, role];
    })) as Record<Stage, iam.Role>;
  }
}

// ---- checks (test/deploy-access.test.ts): each passes on the real stack and fails on a widened one ----
type Res = { Type: string; Properties?: Record<string, unknown> };
type Tpl = { Resources?: Record<string, Res> };
const json = (v: unknown) => JSON.stringify(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined ? [] : [v]);
/** A value as text: Fn::Join parts joined, Ref as ${Name}; anything else is marked unreadable (and so never matches). */
const render = (v: unknown): unknown => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(render);
  const o = v as Record<string, unknown>;
  if (o && typeof o === "object") {
    const keys = Object.keys(o);
    if (keys.length === 1 && typeof o.Ref === "string") return `\${${o.Ref}}`;
    const j = o["Fn::Join"] as [string, unknown[]] | undefined;
    if (keys.length === 1 && j && j[0] === "" && Array.isArray(j[1])) { const parts = j[1].map(render); return parts.every((p) => typeof p === "string") ? parts.join("") : `<unreadable ${json(v)}>`; }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, render(x)]));
  }
  return v;
};
/** Exactly these resources and no other (a nested stack, a custom resource, a function or a repository policy could grant
 *  access the checks below never read). The provider is absent when its ARN comes from context. */
const STACK_TYPES: Record<string, [number, number]> = { "AWS::IAM::OIDCProvider": [0, 1], "AWS::IAM::Role": [2, 2], "AWS::IAM::Policy": [2, 2], "AWS::CDK::Metadata": [0, 1] };
const roleOfName = (t: Tpl) => Object.fromEntries(Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === "AWS::IAM::Role").map(([id, r]) => [String(r.Properties?.RoleName), id]));

/** The stack holds GitHub's provider (or none, with a context ARN), exactly the two roles by name and one policy each,
 *  and no other IAM resource. Each role: one trust statement, sts:AssumeRoleWithWebIdentity only, from the provider,
 *  `aud` exactly sts.amazonaws.com by StringEquals, `sub` by StringLike exactly its stage's DEPLOY_SUBJECTS, no other
 *  operator or key; one-hour sessions; no managed policy, inline Policies or boundary. */
export function trustFindings(t: Tpl, subjects: Record<Stage, readonly string[]> = DEPLOY_SUBJECTS): string[] {
  const out: string[] = [];
  const res = Object.entries(t.Resources ?? {});
  for (const [id, r] of res) if (!(r.Type in STACK_TYPES)) out.push(`${id}: ${r.Type} in the stack (only the provider, the two roles, their policies and CDK's metadata may be)`);
  for (const [type, [min, max]] of Object.entries(STACK_TYPES)) { const n = res.filter(([, r]) => r.Type === type).length; if (n < min || n > max) out.push(`${n} × ${type} in the stack, not ${min === max ? min : `${min}-${max}`}`); }
  const providers = new Set(res.filter(([, r]) => r.Type === "AWS::IAM::OIDCProvider").map(([id]) => id));
  if (providers.size > 1) out.push(`${providers.size} OIDC providers in the stack`);
  for (const id of providers) {
    const p = t.Resources![id].Properties ?? {};
    if (p.Url !== `https://${ISSUER_HOST}`) out.push(`${id}: provider URL ${json(p.Url)}, not GitHub's issuer`);
    if (json(p.ClientIdList) !== json([AUDIENCE])) out.push(`${id}: provider audiences ${json(p.ClientIdList)}, not exactly ["${AUDIENCE}"]`);
  }
  const byName = roleOfName(t);
  const roles = res.filter(([, r]) => r.Type === "AWS::IAM::Role");
  if (json(Object.keys(byName).sort()) !== json(STAGES.map(roleName).sort()) || roles.length !== STAGES.length) out.push(`roles ${json(Object.keys(byName))}, not exactly ${json(STAGES.map(roleName))}`);
  for (const [id, r] of roles) {
    const stage = STAGES.find((s) => roleName(s) === r.Properties?.RoleName);
    const p = r.Properties ?? {};
    if (p.MaxSessionDuration !== undefined && p.MaxSessionDuration !== SESSION_SECONDS) out.push(`${id}: sessions last ${json(p.MaxSessionDuration)} s, not ${SESSION_SECONDS}`);
    for (const k of ["ManagedPolicyArns", "Policies", "PermissionsBoundary"]) if (p[k] !== undefined) out.push(`${id}: ${k} set (the role's grants live in its one AWS::IAM::Policy)`);
    const sts = list((p.AssumeRolePolicyDocument as { Statement?: unknown } | undefined)?.Statement) as Record<string, unknown>[];
    if (sts.length !== 1) { out.push(`${id}: ${sts.length} trust statements, not exactly one`); continue; }
    const s = sts[0];
    const extraKeys = Object.keys(s).filter((k) => !["Effect", "Action", "Principal", "Condition", "Sid"].includes(k));
    if (extraKeys.length) out.push(`${id}: trust statement has ${extraKeys.join(", ")} (NotAction, NotPrincipal … cannot be read)`);
    if (s.Effect !== "Allow") out.push(`${id}: trust Effect ${json(s.Effect)}`);
    if (json(list(s.Action)) !== json(["sts:AssumeRoleWithWebIdentity"])) out.push(`${id}: trust actions ${json(s.Action)}, not only sts:AssumeRoleWithWebIdentity`);
    const pr = s.Principal as Record<string, unknown> | undefined;
    const fed = pr && Object.keys(pr).length === 1 ? pr.Federated : undefined;
    const fedRef = (fed as { "Fn::GetAtt"?: [string, string] } | undefined)?.["Fn::GetAtt"];
    const fedOk = (fedRef && providers.has(fedRef[0]) && fedRef[1] === "Arn") || (typeof fed === "string" && OIDC_PROVIDER_ARN.test(fed) && providers.size === 0);
    if (!fedOk) out.push(`${id}: trusted principal ${json(pr)}, not only GitHub's provider`);
    const c = (s.Condition ?? {}) as Record<string, Record<string, unknown>>;
    const ops = Object.keys(c).sort();
    if (json(ops) !== json(["StringEquals", "StringLike"])) out.push(`${id}: trust condition operators ${json(ops)}, not exactly StringEquals (aud) and StringLike (sub)`);
    const eq = c.StringEquals ?? {}, like = c.StringLike ?? {};
    if (json(Object.keys(eq)) !== json([`${ISSUER_HOST}:aud`]) || json(list(eq[`${ISSUER_HOST}:aud`])) !== json([AUDIENCE]))
      out.push(`${id}: aud condition ${json(eq)}, not exactly ${ISSUER_HOST}:aud = ${AUDIENCE}`);
    if (json(Object.keys(like)) !== json([`${ISSUER_HOST}:sub`])) out.push(`${id}: StringLike keys ${json(Object.keys(like))}, not only ${ISSUER_HOST}:sub`);
    if (!stage) continue;
    const subs = list(like[`${ISSUER_HOST}:sub`]);
    for (const v of subs) if (typeof v !== "string" || !subjects[stage].includes(v)) out.push(`${id}: trusts subject ${json(v)}, which is not one of ${stage}'s (${subjects[stage].join(", ")})`);
    for (const want of subjects[stage]) if (!subs.includes(want)) out.push(`${id}: does not name subject ${want}`);
    if (new Set(subs.map((v) => json(v))).size !== subs.length) out.push(`${id}: a subject is named twice`);
  }
  return out;
}

/** Each role's one AWS::IAM::Policy (attached to that role only, by Ref) holds exactly grantsFor(its stage): the same
 *  Sids, each with exactly its actions, resources and conditions (Fn::Join read as text), nothing more. */
export function permissionFindings(t: Tpl): string[] {
  const out: string[] = [];
  const byName = roleOfName(t);
  const policies = Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === "AWS::IAM::Policy");
  const seenRoles = new Set<string>();
  for (const [id, r] of policies) {
    const roles = list(r.Properties?.Roles);
    const roleId = roles.length === 1 ? (roles[0] as { Ref?: string }).Ref : undefined;
    const stage = STAGES.find((s) => byName[roleName(s)] === roleId);
    if (!stage || json(roles) !== json([{ Ref: roleId }]) || r.Properties?.Users !== undefined || r.Properties?.Groups !== undefined) { out.push(`${id}: attached to ${json({ Roles: r.Properties?.Roles, Users: r.Properties?.Users, Groups: r.Properties?.Groups })}, not exactly one deploy role`); continue; }
    if (seenRoles.has(stage)) out.push(`${id}: a second policy on ${roleName(stage)}`);
    seenRoles.add(stage);
    const want = grantsFor(stage);
    const sts = list((r.Properties?.PolicyDocument as { Statement?: unknown } | undefined)?.Statement) as Record<string, unknown>[];
    const sids = new Set<string>();
    for (const s of sts) {
      const sid = String(s.Sid ?? ""), where = `${roleName(stage)}/${sid || "(no Sid)"}`;
      const g = want[sid];
      if (!g) { out.push(`${where}: not one of ${stage}'s statements`); continue; }
      if (sids.has(sid)) out.push(`${where}: named twice`);
      sids.add(sid);
      if (s.Effect !== "Allow") out.push(`${where}: Effect ${json(s.Effect)}`);
      for (const k of Object.keys(s)) if (!["Sid", "Effect", "Action", "Resource", "Condition"].includes(k)) out.push(`${where}: ${k} (cannot be read)`);
      const got = list(s.Action).map(String).sort();
      if (json(got) !== json([...g.actions].sort())) out.push(`${where}: actions ${json(got)}, not exactly ${json([...g.actions].sort())}`);
      const res = list(render(s.Resource)).map(String).sort();
      if (json(res) !== json([...g.resources].sort())) out.push(`${where}: resources ${json(res)}, not exactly ${json([...g.resources].sort())}`);
      const cond = render(s.Condition);
      if (json(cond) !== json(g.conditions)) out.push(`${where}: conditions ${json(cond)}, not exactly ${json(g.conditions)}`);
    }
    for (const sid of Object.keys(want)) if (!sids.has(sid)) out.push(`${roleName(stage)}: statement ${sid} is missing`);
  }
  for (const s of STAGES) if (!seenRoles.has(s)) out.push(`${roleName(s)}: no policy`);
  return out;
}
