// PF-8b's checks over a synthesized template: pure functions returning plain-words findings (empty = pass), run on the
// real stacks (must pass) and on broken copies (must fail) by test/service.test.ts, as PF-8a's checks.ts does.
import type { Template } from "./checks.ts";
import { CERT_ARN_PATTERN, CHALLENGE_MINUTES, NO_DOMAIN, SES_SENDER_PATTERN, SES_SEND_ACTIONS, SIGN_IN_ACTIONS, STAFF_REFRESH_MINUTES, SYSTEM_IDENTITY_STAGES, SYSTEM_SIGN_IN_ACTIONS, importedSecretName, templateStage, SOCIAL_SIGN_IN_ACTIONS, SOCIAL_CALLBACK_PATH, SOCIAL_SIGN_OUT_PATH, SOCIAL_SECRET_NAME, SOCIAL_CODE_KEY, GOOGLE_SIGNIN_CLIENT_PATTERN, GUID_PATTERN, MICROSOFT_PROVIDER, socialDomainPrefix, googleSignInSecretName, microsoftSignInSecretName } from "./service.ts";
import { DISTRIBUTION_ID, EDGE, HSTS_SECONDS, LB_IDLE_SECONDS, ORIGIN_HEADER, ORIGIN_KEEPALIVE_SECONDS, ORIGIN_READ_SECONDS, PREFIX_LIST_PATTERN, VIEWER_TLS_HEADER, VIEWER_TLS_OK } from "./edge.ts";
import { edgeLogBuckets, lockedBuckets, ownKey, scanRolesOf } from "./checks.ts";
import { webAclArnPattern, webAclName } from "./waf.ts";
import { MALWARE_SCAN_SERVICE, MANAGED_RULE, VALIDATION_OBJECT } from "./malware-scan.ts";
import { ARCHIVE_WRITE_ONLY_ROLE, archiveIds } from "./audit-archive.ts";
export { SIGN_IN_ACTIONS, SYSTEM_SIGN_IN_ACTIONS, SOCIAL_SIGN_IN_ACTIONS };

type Res = { Type: string; Properties?: Record<string, unknown> };
/** A nested template value by path (unknown when any step is missing). */
const g = (o: unknown, ...k: string[]): unknown => k.reduce<unknown>((v, x) => (v && typeof v === "object" ? (v as Record<string, unknown>)[x] : undefined), o);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
type Container = { Name: string; Command?: string[]; Environment?: { Name: string; Value: unknown }[]; Secrets?: { Name: string; ValueFrom: unknown }[] };
const all = (t: Template, type: string) => Object.entries((t.Resources ?? {}) as Record<string, Res>).filter(([, r]) => r.Type === type);
const json = (v: unknown) => JSON.stringify(v ?? null);
const refId = (v: unknown) => { const o = v as { Ref?: string; "Fn::GetAtt"?: [string, string] } | undefined; return o?.Ref ?? o?.["Fn::GetAtt"]?.[0]; };
const containers = (r: Res) => arr(r.Properties?.ContainerDefinitions) as Container[];
const env = (c: Container) => new Map((c.Environment ?? []).map((e) => [e.Name, e.Value]));
const secretName = (t: Template, v: unknown) => { const id = refId(v); const r = id ? t.Resources?.[id] : undefined; return r?.Type === "AWS::SecretsManager::Secret" ? String(r.Properties?.Name ?? `(generated ${id})`) : importedSecretName(v, templateStage(t)); }; // R1.43 part 0: or one of its own stage's STAGE_SECRETS, imported by name
// A value that looks like a credential, wherever it sits in a plain value; a dynamic reference ({{resolve:…}}, what
// unsafeUnwrap() writes) puts the secret's value into the resource in plain text, so it counts too (break M-1).
export const CREDENTIAL = /(?:^|[^A-Za-z])(sk|rk)_(test|live)_|whsec_|postgres(ql)?:\/\/[^\s/]*:[^\s/@]+@|-----BEGIN|AKIA[0-9A-Z]{16}|GOCSPX-|\{\{resolve:(secretsmanager|ssm-secure):/;
/** Does an IAM Action value allow reading a secret's value (exact, secretsmanager:*, a Get* glob, or *)? (break M-2) */
const covers = (action: unknown, ...wanted: string[]) => arr(Array.isArray(action) ? action : [action]).some((a) => typeof a === "string"
  && wanted.some((w) => new RegExp(`^${a.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i").test(w))); // IAM globs (re-break n2)
const readsSecret = (action: unknown) => covers(action, "secretsmanager:GetSecretValue");
const decrypts = (action: unknown) => covers(action, "kms:Decrypt", "kms:CreateGrant");
/** Managed policies a role in this stack may carry: PF-8rc's AWS Backup role's two (checks.ts MANAGED_ALLOW). */
const MANAGED_OK = [/:iam::aws:policy\/(service-role\/AWSBackupServiceRolePolicyForBackup|AWSBackupServiceRolePolicyForS3Backup)"/];

/** The task definitions by job: the one the ECS service runs, and the one-off migration task (`prisma migrate deploy`). */
export function taskDefinitions(t: Template): { service?: [string, Res]; migration?: [string, Res] } {
  const tds = all(t, "AWS::ECS::TaskDefinition");
  const svcTd = refId(all(t, "AWS::ECS::Service")[0]?.[1].Properties?.TaskDefinition);
  return {
    service: tds.find(([id]) => id === svcTd),
    migration: tds.find(([id, r]) => id !== svcTd && containers(r).some((c) => json(c.Command).includes('"migrate","deploy"'))),
  };
}

/** Exactly two task definitions (the service's, the migration's), and every container runs this stack's one repository
 *  at the one digest parameter, in CDK's exact URI form: no other registry, tag or sidecar image (re-break RC-1). */
export function imageFindings(t: Template): string[] {
  const tds = all(t, "AWS::ECS::TaskDefinition"), { service, migration } = taskDefinitions(t);
  const out = tds.length === 2 && service && migration ? [] : [`${tds.length} task definitions, not exactly the service's and the migration's`];
  const repos = all(t, "AWS::ECR::Repository").map(([id]) => id), digests = Object.entries((t.Parameters ?? {}) as Record<string, { AllowedPattern?: string }>).filter(([, p]) => p.AllowedPattern === "^sha256:[a-f0-9]{64}$").map(([k]) => k);
  const part = (i: number) => ({ "Fn::Select": [i, { "Fn::Split": [":", { "Fn::GetAtt": [repos[0], "Arn"] }] }] });
  const want = json({ "Fn::Join": ["", [part(4), ".dkr.ecr.", part(3), ".", { Ref: "AWS::URLSuffix" }, "/", { Ref: repos[0] }, "@", { Ref: digests[0] }]] });
  for (const [id, td] of tds) for (const c of containers(td)) if (repos.length !== 1 || digests.length !== 1 || json(g(c, "Image")) !== want) out.push(`${id}/${c.Name}: image ${json(g(c, "Image")).slice(0, 80)} is not this stack's repository at the digest`);
  return out;
}

/** PF-24's loader (api/src/platform/config/settings.ts) as text: each setting's name, whether it is secret and required. */
export function loaderSettings(source: string): { name: string; secret: boolean; required: boolean }[] {
  return [...source.matchAll(/\b(s|opt)\("[^"]+", "([A-Z0-9_]+)", (true|false)/g)].map((m) => ({ name: m[2], secret: m[3] === "true", required: m[1] === "s" }));
}

/** The service's task: PLATFORM_ENVIRONMENT=production and PLATFORM_IDENTITY=cognito set explicitly; every required
 *  loader setting supplied; every secret one (and APP_DATABASE_URL) only as a Secrets Manager reference of this stack;
 *  no plain value of any task definition looks like a credential. */
export function taskSettingFindings(t: Template, settings: { name: string; secret: boolean; required: boolean }[], stage: "staging" | "production" = "production"): string[] {
  const out: string[] = [];
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const c = containers(service[1])[0];
  const e = env(c), s = new Map((c.Secrets ?? []).map((x) => [x.Name, x.ValueFrom]));
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) for (const k of containers(td)) {
    if (g(k, "EnvironmentFiles") !== undefined) out.push(`${id}/${k.Name}: an environment file (values from S3, unchecked)`); // review M1
    if (td === service[1] && k !== c) for (const x of k.Environment ?? []) if (settings.some((y) => y.secret && y.name === x.Name)) out.push(`${id}/${k.Name}: ${x.Name}: a secret given as a plain environment value`);
  }
  const want = stage === "production" ? "production" : "test"; // staging never accepts a live Stripe key (Lead 13 ruling 3)
  if (e.get("PLATFORM_ENVIRONMENT") !== want) out.push(`PLATFORM_ENVIRONMENT is ${json(e.get("PLATFORM_ENVIRONMENT"))}, not "${want}" (rev 16.5: set explicitly)`);
  if (e.has("PLATFORM_SAMPLE_SEED") || s.has("PLATFORM_SAMPLE_SEED")) out.push("PLATFORM_SAMPLE_SEED is set: no Sample firms on AWS");
  if (e.get("PLATFORM_IDENTITY") !== "cognito") out.push(`PLATFORM_IDENTITY is ${json(e.get("PLATFORM_IDENTITY"))}, not "cognito"`);
  for (const x of settings) if (x.required && !e.has(x.name) && !s.has(x.name)) out.push(`${x.name}: required by PF-24's loader, not supplied`);
  // R1.43 part 0 (break F2): the Google client is a pair, both or neither, as the loader takes it
  const pair = ["PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"], has = (n: string) => e.has(n) || s.has(n);
  if (pair.some(has)) for (const n of pair) if (!has(n)) out.push(`${n}: missing, half of the Google client pair (PF-24's loader would refuse to start)`);
  for (const name of [...settings.filter((x) => x.secret).map((x) => x.name), "APP_DATABASE_URL"]) {
    if (e.has(name)) out.push(`${name}: a secret given as a plain environment value`);
    if (s.has(name) && !secretName(t, s.get(name))) out.push(`${name}: not a Secrets Manager secret of this stack (${json(s.get(name))})`);
  }
  const secretNames = new Set([...settings.filter((x) => x.secret).map((x) => x.name), "APP_DATABASE_URL"]);
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) {
    for (const k of containers(td)) for (const v of k.Environment ?? []) {
      if (CREDENTIAL.test(json(v.Value))) out.push(`${id}/${k.Name}: ${v.Name} holds what looks like a credential`);
      else if (secretNames.has(v.Name) && id !== service[0]) out.push(`${id}/${k.Name}: ${v.Name}: a secret given as a plain environment value`);
    }
    const { Secrets: _s, Environment: _e, ...rest } = { ...(containers(td)[0] ?? {}), others: containers(td).slice(1), task: { ...td.Properties, ContainerDefinitions: undefined } };
    if (CREDENTIAL.test(json(rest))) out.push(`${id}: a credential outside the environment (command, log settings or another field; re-break RM-1)`);
  }
  for (const [id, r] of all(t, "AWS::SecretsManager::Secret")) if (r.Properties?.SecretString !== undefined) out.push(`${id}: a secret value written into the template`);
  for (const [id, r] of Object.entries(t.Resources ?? {})) {
    if (r.Type === "AWS::ECS::TaskDefinition") continue; // already read above
    // the one place a dynamic reference belongs: the database's master password, which RDS keeps and never shows
    const { MasterUserPassword: _pw, ...rest } = (r.Type === "AWS::RDS::DBInstance" ? r.Properties : r.Type === "AWS::Cognito::UserPoolIdentityProvider" ? withoutProviderSecret(r.Properties, stage) : { all: r.Properties }) ?? {};
    if (/\{\{resolve:(secretsmanager|ssm-secure):/.test(json(rest))) out.push(`${id}: a dynamic secret reference puts a value into ${r.Type}`);
  }
  return out;
}

/** Who reads which secret: each task definition's execution role may read exactly the secrets its containers reference
 *  and no principal else may read any secret, whatever form the grant takes (a policy, a role's inline or managed policy,
 *  a secret's resource policy, an action glob); the stack's key lets nothing but the account root (IAM) decrypt outside
 *  Secrets Manager (break M-2: that key also encrypts the database, the buckets and the images). */
export function secretReadFindings(t: Template): string[] {
  const out: string[] = [], stage = templateStage(t); // R1.43 part 0: an imported secret only of this stack's own stage
  type St = { Effect?: string; Action?: unknown; Resource?: unknown; Principal?: unknown; Condition?: unknown };
  const grants: { role: string; res: string[]; from: string }[] = [];
  const add = (roles: unknown[], doc: unknown, from: string) => {
    for (const st of arr(g(doc, "Statement")) as St[] & { NotAction?: unknown }[]) if (st.Effect !== "Deny" && (st as { NotAction?: unknown }).NotAction !== undefined) out.push(`${from}: an Allow with NotAction (unreadable; re-break n2)`);
    for (const st of arr(g(doc, "Statement")) as St[]) if (st.Effect !== "Deny" && readsSecret(st.Action))
      for (const role of roles.map((r) => refId(r) ?? json(r))) grants.push({ role, res: arr(Array.isArray(st.Resource) ? st.Resource : [st.Resource]).map((x) => refId(x) ?? importedSecretName(x, stage, true) ?? json(x)), from });
  };
  const holders = (p: Res) => [...arr(p.Properties?.Roles), ...arr(p.Properties?.Users).map((u) => `user ${json(u)}`), ...arr(p.Properties?.Groups).map((x) => `group ${json(x)}`)]; // re-break RM-2
  for (const [id, p] of [...all(t, "AWS::IAM::Policy"), ...all(t, "AWS::IAM::ManagedPolicy")]) add(holders(p), p.Properties?.PolicyDocument, id);
  for (const [id, p] of [...all(t, "AWS::IAM::RolePolicy"), ...all(t, "AWS::IAM::UserPolicy"), ...all(t, "AWS::IAM::GroupPolicy")]) add([p.Properties?.RoleName ?? `holder ${json(p.Properties?.UserName ?? p.Properties?.GroupName)}`], p.Properties?.PolicyDocument, id);
  for (const [id, r] of all(t, "AWS::IAM::Role")) {
    for (const ip of arr(r.Properties?.Policies)) add([{ Ref: id }], g(ip, "PolicyDocument"), `${id} inline`);
    for (const m of arr(r.Properties?.ManagedPolicyArns)) if (!MANAGED_OK.some((re) => re.test(json(m)))) out.push(`${id}: carries a managed policy not on the allow list (${json(m)})`);
  }
  for (const [id] of [...all(t, "AWS::SecretsManager::ResourcePolicy"), ...all(t, "AWS::IAM::User"), ...all(t, "AWS::IAM::Group")]) out.push(`${id}: a secret resource policy, user or group (none is expected)`);
  const execs = new Map<string, Set<string>>();
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) {
    const exec = refId(td.Properties?.ExecutionRoleArn);
    const wanted = new Set(containers(td).flatMap((c) => (c.Secrets ?? []).map((x) => refId(x.ValueFrom) ?? importedSecretName(x.ValueFrom, stage) ?? json(x.ValueFrom))));
    if (!exec) { if (wanted.size) out.push(`${id}: secrets but no execution role`); continue; }
    execs.set(exec, wanted);
    const trust = g(t.Resources?.[exec], "Properties", "AssumeRolePolicyDocument");
    if (json(trust) !== '{"Statement":[{"Action":"sts:AssumeRole","Effect":"Allow","Principal":{"Service":"ecs-tasks.amazonaws.com"}}],"Version":"2012-10-17"}') out.push(`${id}: execution role may be assumed by more than ECS tasks (${json(trust)})`);
    const got = new Set(grants.filter((x) => x.role === exec).flatMap((x) => x.res));
    for (const w of wanted) if (!got.has(w)) out.push(`${id}: execution role cannot read ${w}`);
  }
  for (const x of grants) {
    const wanted = execs.get(x.role);
    if (!wanted) out.push(`${x.from}: ${x.role} may read secrets (${x.res.join(", ")}); only an execution role may`);
    else for (const r of x.res) if (!wanted.has(r)) out.push(`${x.from}: execution role ${x.role} reads ${r}, which its task does not use`);
  }
  const ROOT = /^\{"AWS":\{"Fn::Join":\["",\["arn:(aws|",\{"Ref":"AWS::Partition"\},")?:iam::",\{"Ref":"AWS::AccountId"\},":root"\]\]\}\}$/; // this account only (re-review n3)
  for (const [id, k] of all(t, "AWS::KMS::Key")) for (const st of arr(g(k.Properties, "KeyPolicy", "Statement")) as St[]) {
    if (st.Effect === "Deny" || !decrypts(st.Action)) continue;
    if (!ROOT.test(json(st.Principal)) && !/"kms:ViaService":"secretsmanager\.ca-central-1\.amazonaws\.com"/.test(json(st.Condition))) out.push(`${id}: key policy lets ${json(st.Principal)} decrypt outside a service (no kms:ViaService)`);
  }
  return out;
}

/** Nothing public but the load balancer on 80 and 443: tasks get no public address, and only the load balancer's
 *  security group takes traffic from anywhere (break m1). */
export function exposureFindings(t: Template): string[] {
  const out: string[] = [];
  for (const [id, r] of all(t, "AWS::ECS::Service")) if (g(r.Properties, "NetworkConfiguration", "AwsvpcConfiguration", "AssignPublicIp") !== "DISABLED") out.push(`${id}: tasks get a public address`);
  const lbSgs = new Set(all(t, "AWS::ElasticLoadBalancingV2::LoadBalancer").flatMap(([, lb]) => arr(lb.Properties?.SecurityGroups).map(refId)));
  const rules: [string, string | undefined, Record<string, unknown>][] = [
    ...all(t, "AWS::EC2::SecurityGroup").flatMap(([id, sg]) => arr(sg.Properties?.SecurityGroupIngress).map((x) => [id, id, x as Record<string, unknown>] as [string, string, Record<string, unknown>])),
    ...all(t, "AWS::EC2::SecurityGroupIngress").map(([id, x]) => [id, refId(x.Properties?.GroupId), x.Properties ?? {}] as [string, string | undefined, Record<string, unknown>]),
  ];
  for (const [id, sg, x] of rules) if (x.CidrIp === "0.0.0.0/0" || x.CidrIpv6 === "::/0")
    if (!(sg && lbSgs.has(sg) && x.IpProtocol === "tcp" && [80, 443].includes(Number(x.FromPort)) && x.FromPort === x.ToPort)) out.push(`${id}: open to the internet on ${json(x.FromPort)}-${json(x.ToPort)} (only the load balancer on 80 and 443 may be)`);
  return out;
}

/** The migration task holds the table owner's address and the service only the app role's (PF-12's split). */
export function roleFindings(t: Template, stage: string): string[] {
  const out: string[] = [];
  const { service, migration } = taskDefinitions(t);
  if (!migration) return ["no migration task (a task definition running prisma migrate deploy)"];
  if (!service) return ["no task definition run by the service"];
  const names = (td: Res) => new Map(containers(td).flatMap((c) => (c.Secrets ?? []).map((s) => [s.Name, secretName(t, s.ValueFrom)] as const)));
  const m = names(migration[1]), s = names(service[1]);
  const owner = `xr/${stage}/DATABASE_OWNER_URL`, app = `xr/${stage}/APP_DATABASE_URL`;
  if (m.get("DATABASE_URL") !== owner) out.push(`migration task's DATABASE_URL is ${json(m.get("DATABASE_URL"))}, not the owner's address`);
  if ([...m.values()].includes(app)) out.push("migration task holds the app role's address");
  // requests run as the app role (APP_DATABASE_URL, firm-scope.ts); DATABASE_URL is the job runner's (platform-jobs.ts)
  if (s.get("DATABASE_URL") !== owner) out.push(`service's DATABASE_URL is ${json(s.get("DATABASE_URL"))}: the job runner needs the owner's address (re-review n1)`);
  if (s.get("APP_DATABASE_URL") !== app) out.push(`service's APP_DATABASE_URL is ${json(s.get("APP_DATABASE_URL"))}, not the app role's address`);
  for (const [n, v] of s) if (v === owner && n !== "DATABASE_URL") out.push(`service's ${n} holds the owner's address`);
  for (const [n, v] of s) if (v?.startsWith("(generated")) out.push(`service's ${n} holds the database admin's secret`);
  return out;
}

/** At least `min` tasks, in subnets of at least two zones, on Fargate. */
export function spreadFindings(t: Template, min = 2): string[] {
  const svcs = all(t, "AWS::ECS::Service");
  if (svcs.length === 0) return ["no ECS service"];
  return svcs.flatMap(([id, r]) => {
    const p = r.Properties ?? {}, out: string[] = [];
    if (!(Number(p.DesiredCount) >= min)) out.push(`${id}: ${json(p.DesiredCount)} tasks, fewer than ${min}`);
    if (p.LaunchType !== "FARGATE") out.push(`${id}: not on Fargate`);
    const subnets = arr(g(p, "NetworkConfiguration", "AwsvpcConfiguration", "Subnets")).map(refId);
    const zones = new Set(subnets.map((s) => json(s && g(t.Resources?.[s], "Properties", "AvailabilityZone"))));
    if (zones.size < 2) out.push(`${id}: its subnets span ${zones.size} zone(s), not two`);
    return out;
  });
}

const TLS12_PLUS = /^ELBSecurityPolicy-(TLS13-1-[23]-|TLS-1-2-|FS-1-2-)/;
/** Every listener is HTTPS with a certificate and a TLS 1.2+ policy, or HTTP whose only actions redirect to HTTPS. */
export function listenerFindings(t: Template): string[] {
  const out: string[] = [];
  const ls = all(t, "AWS::ElasticLoadBalancingV2::Listener");
  if (!ls.some(([, l]) => l.Properties?.Protocol === "HTTPS")) out.push("no HTTPS listener");
  for (const [id, l] of ls) {
    const p = l.Properties ?? {};
    if (p.Protocol === "HTTPS") {
      if (!TLS12_PLUS.test(String(p.SslPolicy))) out.push(`${id}: TLS policy ${json(p.SslPolicy)} allows below TLS 1.2`);
      if (!arr(p.Certificates).length) out.push(`${id}: no certificate`);
      continue;
    }
    const rules = all(t, "AWS::ElasticLoadBalancingV2::ListenerRule").filter(([, r]) => refId(r.Properties?.ListenerArn) === id);
    const actions = [...arr(p.DefaultActions), ...rules.flatMap(([, r]) => arr(r.Properties?.Actions))] as { Type: string; RedirectConfig?: { Protocol?: string } }[];
    if (!actions.length || actions.some((a) => a.Type !== "redirect" || a.RedirectConfig?.Protocol !== "HTTPS" || ![undefined, "#{host}"].includes(g(a.RedirectConfig, "Host") as string))) out.push(`${id}: plain ${json(p.Protocol)} on ${json(p.Port)} answers with more than a redirect to HTTPS`);
  }
  return out;
}

/** A DNS-validated wildcard certificate for `*.<domain>` on the HTTPS listener, and `*.<domain>` pointing at the load balancer. */
export function wildcardFindings(t: Template, domain: string): string[] {
  const out: string[] = [];
  const cert = all(t, "AWS::CertificateManager::Certificate").find(([, c]) => c.Properties?.DomainName === `*.${domain}`);
  if (!cert) return [`no certificate for *.${domain}`];
  if (cert[1].Properties?.ValidationMethod !== "DNS") out.push(`*.${domain} certificate is not DNS-validated`);
  if (!all(t, "AWS::ElasticLoadBalancingV2::Listener").some(([, l]) => l.Properties?.Protocol === "HTTPS" && json(l.Properties?.Certificates).includes(`"${cert[0]}"`))) out.push(`*.${domain} certificate is on no HTTPS listener`);
  const rec = all(t, "AWS::Route53::RecordSet").find(([, r]) => r.Properties?.Name === `*.${domain}.` && r.Properties?.Type === "A");
  if (!rec || !all(t, "AWS::ElasticLoadBalancingV2::LoadBalancer").some(([lb]) => json(rec[1].Properties?.AliasTarget).includes(`"${lb}"`))) out.push(`*.${domain} does not point at the load balancer`);
  return out;
}

/** SES: the identity signs with DKIM (no key length other than 2048-bit, PL-4 and STAGING-DKIM-UNBLOCK: the template
 * carries none, SES's Easy DKIM default is 2048; its three CNAMEs published), SPF on the MAIL FROM domain, a DMARC record. */
export function mailFindings(t: Template, domain: string): string[] {
  const out: string[] = [];
  const ids = all(t, "AWS::SES::EmailIdentity").filter(([, r]) => r.Properties?.EmailIdentity === domain);
  if (!ids.length) return [`no SES identity for ${domain}`];
  const [id, r] = ids[0];
  if (g(r.Properties, "DkimAttributes", "SigningEnabled") !== true) out.push(`${id}: DKIM signing off`);
  const keyLength = g(r.Properties, "DkimSigningAttributes", "NextSigningKeyLength");
  if (keyLength !== undefined && keyLength !== "RSA_2048_BIT") out.push(`${id}: DKIM key length ${JSON.stringify(keyLength)}, not RSA_2048_BIT`);
  const recs = all(t, "AWS::Route53::RecordSet").map(([, x]) => x.Properties ?? {});
  if (recs.filter((x) => x.Type === "CNAME" && json(x.Name).includes(`"${id}"`) && json(x.Name).includes("DkimDNSTokenName")).length !== 3) out.push(`${id}: the three DKIM records are not published`);
  const from = g(r.Properties, "MailFromAttributes", "MailFromDomain");
  if (!from || !recs.some((x) => x.Type === "TXT" && x.Name === `${from}.` && /v=spf1 (?![^"]*\+all)[^"]*[-~]all/.test(json(x.ResourceRecords)))) out.push(`${id}: no SPF record ending ~all or -all on a MAIL FROM domain`);
  if (!recs.some((x) => x.Type === "TXT" && x.Name === `_dmarc.${domain}.` && json(x.ResourceRecords).includes("v=DMARC1"))) out.push(`no DMARC record for ${domain}`);
  return out;
}

/** Three separate Cognito pools (staff, own-staff, clients), each with its own app client; both staff pools need two-step.
 *  QA-643: on a stack with a domain both staff pools also take a passkey with user verification in place of password plus
 *  app (`domain` is the stack's domain, or NO_DOMAIN: then no staff pool may offer passkeys, having no relying party). */
export function poolFindings(t: Template, stage: string, domain: string): string[] {
  const out: string[] = [];
  const pools = all(t, "AWS::Cognito::UserPool");
  const want = ["staff", "own-staff", "clients"].map((n) => `xr-${stage}-${n}`);
  const names = pools.map(([, p]) => String(p.Properties?.UserPoolName));
  if (json([...names].sort()) !== json([...want].sort())) out.push(`pools are ${json(names)}, not the three separate ${json(want)}`);
  // PF-4bp part 2: a client with a secret is a staff pool's Passkey client (checked in passkeyFindings); every pool still has
  // exactly one App client, the public one, with no secret
  const clients = all(t, "AWS::Cognito::UserPoolClient").filter(([, c]) => isAppClient(c)).map(([, c]) => refId(c.Properties?.UserPoolId));
  // review M2 (break B2): every client names its pool as a plain Ref to a pool of this stack, so the per-pool rules below see it
  for (const [id, c] of all(t, "AWS::Cognito::UserPoolClient")) {
    const u = c.Properties?.UserPoolId as { Ref?: unknown } | undefined;
    if (!(u && typeof u === "object" && Object.keys(u).length === 1 && typeof u.Ref === "string" && t.Resources?.[u.Ref]?.Type === "AWS::Cognito::UserPool")) out.push(`${id}: its pool ${json(u)} is not a plain Ref to a pool of this stack`);
  }
  for (const [id, p] of pools) {
    if (clients.filter((c) => c === id).length !== 1) out.push(`${id}: ${clients.filter((c) => c === id).length} app clients, not its own one`);
    if (/-(own-)?staff$/.test(String(p.Properties?.UserPoolName)) && p.Properties?.MfaConfiguration !== "ON") out.push(`${id}: a staff pool without required two-step sign-in`);
    if (p.Properties?.DeletionProtection !== "ACTIVE") out.push(`${id}: deletion protection off`);
    if (g(p.Properties, "AdminCreateUserConfig", "AllowAdminCreateUserOnly") !== true) out.push(`${id}: anyone may sign up (break m2)`);
    if (/-(own-)?staff$/.test(String(p.Properties?.UserPoolName))) out.push(...passkeyFindings(t, id, p, domain));
    else if (g(p.Properties, "Policies", "SignInPolicy") !== undefined || Object.keys(p.Properties ?? {}).some((k) => k.startsWith("WebAuthn"))) out.push(`${id}: sign-in factors or passkeys set on the clients' pool, which PF-4p has not decided`);
    if (!/-(own-)?staff$/.test(String(p.Properties?.UserPoolName)) && passkeyClients(t, id).length) out.push(`${id}: a Passkey client on the clients' pool, which PF-4p has not decided`);
  }
  // break m3, kept by SOCIAL-SIGN-IN: OAuth flows only on the staff pool's one Social client, with its domain and our exact callback
  out.push(...socialFindings(t, stage));
  const svc = taskDefinitions(t).service, poolEnv = svc && env(containers(svc[1])[0]).get("PLATFORM_COGNITO_USER_POOL_ID");
  const staffPool = pools.find(([, p]) => String(p.Properties?.UserPoolName) === `xr-${stage}-staff`)?.[0];
  if (!staffPool || refId(poolEnv) !== staffPool) out.push(`the service signs staff in against ${json(poolEnv)}, not the staff pool (break m2)`);
  // PF-4bp part 2: with a domain the service names the staff pool's own Passkey client; with none, no passkey client at all
  const passkeyEnv = svc ? env(containers(svc[1])[0]).get("PLATFORM_COGNITO_PASSKEY_CLIENT_ID") : undefined, want2 = staffPool ? passkeyClients(t, staffPool)[0]?.[0] : undefined;
  if (domain === NO_DOMAIN ? passkeyEnv !== undefined : !want2 || refId(passkeyEnv) !== want2) out.push(`the service's passkey client is ${json(passkeyEnv)}, not ${domain === NO_DOMAIN ? "unset (no domain: no passkeys)" : "the staff pool's own Passkey client"} (PF-4bp)`);
  // break m4: the service's public client id is the staff pool's App client (no secret), never its Passkey client
  const appEnv = svc ? env(containers(svc[1])[0]).get("PLATFORM_COGNITO_CLIENT_ID") : undefined;
  const appClient = staffPool ? all(t, "AWS::Cognito::UserPoolClient").find(([, c]) => isAppClient(c) && refId(c.Properties?.UserPoolId) === staffPool)?.[0] : undefined;
  if (!appClient || json(appEnv) !== json({ Ref: appClient })) out.push(`the service's PLATFORM_COGNITO_CLIENT_ID is ${json(appEnv)}, not the staff pool's App client (PF-4bp break m4)`);
  // break M1: a client's secret (GetAtt ClientSecret) never appears in the template: not in a setting, an output or any
  // other property. It reaches the task only through Secrets Manager, so nobody who can read the stack can compute SECRET_HASH.
  const clientIds = new Set(all(t, "AWS::Cognito::UserPoolClient").map(([id]) => id));
  const walk = (v: unknown, where: string): void => {
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${where}[${i}]`)); return; }
    if (!v || typeof v !== "object") return;
    const ga = (v as Record<string, unknown>)["Fn::GetAtt"];
    const [res, attr] = Array.isArray(ga) ? ga : typeof ga === "string" ? ga.split(".") : [];
    if (typeof res === "string" && clientIds.has(res) && attr !== "ClientId") out.push(`${where}: reads ${res}.${json(attr)} (a client's secret, or an attribute nothing here needs), in plain template text (PF-4bp break M1)`);
    // re-check M1: Fn::Sub reads ${Resource.Attribute} inside its string (both forms: a string, or [string, variables])
    const sub = (v as Record<string, unknown>)["Fn::Sub"], text = Array.isArray(sub) ? sub[0] : sub;
    if (typeof text === "string") for (const [, r, a] of text.matchAll(/\$\{([A-Za-z0-9]+)\.([A-Za-z0-9.]+)\}/g))
      if (clientIds.has(r) && a !== "ClientId") out.push(`${where}: Fn::Sub reads ${r}.${json(a)} (a client's secret, or an attribute nothing here needs), in plain template text (PF-4bp break M1)`);
    for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
  };
  walk(t, "Template");
  // and its secret only by reference to xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET (supplied at deploy), never with no domain
  const passkeySecrets = svc ? (containers(svc[1])[0]?.Secrets ?? []).filter((x) => x.Name === "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET") : [];
  const wantName = `xr/${stage}/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`, gotNames = passkeySecrets.map((x) => secretName(t, x.ValueFrom));
  if (domain === NO_DOMAIN ? passkeySecrets.length !== 0 : json(gotNames) !== json([wantName])) out.push(`the service's passkey client secret comes from ${json(gotNames)}, not ${domain === NO_DOMAIN ? "nowhere (no domain: no passkeys)" : `[${json(wantName)}]`} (PF-4bp)`);
  return out;
}

/** PF-4bp part 2: a client with a secret (only our server can sign in with it: SECRET_HASH). */
const isPasskeyClient = (c: Res) => c.Properties?.GenerateSecret === true && !isSocialClient(c);
/** SOCIAL-SIGN-IN: the staff pool's Social client (a secret too, and the only client with OAuth flows), held by socialFindings. */
const isSocialClient = (c: Res) => /-staff-social$/.test(String(c.Properties?.ClientName)) || c.Properties?.AllowedOAuthFlowsUserPoolClient === true;
/** The public App client: no secret. */
const isAppClient = (c: Res) => c.Properties?.GenerateSecret !== true;
const passkeyClients = (t: Template, poolId: string) => all(t, "AWS::Cognito::UserPoolClient").filter(([, c]) => isPasskeyClient(c) && refId(c.Properties?.UserPoolId) === poolId);

/** QA-643 (PF-4b): one staff pool's sign-in factors (break round 1: each list exact, not "contains").
 *  Always: the authenticator app is the only second step (no email or SMS code, which the inbox or phone alone would
 *  pass) and no remembered device skips it. With a domain: first factors exactly a password and a passkey, user
 *  verification required, a verified passkey counting as both steps (MULTI_FACTOR_WITH_USER_VERIFICATION; never a
 *  passkey alone without verification), the relying party the stack's domain and a tier that has these (Essentials or
 *  Plus). With no domain: a password only and no passkey setting at all. Both (PF-4bs): its app client allows exactly the
 *  admin password flow and refresh, plus USER_AUTH with a domain (R1.5 PF-4bp-stg), a 15-minute challenge, no
 *  existence errors. */
function passkeyFindings(t: Template, id: string, p: Res, domain: string): string[] {
  const out: string[] = [], P = p.Properties ?? {};
  const first = arr(g(P, "Policies", "SignInPolicy", "AllowedFirstAuthFactors")).map(String);
  const client = all(t, "AWS::Cognito::UserPoolClient").find(([, c]) => isAppClient(c) && refId(c.Properties?.UserPoolId) === id)?.[1];
  const passkey = passkeyClients(t, id);
  const flows = arr(client?.Properties?.ExplicitAuthFlows).map(String).sort();
  if (json(arr(P.EnabledMfas)) !== json(["SOFTWARE_TOKEN_MFA"])) out.push(`${id}: second steps ${json(P.EnabledMfas)}, not the authenticator app only`);
  if (P.DeviceConfiguration !== undefined) out.push(`${id}: remembered devices ${json(P.DeviceConfiguration)} could skip the second step`);
  // PF-4bs (Lead 23, 24 Nov), both modes: only our API signs a staff member in (the admin password flow) and refreshes;
  // the separate SRP and password flows stay off; USER_AUTH only with a domain (R1.5 PF-4bp-stg: Cognito refuses the
  // passkey calls on a token from a client without it; it offers a password first factor itself, still with the app code,
  // or a verifying passkey, at Cognito around our door: the tech lead's acceptance asked on the PR); a challenge lasts
  // CHALLENGE_MINUTES; a refusal never says whether the person exists
  const wantFlows = domain === NO_DOMAIN ? ["ALLOW_ADMIN_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"] : ["ALLOW_ADMIN_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_AUTH"];
  if (json(flows) !== json(wantFlows)) out.push(`${id}: its app client allows ${json(flows)}, not ${domain === NO_DOMAIN ? "the admin password flow and refresh only (PF-4bs)" : "the admin password flow, refresh and USER_AUTH only (PF-4bs, R1.5 PF-4bp-stg)"}`);
  if (client?.Properties?.AuthSessionValidity !== CHALLENGE_MINUTES) out.push(`${id}: its app client's sign-in challenge lasts ${json(client?.Properties?.AuthSessionValidity)} minutes, not ${CHALLENGE_MINUTES}`);
  // PF-4br part 2 (AG1-D20 (2), the tech lead on #5530): the firm staff client's refresh token lasts 28 days
  // (STAFF_REFRESH_DAYS), in minutes; any other life or unit is a finding
  if (/-staff$/.test(String(P.UserPoolName)) && !/-own-staff$/.test(String(P.UserPoolName)) && (client?.Properties?.RefreshTokenValidity !== STAFF_REFRESH_MINUTES || g(client, "Properties", "TokenValidityUnits", "RefreshToken") !== "minutes"))
    out.push(`${id}: its app client's refresh token lasts ${json(client?.Properties?.RefreshTokenValidity)} ${json(g(client, "Properties", "TokenValidityUnits", "RefreshToken") ?? "days")}, not ${STAFF_REFRESH_MINUTES} minutes (PF-4br: 28 days, AG1-D20 (2))`);
  if (client?.Properties?.PreventUserExistenceErrors !== "ENABLED") out.push(`${id}: its app client tells whether a person exists (PreventUserExistenceErrors ${json(client?.Properties?.PreventUserExistenceErrors)})`);
  if (domain === NO_DOMAIN) {
    if (first.length && json(first) !== json(["PASSWORD"])) out.push(`${id}: first sign-in factors ${json(first)}, not a password only (no domain)`);
    if (P.WebAuthnRelyingPartyID !== undefined || P.WebAuthnFactorConfiguration !== undefined || P.WebAuthnUserVerification !== undefined) out.push(`${id}: passkeys on with no domain to be their relying party`);
    if (passkey.length) out.push(`${id}: ${passkey.length} Passkey client(s) with no domain to be their relying party`);
    return out;
  }
  // PF-4bp part 2 (concept r2.1 §5): exactly one Passkey client, with a secret, taking only USER_AUTH and refresh, with the
  // App client's 15-minute challenge, no existence errors and no OAuth
  if (passkey.length !== 1) out.push(`${id}: ${passkey.length} Passkey clients, not one (PF-4bp)`);
  for (const [cid, c] of passkey) {
    const f = arr(c.Properties?.ExplicitAuthFlows).map(String).sort();
    if (json(f) !== json(["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_AUTH"])) out.push(`${cid}: the Passkey client allows ${json(f)}, not USER_AUTH and refresh only (PF-4bp)`);
    if (c.Properties?.AuthSessionValidity !== CHALLENGE_MINUTES) out.push(`${cid}: the Passkey client's sign-in challenge lasts ${json(c.Properties?.AuthSessionValidity)} minutes, not ${CHALLENGE_MINUTES}`);
    if (c.Properties?.PreventUserExistenceErrors !== "ENABLED") out.push(`${cid}: the Passkey client tells whether a person exists`);
    if (c.Properties?.AllowedOAuthFlowsUserPoolClient === true || c.Properties?.CallbackURLs !== undefined) out.push(`${cid}: the Passkey client has OAuth flows or callbacks`);
    // PF-4br part 2 (Lead 45 on #5530): the firm staff pool's Passkey client keeps the App client's 28-day refresh life
    if (/-staff$/.test(String(P.UserPoolName)) && !/-own-staff$/.test(String(P.UserPoolName)) && (c.Properties?.RefreshTokenValidity !== STAFF_REFRESH_MINUTES || g(c, "Properties", "TokenValidityUnits", "RefreshToken") !== "minutes"))
      out.push(`${cid}: the Passkey client's refresh token lasts ${json(c.Properties?.RefreshTokenValidity)} ${json(g(c, "Properties", "TokenValidityUnits", "RefreshToken") ?? "days")}, not ${STAFF_REFRESH_MINUTES} minutes (PF-4br: 28 days, AG1-D20 (2))`);
  }
  if (json([...first].sort()) !== json(["PASSWORD", "WEB_AUTHN"])) out.push(`${id}: first sign-in factors ${json(first)}, not exactly a password and a passkey (QA-643)`);
  if (P.WebAuthnUserVerification !== "required") out.push(`${id}: passkey user verification ${json(P.WebAuthnUserVerification)}, not required`);
  if (P.WebAuthnFactorConfiguration !== "MULTI_FACTOR_WITH_USER_VERIFICATION") out.push(`${id}: a passkey is ${json(P.WebAuthnFactorConfiguration)}, not both steps with user verification (MULTI_FACTOR_WITH_USER_VERIFICATION)`);
  if (P.WebAuthnRelyingPartyID !== domain) out.push(`${id}: passkey relying party ${json(P.WebAuthnRelyingPartyID)}, not ${domain}`);
  if (!["ESSENTIALS", "PLUS"].includes(String(P.UserPoolTier))) out.push(`${id}: tier ${json(P.UserPoolTier)} has no passkey sign-in (Essentials or Plus)`);
  return out;
}

/** PF-8b F1 (AWS preflight, 21 Nov): the service's and the migration's containers each send their output with the awslogs
 *  driver to this stack's app log group (`/xr/<stage>/app`, PF-23c), in this stack's region, so R1.13's alarms and R1.15's
 *  log checks see the app's lines. No driver, another driver or another group is a finding. */
export function logFindings(t: Template, stage: string, region = "ca-central-1"): string[] {
  const groups = all(t, "AWS::Logs::LogGroup").filter(([, r]) => g(r, "Properties", "LogGroupName") === `/xr/${stage}/app`).map(([id]) => id);
  const { service, migration } = taskDefinitions(t), out: string[] = [];
  if (groups.length !== 1) out.push(`${groups.length} log groups named /xr/${stage}/app, not one`);
  for (const [what, td] of [["service", service], ["migration", migration]] as const) {
    if (!td) { out.push(`no ${what} task definition`); continue; }
    for (const c of containers(td[1])) {
      const lc = g(c, "LogConfiguration");
      if (g(lc, "LogDriver") !== "awslogs") out.push(`${what}/${c.Name}: log driver ${json(g(lc, "LogDriver"))}, not awslogs`);
      else if (refId(g(lc, "Options", "awslogs-group")) !== groups[0] || groups.length !== 1) out.push(`${what}/${c.Name}: logs to ${json(g(lc, "Options", "awslogs-group"))}, not /xr/${stage}/app`);
      else if (g(lc, "Options", "awslogs-region") !== region) out.push(`${what}/${c.Name}: logs in ${json(g(lc, "Options", "awslogs-region"))}, not ${region}`);
    }
  }
  // and the log actions CDK grants the execution roles name that one group's ARN and nothing else (review m1: the
  // bypass check only holds them to some resource of this stack)
  for (const [id, r] of all(t, "AWS::IAM::Policy")) for (const st of arr(g(r, "Properties", "PolicyDocument", "Statement"))) {
    const acts = arr(g(st, "Action")).concat(typeof g(st, "Action") === "string" ? [g(st, "Action")] : []);
    if (!acts.some((a) => typeof a === "string" && a.startsWith("logs:"))) continue;
    const res = g(st, "Resource"), want = json({ "Fn::GetAtt": [groups[0], "Arn"] });
    if (groups.length !== 1 || json(res) !== want) out.push(`${id}: allows ${acts.filter((a) => String(a).startsWith("logs:")).join(", ")} on ${json(res).slice(0, 80)}, not the /xr/${stage}/app group's ARN alone`);
  }
  return out;
}

/** PF-8b F2b: the service's task tells the app which domain firm addresses live under (PLATFORM_ADDRESS_SUFFIX), and it is
 *  exactly this stack's domain: the hosted zone's name and the wildcard certificate's base, so the host the load balancer
 *  is reached by is the host the app reads a firm from. */
export function addressSuffixFindings(t: Template, domain: string): string[] {
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const v = env(containers(service[1])[0]).get("PLATFORM_ADDRESS_SUFFIX"), out: string[] = [];
  if (v !== domain) out.push(`PLATFORM_ADDRESS_SUFFIX is ${json(v)}, not this stack's domain "${domain}"`);
  if (!all(t, "AWS::Route53::HostedZone").some(([, z]) => z.Properties?.Name === `${v}.`)) out.push(`PLATFORM_ADDRESS_SUFFIX ${json(v)} is no hosted zone of this stack`);
  if (!all(t, "AWS::CertificateManager::Certificate").some(([, c]) => c.Properties?.DomainName === `*.${v}`)) out.push(`PLATFORM_ADDRESS_SUFFIX ${json(v)} has no wildcard certificate in this stack`);
  return out;
}

/** PF-8b F3, no-domain mode (`-c xr:domain=none`, staging only): no hosted zone, DNS record, ACM-issued certificate or SES
 *  identity, and no SES grant but the sender's (SES-SENDER); every HTTPS listener serves the one imported certificate (xr:certArn, an ACM ARN in
 *  ca-central-1, written into the template; no parameter); the app's PLATFORM_ADDRESS_SUFFIX is the load balancer's AWS name, and the load
 *  balancer's fixed name is lower case (the loader refuses capitals). */
/** No domain (F3 and PF-8cf's edge mode): no hosted zone, DNS record, ACM-issued certificate or SES identity, and no SES
 *  grant but the sender's own (SES-SENDER: senderFindings). */
function domainlessFindings(t: Template): string[] {
  const out: string[] = [];
  for (const type of ["AWS::Route53::HostedZone", "AWS::Route53::RecordSet", "AWS::CertificateManager::Certificate", "AWS::SES::EmailIdentity"])
    for (const [id] of all(t, type)) out.push(`${id}: ${type} in no-domain mode`);
  out.push(...senderFindings(t, NO_DOMAIN));
  return out;
}

/** SES-SENDER (R1.1, Lead 46): the service's task sets PLATFORM_SES_SENDER (PF-24's loader refuses test or production
 *  without it, so no email would leave) to one bare address, once. A domain stack: an address of its own domain (the SES
 *  identity it verifies; mailFindings). No domain: the stack verifies nothing, so the task may send only as that address:
 *  exactly one SES statement, SES's two send actions on this account's ca-central-1 identity of that address (and, with
 *  xr:sesIdentity, of that address's own domain: SIGNUP-NO-EMAIL), on the service's task role; no other SES action,
 *  identity or role. */
export function senderFindings(t: Template, domain: string): string[] {
  const out: string[] = [];
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const vals = containers(service[1]).flatMap((c) => (c.Environment ?? []).filter((e) => e.Name === "PLATFORM_SES_SENDER").map((e) => e.Value));
  const v = vals[0];
  if (vals.length !== 1) out.push(`PLATFORM_SES_SENDER is set ${vals.length} times on the service's task, not once (PF-24's loader refuses test or production without it)`);
  if (vals.length && (typeof v !== "string" || !SES_SENDER_PATTERN.test(v))) out.push(`PLATFORM_SES_SENDER is ${json(v)}, not one bare email address`);
  const sender = typeof v === "string" ? v : "";
  const statements: [string, Record<string, unknown>, string[]][] = [];   // [policy, statement, roles]
  for (const [id, r] of all(t, "AWS::IAM::Policy")) for (const st of arr(g(r, "Properties", "PolicyDocument", "Statement")) as Record<string, unknown>[])
    if (json(st.Action).includes('"ses:')) statements.push([id, st, arr(r.Properties?.Roles).map((x) => refId(x) ?? json(x))]);
  for (const [, r] of all(t, "AWS::IAM::Role")) for (const ip of arr(r.Properties?.Policies)) if (json(g(ip, "PolicyDocument")).includes('"ses:')) out.push("an SES grant inline on a role (only the task role's policy may hold the sender's)");
  if (domain !== NO_DOMAIN) {
    if (sender && !sender.toLowerCase().endsWith(`@${domain}`)) out.push(`PLATFORM_SES_SENDER ${json(sender)} is not an address @${domain}, the SES identity this stack verifies`);
    return out;
  }
  const role = refId(service[1].Properties?.TaskRoleArn) ?? "";
  const arnOf = (name: string) => ({ "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, ":ses:ca-central-1:", { Ref: "AWS::AccountId" }, `:identity/${name}`]] });
  // SIGNUP-NO-EMAIL: the address alone, or the address and its own domain's identity (xr:sesIdentity), never another
  const identity = json(arnOf(sender)), withDomain = json([arnOf(sender), arnOf(sender.slice(sender.lastIndexOf("@") + 1))]);
  if (statements.length !== 1) out.push(`${statements.length} SES statements in no-domain mode, not one: the task's send grant on the sender's identity`);
  for (const [id, st, roles] of statements) {
    if (st.Effect !== "Allow" || st.Condition !== undefined || st.NotAction !== undefined || st.NotResource !== undefined) out.push(`${id}: an SES statement that is not a plain Allow`);
    if (json([...arr(Array.isArray(st.Action) ? st.Action : [st.Action])].sort()) !== json([...SES_SEND_ACTIONS].sort())) out.push(`${id}: allows ${json(st.Action)}, not exactly ${SES_SEND_ACTIONS.join(" and ")}`);
    if (json(st.Resource) !== identity && json(st.Resource) !== withDomain) out.push(`${id}: an SES grant on ${json(st.Resource)}, not only the sender's identity (PLATFORM_SES_SENDER) in ca-central-1`);
    if (json(roles) !== json([role])) out.push(`${id}: the SES grant is on ${json(roles)}, not only the service's task role`);
  }
  return out;
}

export function noDomainFindings(t: Template): string[] {
  const out = domainlessFindings(t);
  const https = all(t, "AWS::ElasticLoadBalancingV2::Listener").filter(([, l]) => l.Properties?.Protocol === "HTTPS");
  if (!https.length) out.push("no HTTPS listener");
  for (const [id, l] of https) {
    const certs = arr(l.Properties?.Certificates), arn = g(certs[0], "CertificateArn");
    if (certs.length !== 1 || typeof arn !== "string" || !CERT_ARN_PATTERN.test(arn)) out.push(`${id}: serves ${json(l.Properties?.Certificates)}, not one imported ACM certificate in ca-central-1`);
  }
  // port 80 still answers only with the HTTPS redirect (break 5: the listener sits beside the early return)
  const http = all(t, "AWS::ElasticLoadBalancingV2::Listener").filter(([, l]) => l.Properties?.Port === 80);
  if (http.length !== 1 || g(arr(http[0][1].Properties?.DefaultActions)[0], "RedirectConfig", "Protocol") !== "HTTPS") out.push("port 80 does not redirect to HTTPS");
  const lbs = all(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), { service } = taskDefinitions(t);
  const v = service ? env(containers(service[1])[0]).get("PLATFORM_ADDRESS_SUFFIX") : undefined;
  if (lbs.length !== 1 || json(v) !== json({ "Fn::GetAtt": [lbs[0][0], "DNSName"] })) out.push(`PLATFORM_ADDRESS_SUFFIX is ${json(v)}, not the load balancer's AWS name`);
  for (const [id, lb] of lbs) if (typeof lb.Properties?.Name !== "string" || !/^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$/.test(lb.Properties.Name as string)) out.push(`${id}: name ${json(lb.Properties?.Name)} is not fixed lower case`);
  return out;
}

/** PF-F1c: the service's task uses the cloud FilesPort (api/src/platform/files/choose.ts) on the documents bucket: it
 *  sets PLATFORM_FILES=s3, the bucket, the bucket's own KMS key and the home region, and takes the link key as a secret;
 *  its role may get and put firm keys (`<bucket>/*\/*`) of that bucket and list it, and use that key only through S3 in
 *  the home region. No other S3 or KMS grant (no delete, no other bucket, no key outside S3). */
export function filesTaskFindings(t: Template, region = "ca-central-1"): string[] {
  const out: string[] = [];
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const c = containers(service[1])[0], e = env(c);
  const bucketId = refId(e.get("PLATFORM_FILES_BUCKET"));
  const bucket = bucketId ? t.Resources?.[bucketId] : undefined;
  if (e.get("PLATFORM_FILES") !== "s3") out.push(`PLATFORM_FILES is ${json(e.get("PLATFORM_FILES"))}, not "s3"`);
  if (!bucket || bucket.Type !== "AWS::S3::Bucket" || !bucketId!.startsWith("DocumentsBucket") || json(e.get("PLATFORM_FILES_BUCKET")) !== json({ Ref: bucketId })) out.push(`PLATFORM_FILES_BUCKET is ${json(e.get("PLATFORM_FILES_BUCKET"))}, not this stack's documents bucket`);
  const keyId = refId(g(arr(g(bucket?.Properties, "BucketEncryption", "ServerSideEncryptionConfiguration"))[0], "ServerSideEncryptionByDefault", "KMSMasterKeyID"));
  if (!keyId || json(e.get("PLATFORM_FILES_KMS_KEY_ID")) !== json({ "Fn::GetAtt": [keyId, "Arn"] })) out.push(`PLATFORM_FILES_KMS_KEY_ID is ${json(e.get("PLATFORM_FILES_KMS_KEY_ID"))}, not the bucket's own KMS key`);
  if (e.get("PLATFORM_FILES_REGION") !== region) out.push(`PLATFORM_FILES_REGION is ${json(e.get("PLATFORM_FILES_REGION"))}, not ${region}`);
  if (!(c.Secrets ?? []).some((x) => x.Name === "PLATFORM_FILES_LINK_KEY" && secretName(t, x.ValueFrom))) out.push("PLATFORM_FILES_LINK_KEY is not a Secrets Manager secret of this stack (PLATFORM_FILES=s3 refuses to start without it)");
  const linkSecret = (c.Secrets ?? []).find((x) => x.Name === "PLATFORM_FILES_LINK_KEY");
  const ls = linkSecret ? t.Resources?.[refId(linkSecret.ValueFrom) ?? ""] : undefined;
  if (ls && g(ls.Properties, "GenerateSecretString", "SecretStringTemplate") !== undefined) out.push("PLATFORM_FILES_LINK_KEY is made from a template (a JSON placeholder the loader would take as a key), not random");
  // the grants (review M1): every S3 or KMS statement that reaches any ECS task role, by a policy attached to it (inline
  // on the role, AWS::IAM::Policy or a managed policy of this stack), is one of the three, on the service's task role
  // only; and all three are there. Actions compared as a set, so CDK's minimizePolicies (cdk.json) sorting them is no
  // finding (review m2).
  const role = refId(service[1].Properties?.TaskRoleArn);
  const taskRoles = new Set(all(t, "AWS::ECS::TaskDefinition").map(([, td]) => refId(td.Properties?.TaskRoleArn)).filter((x): x is string => !!x));
  const norm = (st: Record<string, unknown>) => json({ ...st, Action: [...arr(Array.isArray(st.Action) ? st.Action : [st.Action]).map(String)].sort() });
  const want = [
    // PF-F3 follow-up (GuardDuty): reading an object's tags joins the firm-key grant; PutObjectTagging never does
    { Action: ["s3:GetObject", "s3:GetObjectTagging", "s3:PutObject"], Effect: "Allow", Resource: { "Fn::Join": ["", [{ "Fn::GetAtt": [bucketId, "Arn"] }, "/*/*"]] } },
    { Action: "s3:ListBucket", Effect: "Allow", Resource: { "Fn::GetAtt": [bucketId, "Arn"] } },
    { Action: ["kms:GenerateDataKey", "kms:Decrypt"], Condition: { StringEquals: { "kms:ViaService": `s3.${region}.amazonaws.com` } }, Effect: "Allow", Resource: { "Fn::GetAtt": [keyId, "Arn"] } },
  ].map(norm);
  const reaching: [string, string, unknown][] = [];   // [where, role, document]
  for (const [id, p] of [...all(t, "AWS::IAM::Policy"), ...all(t, "AWS::IAM::ManagedPolicy")]) for (const r of arr(p.Properties?.Roles)) { const rid = refId(r); if (rid && taskRoles.has(rid)) reaching.push([id, rid, g(p.Properties, "PolicyDocument")]); }
  for (const rid of taskRoles) for (const ip of arr(g(t.Resources?.[rid], "Properties", "Policies"))) reaching.push([`${rid} inline`, rid, g(ip, "PolicyDocument")]);
  const archive = new Set([...lockedBuckets(t)].flatMap((b) => [b, refId(g(arr(g(t.Resources?.[b]?.Properties, "BucketEncryption", "ServerSideEncryptionConfiguration"))[0], "ServerSideEncryptionByDefault", "KMSMasterKeyID")) ?? ""]).filter(Boolean));
  const named = (v: unknown): string[] => Array.isArray(v) ? v.flatMap(named) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => (k === "Fn::GetAtt" || k === "Ref") ? [String(arr(x)[0])] : named(x)) : [];
  const archiveOnly = (st: Record<string, unknown>) => { const n = named(st.Resource); return n.length > 0 && n.every((x) => archive.has(x)) && !arr(st.Resource).includes("*"); };
  const got: string[] = [];
  for (const [where, rid, doc] of reaching) for (const st of arr(g(doc, "Statement")) as Record<string, unknown>[]) {
    const acts = arr(Array.isArray(st.Action) ? st.Action : [st.Action]).map(String);
    if (!acts.some((a) => /^(s3|kms|\*)/i.test(a))) continue;
    // AUD-2c: a statement naming only the locked archive bucket or its key is judged by audit-archive.ts archiveTaskFindings
    if (archiveOnly(st)) continue;
    if (rid !== role) { out.push(`${where}: task role ${rid} is granted ${json(st.Action)}: only the service's task role may use the files bucket or the data key`); continue; }
    got.push(norm(st));
    if (!want.includes(norm(st))) out.push(`${where}: the task role's grant ${json(st).slice(0, 160)} is not one of the files grants`);
  }
  for (const w of want) if (!got.includes(w)) out.push(`the task role lacks ${w.slice(0, 120)}`);
  return out;
}

/** PF-4bs (concept screens/PF-4bs r3 §4): every statement reaching an ECS task role (inline, AWS::IAM::Policy or a managed
 *  policy of this stack) that names a Cognito action, or any action wildcard, is the one sign-in grant: on the service's
 *  task role only, Allow, exactly SIGN_IN_ACTIONS (as a set), on `Fn::GetAtt [<the pool PLATFORM_COGNITO_USER_POOL_ID
 *  names>, Arn]` alone (never checks.ts own()'s joined ARN, which could name another pool: challenge m1), with no other
 *  key (no condition, no NotAction or NotResource); and that grant is there once. A Statement written as one object is
 *  read; an unreadable one is a finding. No other task definition runs as that role, and the service's container names
 *  each setting once. Shapes this function does not read (Fn::If in Action, NotResource alone, managed policies by ARN)
 *  are refused by checks.ts bypassFindings, which runs beside it.
 *  SA7-AUTH-STG1 (Lead 4 on #7282): where `stages` (SYSTEM_IDENTITY_STAGES) names the stage, the one other Cognito statement
 *  allowed is our own staff's sign-in grant, there exactly once: Allow, exactly SYSTEM_SIGN_IN_ACTIONS, on `Fn::GetAtt [<the
 *  pool the service's PLATFORM_SYSTEM_COGNITO_USER_POOL_ID names, which must be the only pool named xr-<stage>-own-staff>,
 *  Arn]` alone; on any other stage (production) no statement may name that pool. */
export function signInTaskFindings(t: Template, stage: string, stages: readonly string[] = SYSTEM_IDENTITY_STAGES): string[] {
  const out: string[] = [];
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const pool = refId(env(containers(service[1])[0]).get("PLATFORM_COGNITO_USER_POOL_ID"));
  if (!pool || String(t.Resources?.[pool]?.Properties?.UserPoolName) !== `xr-${stage}-staff`) out.push(`the service's pool ${json(pool)} is not the staff pool xr-${stage}-staff`);
  const role = refId(service[1].Properties?.TaskRoleArn);
  // break M4: one name, one value (a second PLATFORM_COGNITO_USER_POOL_ID could point elsewhere: which one ECS keeps is not ours to guess)
  const names = containers(service[1]).flatMap((c) => [...(c.Environment ?? []), ...(c.Secrets ?? [])].map((x) => x.Name));
  for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) out.push(`the service's container has the setting ${n} named twice`);
  const taskRoles = new Set(all(t, "AWS::ECS::TaskDefinition").map(([, td]) => refId(td.Properties?.TaskRoleArn)).filter((x): x is string => !!x));
  // review m2 (break M3): no other task (the migration task, a one-off) runs as the service's task role and so holds its grant
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) if (id !== service[0] && role && refId(td.Properties?.TaskRoleArn) === role) out.push(`${id} also runs as the service's task role, so it could call Cognito`);
  const reaching: [string, string, unknown][] = [];   // [where, role, document]
  for (const [id, p] of [...all(t, "AWS::IAM::Policy"), ...all(t, "AWS::IAM::ManagedPolicy")]) for (const r of arr(p.Properties?.Roles)) { const rid = refId(r); if (rid && taskRoles.has(rid)) reaching.push([id, rid, g(p.Properties, "PolicyDocument")]); }
  for (const rid of taskRoles) for (const ip of arr(g(t.Resources?.[rid], "Properties", "Policies"))) reaching.push([`${rid} inline`, rid, g(ip, "PolicyDocument")]);
  const want = json({ Action: [...SIGN_IN_ACTIONS].sort(), Effect: "Allow", Resource: { "Fn::GetAtt": [pool, "Arn"] } });
  // break m1 (deploy grant): the own-staff pool is the one the service's PLATFORM_SYSTEM_COGNITO_USER_POOL_ID names, and it
  // must be the only pool named xr-<stage>-own-staff (never the first match by name in template order)
  const ownNamed = all(t, "AWS::Cognito::UserPool").filter(([, r]) => String(r.Properties?.UserPoolName) === `xr-${stage}-own-staff`).map(([id]) => id);
  const ownRef = refId(env(containers(service[1])[0]).get("PLATFORM_SYSTEM_COGNITO_USER_POOL_ID"));
  const ownPool = ownNamed.length === 1 && ownRef === ownNamed[0] ? ownRef : null;
  if (stages.includes(stage) && !ownPool) out.push(`our own staff's pool on ${stage} is not one pool named xr-${stage}-own-staff that the service's PLATFORM_SYSTEM_COGNITO_USER_POOL_ID names (named: ${json(ownNamed)}, setting: ${json(ownRef)})`);
  const ownStaffGrant = stages.includes(stage) && ownPool;
  const wantOwn = ownStaffGrant ? json({ Action: [...SYSTEM_SIGN_IN_ACTIONS].sort(), Effect: "Allow", Resource: { "Fn::GetAtt": [ownPool, "Arn"] } }) : null;
  // SOCIAL-SIGN-IN: where the staff pool has its Social client, one more grant, exactly SOCIAL_SIGN_IN_ACTIONS on the staff pool's ARN, once; never without it
  const social = pool !== null && pool !== undefined && all(t, "AWS::Cognito::UserPoolClient").some(([, c]) => isSocialClient(c) && refId(c.Properties?.UserPoolId) === pool);
  const wantSocial = json({ Action: [...SOCIAL_SIGN_IN_ACTIONS].sort(), Effect: "Allow", Resource: { "Fn::GetAtt": [pool, "Arn"] } });
  let exact = 0, exactOwn = 0, exactSocial = 0;
  for (const [where, rid, doc] of reaching) {
    // review M1 (break B1): a Statement written as one object is read as a list of one, as checks.ts statementsOf does;
    // anything else is a finding, never read as empty
    const raw = g(doc, "Statement"), sts = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : null;
    if (!sts || !sts.every((x) => x && typeof x === "object" && !Array.isArray(x))) { out.push(`${where}: a policy reaching task role ${rid} cannot be read (${json(raw).slice(0, 80)})`); continue; }
    for (const st of sts as Record<string, unknown>[]) {
    const acts = [st.Action, st.NotAction].flatMap((x) => arr(Array.isArray(x) ? x : x === undefined ? [] : [x])).map(String);
    if (!acts.some((a) => /^cognito/i.test(a)) && !covers(acts, ...SIGN_IN_ACTIONS, "cognito-idp:DeleteUserPool")) continue;   // IAM globs too ("*", "cogn*")
    if (rid !== role) { out.push(`${where}: task role ${rid} is granted ${json(st.Action ?? st.NotAction)}: only the service's task role may call Cognito`); continue; }
    const got = json({ ...st, Action: [...arr(Array.isArray(st.Action) ? st.Action : [st.Action]).map(String)].sort() });
    if (got === want) exact++;
    else if (wantOwn && got === wantOwn) exactOwn++;
    else if (got === wantSocial) exactSocial++;   // counted with or without a Social client: none is allowed without one
    else out.push(`${where}: the task role's grant ${json(st).slice(0, 200)} is not the sign-in grant (exactly ${SIGN_IN_ACTIONS.length} actions on the staff pool's ARN)`);
    }
  }
  if (exact !== 1) out.push(`the task role lacks the sign-in grant (exactly ${SIGN_IN_ACTIONS.length} actions on the staff pool's ARN, once): found ${exact}`);
  if (social ? exactSocial !== 1 : exactSocial !== 0) out.push(`the task role has ${exactSocial} social sign-in grants (exactly ${SOCIAL_SIGN_IN_ACTIONS.join(" and ")} on the staff pool's ARN), not ${social ? "one" : "none: the staff pool has no Social client"}`);
  if (ownStaffGrant && exactOwn !== 1) out.push(`the task role lacks our own staff's sign-in grant on ${stage} (exactly ${SYSTEM_SIGN_IN_ACTIONS.join(" and ")} on the own-staff pool's ARN, once): found ${exactOwn}`);
  return out;
}

/** STAGING-SYSTEM-POOL (Lead 2's ruling on #6529): where SYSTEM_IDENTITY_STAGES names the stage, the service's container
 *  sets PLATFORM_SYSTEM_IDENTITY=cognito, PLATFORM_SYSTEM_COGNITO_USER_POOL_ID as a plain Ref to the pool named
 *  xr-<stage>-own-staff (never the firm staff's pool: SA-7-1) and PLATFORM_SYSTEM_COGNITO_CLIENT_ID as a plain Ref to that
 *  pool's one App client (no secret), each once, and that pool requires two-step sign-in (P-567). Elsewhere none of
 *  PLATFORM_SYSTEM_* is set. Never the local stand-in or its key, on any stage or task definition (the loader refuses
 *  them outside local; this keeps them out of the template too). */
export function systemIdentityFindings(t: Template, stage: "staging" | "production", stages: readonly string[] = SYSTEM_IDENTITY_STAGES): string[] {
  const out: string[] = [];
  const { service } = taskDefinitions(t);
  if (!service) return ["no task definition run by the service"];
  const items = containers(service[1]).flatMap((c) => [...(c.Environment ?? []).map((x) => [x.Name, x.Value] as const), ...(c.Secrets ?? []).map((x) => [x.Name, x.ValueFrom] as const)]);
  const sys = items.filter(([n]) => n.startsWith("PLATFORM_SYSTEM_"));
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) for (const c of containers(td)) for (const x of [...(c.Environment ?? []), ...(c.Secrets ?? [])])
    if (x.Name === "PLATFORM_SYSTEM_LOCAL_SECRET" || (x.Name === "PLATFORM_SYSTEM_IDENTITY" && json((x as { Value?: unknown }).Value) !== json("cognito"))) out.push(`${id}/${c.Name}: ${x.Name} names the local stand-in (never outside a local copy)`);
  // break m4: only the service's task definition (which the staging reset also runs) signs our staff in; any other one
  // (the migration task, a later one) carries none of these settings
  for (const [id, td] of all(t, "AWS::ECS::TaskDefinition")) if (id !== service[0]) for (const c of containers(td)) for (const x of [...(c.Environment ?? []), ...(c.Secrets ?? [])])
    if (x.Name.startsWith("PLATFORM_SYSTEM_")) out.push(`${id}/${c.Name}: ${x.Name} on a task definition the service does not run (only the service signs our own staff in)`);
  if (!stages.includes(stage)) {
    for (const [n] of sys) out.push(`the service sets ${n} on ${stage}, which signs no ExpatReady staff in yet (SYSTEM_IDENTITY_STAGES)`);
    return out;
  }
  const want = ["PLATFORM_SYSTEM_COGNITO_CLIENT_ID", "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", "PLATFORM_SYSTEM_IDENTITY"];
  if (json(sys.map(([n]) => n).sort()) !== json(want)) out.push(`the service's settings for our own staff are ${json(sys.map(([n]) => n))}, not exactly ${json(want)}, each once`);
  const val = (n: string) => sys.find(([x]) => x === n)?.[1];
  if (json(val("PLATFORM_SYSTEM_IDENTITY")) !== json("cognito")) out.push(`PLATFORM_SYSTEM_IDENTITY is ${json(val("PLATFORM_SYSTEM_IDENTITY"))}, not "cognito"`);
  const own = all(t, "AWS::Cognito::UserPool").filter(([, p]) => String(p.Properties?.UserPoolName) === `xr-${stage}-own-staff`);
  const ownId = own.length === 1 ? own[0][0] : undefined;
  if (!ownId) out.push(`${own.length} pools named xr-${stage}-own-staff, not one`);
  else if (own[0][1].Properties?.MfaConfiguration !== "ON") out.push(`${ownId}: our own staff's pool without required two-step sign-in (P-567)`);
  const pv = val("PLATFORM_SYSTEM_COGNITO_USER_POOL_ID");
  if (!ownId || json(pv) !== json({ Ref: ownId })) out.push(`PLATFORM_SYSTEM_COGNITO_USER_POOL_ID is ${json(pv)}, not a plain Ref to xr-${stage}-own-staff (never the firm staff's pool)`);
  const app = ownId ? all(t, "AWS::Cognito::UserPoolClient").filter(([, c]) => isAppClient(c) && refId(c.Properties?.UserPoolId) === ownId) : [];
  const cv = val("PLATFORM_SYSTEM_COGNITO_CLIENT_ID");
  if (app.length !== 1 || json(cv) !== json({ Ref: app[0][0] })) out.push(`PLATFORM_SYSTEM_COGNITO_CLIENT_ID is ${json(cv)}, not a plain Ref to xr-${stage}-own-staff's one App client (no secret)`);
  if (json(pv) === json(env(containers(service[1])[0]).get("PLATFORM_COGNITO_USER_POOL_ID"))) out.push("our own staff and the firm staff share one pool (SA-7-1)");
  return out;
}

/** The managed `CachingDisabled` cache policy's id (AWS-owned, the same in every account). */
export const CACHING_DISABLED_ID = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad";
const ALL_METHODS = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"];
const sorted = (v: unknown) => json([...arr(v)].map(String).sort());
/** The origin header's value as the template must write it: the stack id's GUID (edge.ts originSecret). */
const ORIGIN_VALUE = { "Fn::Select": [2, { "Fn::Split": ["/", { Ref: "AWS::StackId" }] }] };
/** The template sections and intrinsics CDK writes in an edge stack (read 2 Dec from both synthesized stacks); anything
 *  else is refused by edgeFindings, never read as absent (break R2-M1). */
export const EDGE_SECTIONS = ["AWSTemplateFormatVersion", "Description", "Metadata", "Parameters", "Outputs", "Rules", "Resources"];
export const EDGE_INTRINSICS = ["Fn::Join", "Fn::GetAtt", "Fn::Select", "Fn::Split", "Fn::GetAZs"];
/** An Fn::Select's argument as CDK writes it: [index, {Fn::Split: ...}] or [index, {Fn::GetAZs: ...}] (break R3-M1). */
const selectsComputed = (v: unknown) => Array.isArray(v) && v.length === 2 && typeof v[0] === "number" && !!v[1] && typeof v[1] === "object" && !Array.isArray(v[1])
  && Object.keys(v[1]).length === 1 && ["Fn::Split", "Fn::GetAZs"].includes(Object.keys(v[1])[0]);

/** PF-8cf edge mode (`-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id>`; lib/edge.ts): every rule of the
 *  row, read off the synthesized template. (1) Origin locked: the load balancer's security groups admit exactly one rule,
 *  tcp 80 from the given prefix list (no CIDR, no other port or list), and the load balancer has one listener, HTTP on 80:
 *  its default answer the fixed 403, one forward rule that needs this distribution's X-Origin-Verify value (the stack id's
 *  GUID) and a viewer on TLS 1.2 or 1.3, one rule answering an older viewer 426, nothing else. (2) The distribution, logical
 *  id fixed: CloudFront's default certificate, no alias; redirect-to-https; PriceClass_100; HTTP/2; IPv6; no custom error
 *  answer and no root object; one origin, the load balancer by its AWS name, http-only on 80, read 60 s, keep-alive 30 s
 *  (below the load balancer's 60 s idle timeout), the one origin header. (3) Cache: the default behaviour CachingDisabled,
 *  all seven methods, the origin request policy forwarding every viewer header (Host with them), CloudFront-Viewer-TLS,
 *  every cookie and query string; one more behaviour, /assets/* (GET and HEAD, compressed, minimum TTL 0); no other.
 *  (4) Headers: HSTS 31536000 overriding, without includeSubDomains or preload; nosniff; strict-origin-when-cross-origin not
 *  overriding; X-Powered-By and Server removed; no X-Frame-Options, CSP or other header. (5) Logs to this stack's CloudFront
 *  log bucket (checks.ts edgeLogBuckets, held by bucketFindings), cookies left out. (6) The app: PLATFORM_ADDRESS_SUFFIX
 *  is the distribution's DomainName and PLATFORM_EDGE is cloudfront; and no zone, certificate, SES or HTTPS listener. */
export function edgeFindings(t: Template, prefixList: string): string[] {
  const out = domainlessFindings(t);
  if (!PREFIX_LIST_PATTERN.test(prefixList)) out.push(`the expected prefix list ${json(prefixList)} is not a prefix list id`);
  // (0) break M2, M3, R2-M1: a value this check cannot read is refused, never read as empty. An allow list, not a list of
  // the forbidden: the template's top-level sections are those CDK writes (no Transform: a macro or AWS::Include would
  // rewrite the template at deploy, after every guard; no Conditions), and every intrinsic in a resource is one CDK
  // writes here (EDGE_INTRINSICS); Fn::If, Fn::Sub, Fn::ImportValue, Fn::FindInMap, Fn::Transform and any other is a finding.
  for (const k of Object.keys(t)) if (!EDGE_SECTIONS.includes(k)) out.push(`a top-level ${k} section: edge mode is read as written (no transform, condition or mapping)`);
  const intrinsics = (x: unknown, found: Set<string>): Set<string> => {
    if (Array.isArray(x)) x.forEach((v) => intrinsics(v, found));
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
      if (k.startsWith("Fn::") && !EDGE_INTRINSICS.includes(k)) found.add(k);
      // break R3-M1: Fn::Select only over what CDK selects from (Fn::Split, Fn::GetAZs), never over a literal list,
      // which could hide a whole value (a group's Properties with an open rule) from every read
      if (k === "Fn::Select" && !selectsComputed(v)) found.add("Fn::Select over a literal list");
      intrinsics(v, found);
    }
    return found;
  };
  for (const [id, r] of Object.entries((t.Resources ?? {}) as Record<string, Res & { Condition?: unknown }>)) {
    if (id.startsWith("Fn::")) out.push(`${id}: an intrinsic under Resources, not a resource`); // break R3-m1
    const p = r.Properties as Record<string, unknown> | undefined;
    if (p !== undefined && (typeof p !== "object" || Array.isArray(p) || Object.keys(p).some((k) => k.startsWith("Fn::") || k === "Ref"))) out.push(`${id}: its Properties are an intrinsic, which this check cannot read`); // break R3-M1
    for (const fn of intrinsics(r, new Set())) out.push(`${id}: a ${fn} value, which this check cannot read`);
    if (r.Condition !== undefined) out.push(`${id}: a resource made only under a condition`);
  }
  // (1) the load balancer: one, its one security group of this stack, the group's ingress, its listeners and rules
  const lbs = all(t, "AWS::ElasticLoadBalancingV2::LoadBalancer");
  if (lbs.length !== 1) return [...out, `${lbs.length} load balancers, not 1`];
  const [lbId, lb] = lbs[0];
  const sgEntries = arr(lb.Properties?.SecurityGroups);
  const ownSg = (v: unknown) => { const o = v as { Ref?: string; "Fn::GetAtt"?: [string, string] } | undefined; const id = o?.["Fn::GetAtt"]?.[1] === "GroupId" ? o["Fn::GetAtt"][0] : o?.Ref; return id && Object.keys(o!).length === 1 && t.Resources?.[id]?.Type === "AWS::EC2::SecurityGroup" ? id : undefined; };
  // review I1, break M1: exactly one group, defined here (a literal sg- id or an import could admit anyone, unread)
  if (sgEntries.length !== 1 || !ownSg(sgEntries[0])) out.push(`the load balancer's security groups are ${json(lb.Properties?.SecurityGroups).slice(0, 140)}, not exactly one group of this stack`);
  const lbSgs = new Set(sgEntries.map(ownSg).filter((x): x is string => !!x));
  // break M2: every separate ingress rule's group must be readable (a Ref or GetAtt GroupId of a group here)
  for (const [id, x] of all(t, "AWS::EC2::SecurityGroupIngress")) if (!ownSg(x.Properties?.GroupId)) out.push(`${id}: an ingress rule whose group ${json(x.Properties?.GroupId).slice(0, 100)} cannot be read`);
  for (const [id, sg] of all(t, "AWS::EC2::SecurityGroup")) if (sg.Properties?.SecurityGroupIngress !== undefined && !Array.isArray(sg.Properties.SecurityGroupIngress)) out.push(`${id}: its inline ingress cannot be read`);
  const ingress: [string, Record<string, unknown>][] = [
    ...all(t, "AWS::EC2::SecurityGroup").filter(([id]) => lbSgs.has(id)).flatMap(([id, sg]) => arr(sg.Properties?.SecurityGroupIngress).map((x) => [id, x as Record<string, unknown>] as [string, Record<string, unknown>])),
    ...all(t, "AWS::EC2::SecurityGroupIngress").filter(([, x]) => lbSgs.has(refId(x.Properties?.GroupId))).map(([id, x]) => [id, x.Properties ?? {}] as [string, Record<string, unknown>]),
  ];
  const okIngress = (x: Record<string, unknown>) => x.IpProtocol === "tcp" && x.FromPort === 80 && x.ToPort === 80 && x.SourcePrefixListId === prefixList
    && ["CidrIp", "CidrIpv6", "SourceSecurityGroupId", "SourceSecurityGroupName"].every((k) => x[k] === undefined);
  for (const [id, x] of ingress) if (!okIngress(x)) out.push(`${id}: the load balancer admits ${json({ ...x, GroupId: undefined, Description: undefined })}: only tcp 80 from CloudFront's prefix list ${prefixList} may reach it`);
  if (ingress.filter(([, x]) => okIngress(x)).length !== 1) out.push(`the load balancer has ${ingress.filter(([, x]) => okIngress(x)).length} rules from CloudFront's prefix list, not 1`);
  const attrs = lb.Properties?.LoadBalancerAttributes;
  if (attrs !== undefined && !Array.isArray(attrs)) out.push("the load balancer's attributes cannot be read");
  // break R2-m1: each attribute a plain {Key, Value} of strings, each key once (which duplicate the load balancer applies is not ours to guess)
  const keys = arr(attrs).map((a) => g(a, "Key"));
  for (const a of arr(attrs)) if (!(a && typeof a === "object" && !Array.isArray(a) && Object.keys(a).sort().join() === "Key,Value" && typeof g(a, "Key") === "string" && typeof g(a, "Value") === "string")) out.push(`a load balancer attribute ${json(a).slice(0, 100)} is not a plain key and value`);
  for (const k of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) out.push(`the load balancer attribute ${json(k)} is set twice`);
  const attr = (k: string) => g(arr(attrs).find((a) => g(a, "Key") === k), "Value");
  const idleSeconds = Number(attr("idle_timeout.timeout_seconds") ?? 60);
  // break m5 (part 2 relies on it): the load balancer appends the edge's address to X-Forwarded-For, never keeps the
  // viewer's forged header as it is, and adds no client port
  if (attr("routing.http.xff_header_processing.mode") !== "append") out.push(`X-Forwarded-For processing is ${json(attr("routing.http.xff_header_processing.mode"))}, not "append" stated (part 2 reads the second-to-last hop)`);
  if (attr("routing.http.xff_client_port.enabled") !== "false") out.push(`the X-Forwarded-For client port is ${json(attr("routing.http.xff_client_port.enabled"))}, not "false" stated`);
  const listeners = all(t, "AWS::ElasticLoadBalancingV2::Listener");
  for (const [id, l] of listeners) if (refId(l.Properties?.LoadBalancerArn) !== lbId || l.Properties?.Port !== 80 || l.Properties?.Protocol !== "HTTP") out.push(`${id}: a listener on ${json(l.Properties?.Protocol)} ${json(l.Properties?.Port)}: edge mode has one, HTTP on 80, reached only through CloudFront`);
  const http = listeners.filter(([, l]) => l.Properties?.Port === 80 && l.Properties?.Protocol === "HTTP");
  if (http.length !== 1) return [...out, `${http.length} HTTP listeners on 80, not 1`];
  const [httpId, h] = http[0];
  const def = arr(h.Properties?.DefaultActions);
  if (def.length !== 1 || g(def[0], "Type") !== "fixed-response" || g(def[0], "FixedResponseConfig", "StatusCode") !== "403") out.push(`${httpId}: the default answer is ${json(def).slice(0, 120)}, not the fixed 403 (a request without the origin header must never reach the app)`);
  const header = (r: Res, name: string) => arr(r.Properties?.Conditions).filter((c) => g(c, "Field") === "http-header" && String(g(c, "HttpHeaderConfig", "HttpHeaderName")).toLowerCase() === name.toLowerCase()).map((c) => g(c, "HttpHeaderConfig", "Values"));
  const dist = all(t, "AWS::CloudFront::Distribution");
  const originHeaders = dist.flatMap(([, d]) => arr(g(d.Properties, "DistributionConfig", "Origins")).flatMap((o) => arr(g(o, "OriginCustomHeaders"))));
  const sent = originHeaders.find((x) => g(x, "HeaderName") === ORIGIN_HEADER);
  let forwards = 0, old = 0, forwardAt = Infinity, oldAt = -Infinity;
  for (const [id, r] of all(t, "AWS::ElasticLoadBalancingV2::ListenerRule")) {
    if (refId(r.Properties?.ListenerArn) !== httpId) { out.push(`${id}: a listener rule on another listener`); continue; }
    const acts = arr(r.Properties?.Actions), conds = arr(r.Properties?.Conditions);
    const verify = header(r, ORIGIN_HEADER), tls = header(r, VIEWER_TLS_HEADER);
    const verified = verify.length === 1 && json(verify[0]) === json([ORIGIN_VALUE]) && !!sent && json(g(sent, "HeaderValue")) === json(ORIGIN_VALUE);
    if (acts.length === 1 && g(acts[0], "Type") === "forward") {
      forwards++; forwardAt = Number(r.Properties?.Priority);
      if (!verified) out.push(`${id}: forwards to the app without needing the distribution's ${ORIGIN_HEADER} value (${json(verify).slice(0, 100)} against ${json(g(sent, "HeaderValue")).slice(0, 100)})`);
      if (tls.length !== 1 || sorted(tls[0]) !== sorted(VIEWER_TLS_OK)) out.push(`${id}: forwards without needing ${VIEWER_TLS_HEADER} ${VIEWER_TLS_OK.join(" or ")} (${json(tls)})`);
      if (conds.length !== 2) out.push(`${id}: the forward rule has ${conds.length} conditions, not the two headers`);
    } else if (acts.length === 1 && g(acts[0], "Type") === "fixed-response" && g(acts[0], "FixedResponseConfig", "StatusCode") === "426") {
      old++; oldAt = Number(r.Properties?.Priority);
      if (!verified || conds.length !== 1) out.push(`${id}: the 426 rule does not need exactly the distribution's ${ORIGIN_HEADER} value`);
    } else out.push(`${id}: a listener rule answering ${json(acts).slice(0, 100)}: only the forward and the 426 rules belong here`);
  }
  if (forwards !== 1) out.push(`${forwards} forward rules on the port-80 listener, not 1`);
  if (old !== 1) out.push(`${old} rules answering an older viewer 426, not 1`);
  // review N2, break m1: the forward rule is read first (a lower number), or every request gets 426
  if (forwards === 1 && old === 1 && !(forwardAt < oldAt)) out.push(`the forward rule's priority ${forwardAt} is not before the 426 rule's ${oldAt}: every request would get 426`);
  // (2) the distribution
  if (dist.length !== 1) return [...out, `${dist.length} CloudFront distributions, not 1`];
  const [distId, d] = dist[0], c = (g(d.Properties, "DistributionConfig") ?? {}) as Record<string, unknown>;
  if (distId !== DISTRIBUTION_ID) out.push(`the distribution's logical id is ${distId}, not ${DISTRIBUTION_ID} (a new id replaces it, and the address with it)`);
  if (c.Enabled !== true) out.push("the distribution is not enabled");
  if (c.Aliases !== undefined || c.CNAMEs !== undefined) out.push(`the distribution names alternate domains ${json(c.Aliases ?? c.CNAMEs)}: edge mode serves only CloudFront's own address`);
  const vc = c.ViewerCertificate as Record<string, unknown> | undefined;
  if (vc !== undefined && !(vc.CloudFrontDefaultCertificate === true && Object.keys(vc).length === 1)) out.push(`the distribution's certificate is ${json(vc)}, not CloudFront's default`);
  if (c.PriceClass !== "PriceClass_100") out.push(`price class ${json(c.PriceClass)}, not PriceClass_100 (the cheapest)`);
  if (c.HttpVersion !== "http2") out.push(`HTTP version ${json(c.HttpVersion)}, not http2`);
  if (c.IPV6Enabled !== true) out.push("IPv6 is off");
  if (arr(c.CustomErrorResponses).length) out.push(`custom error answers ${json(c.CustomErrorResponses).slice(0, 100)}: the app's own answers must pass through`);
  if (c.DefaultRootObject !== undefined) out.push(`a default root object ${json(c.DefaultRootObject)}`);
  for (const k of ["ContinuousDeploymentPolicyId", "Staging", "TrustedKeyGroups"]) if (c[k] !== undefined && c[k] !== false) out.push(`${k} is set: not part of this row`);
  if (c.Restrictions !== undefined) out.push(`restrictions ${json(c.Restrictions).slice(0, 100)}: no geo restriction (expats apply from abroad)`); // break R2-m2: absent, not read through
  // AWS-WAF: the stage's own web ACL, by ARN (lib/waf.ts; wafFindings in checks.ts reads the ACL itself)
  const st = templateStage(t);
  if (!(typeof c.WebACLId === "string" && st !== undefined && webAclArnPattern(st).test(c.WebACLId))) out.push(`WebACLId ${json(c.WebACLId)} is not this stage's web ACL ARN (${st ? webAclName(st) : "no stage"}): AWS WAF must sit in front of the distribution`);
  const origins = arr(c.Origins);
  if (origins.length !== 1) out.push(`${origins.length} origins, not 1`);
  const o = origins[0], oc = (g(o, "CustomOriginConfig") ?? {}) as Record<string, unknown>;
  if (json(g(o, "DomainName")) !== json({ "Fn::GetAtt": [lbId, "DNSName"] })) out.push(`the origin is ${json(g(o, "DomainName"))}, not the load balancer's AWS name`);
  if (oc.OriginProtocolPolicy !== "http-only" || oc.HTTPPort !== 80) out.push(`the origin is reached by ${json(oc.OriginProtocolPolicy)} on ${json(oc.HTTPPort)}, not http-only on 80 (the only listener)`);
  if (oc.OriginReadTimeout !== ORIGIN_READ_SECONDS) out.push(`origin read timeout ${json(oc.OriginReadTimeout)}, not ${ORIGIN_READ_SECONDS}`);
  if (oc.OriginKeepaliveTimeout !== ORIGIN_KEEPALIVE_SECONDS) out.push(`origin keep-alive ${json(oc.OriginKeepaliveTimeout)}, not ${ORIGIN_KEEPALIVE_SECONDS}`);
  if (!(Number(oc.OriginKeepaliveTimeout) < idleSeconds)) out.push(`origin keep-alive ${json(oc.OriginKeepaliveTimeout)} s is not below the load balancer's idle timeout ${idleSeconds} s (a reused closing connection is a 502)`);
  if (idleSeconds !== LB_IDLE_SECONDS) out.push(`the load balancer's idle timeout is ${idleSeconds} s, not ${LB_IDLE_SECONDS}`);
  // review N3, break m3: no Origin Shield (paid), no origin path, no access control on the one origin
  for (const k of ["OriginShield", "OriginPath", "OriginAccessControlId", "S3OriginConfig", "VpcOriginConfig"]) if (g(o, k) !== undefined && g(o, k) !== "") out.push(`the origin sets ${k}: not part of this row`);
  if (arr(g(o, "OriginCustomHeaders")).length !== 1 || !sent || json(g(sent, "HeaderValue")) !== json(ORIGIN_VALUE)) out.push(`the origin sends ${json(g(o, "OriginCustomHeaders")).slice(0, 140)}, not only ${ORIGIN_HEADER} with the stack id's GUID`);
  // (3) cache and forwarding
  const policy = (v: unknown, type: string) => { const id = refId(v); const r = id ? t.Resources?.[id] : undefined; return r?.Type === type ? r : undefined; };
  const fwdOk = (v: unknown) => {
    const cfg = g(policy(v, "AWS::CloudFront::OriginRequestPolicy")?.Properties, "OriginRequestPolicyConfig");
    return g(cfg, "HeadersConfig", "HeaderBehavior") === "allViewerAndWhitelistCloudFront" && sorted(g(cfg, "HeadersConfig", "Headers")) === json([VIEWER_TLS_HEADER])
      && g(cfg, "CookiesConfig", "CookieBehavior") === "all" && g(cfg, "QueryStringsConfig", "QueryStringBehavior") === "all";
  };
  const db = (c.DefaultCacheBehavior ?? {}) as Record<string, unknown>;
  for (const k of ["CustomErrorResponses", "CacheBehaviors", "Origins", "Aliases"]) if (c[k] !== undefined && !Array.isArray(c[k])) out.push(`the distribution's ${k} cannot be read`);
  if (db.CachePolicyId !== CACHING_DISABLED_ID) out.push(`the default behaviour (the API, the pages) uses cache policy ${json(db.CachePolicyId)}, not CachingDisabled`);
  if (db.ForwardedValues !== undefined || db.MinTTL !== undefined || db.DefaultTTL !== undefined) out.push("the default behaviour uses the legacy cache settings");
  if (sorted(db.AllowedMethods) !== json(ALL_METHODS)) out.push(`the default behaviour allows ${json(db.AllowedMethods)}, not all seven methods`);
  if (!fwdOk(db.OriginRequestPolicyId)) out.push("the default behaviour's origin request policy does not forward every viewer header (Host with them), CloudFront-Viewer-TLS, every cookie and every query string");
  const viewers = [db, ...arr(c.CacheBehaviors)] as Record<string, unknown>[];
  for (const b of viewers) {
    const at = json(b.PathPattern ?? "default");
    if (b.ViewerProtocolPolicy !== "redirect-to-https") out.push(`${at}: viewer protocol ${json(b.ViewerProtocolPolicy)}, not redirect-to-https`);
    // review N3, break m3: on every behaviour, no edge code (CloudFront Functions, Lambda@Edge), real-time logs, signed
    // URLs or field-level encryption; and each goes to the one origin
    for (const k of ["FunctionAssociations", "LambdaFunctionAssociations", "RealtimeLogConfigArn", "TrustedSigners", "TrustedKeyGroups", "FieldLevelEncryptionId", "SmoothStreaming"]) if (b[k] !== undefined && b[k] !== false && !(Array.isArray(b[k]) && !(b[k] as unknown[]).length)) out.push(`${at}: ${k} is set: a paid or code-running feature this row does not add`);
    if (b.TargetOriginId !== g(o, "Id")) out.push(`${at}: goes to origin ${json(b.TargetOriginId)}, not the load balancer`);
  }
  const headersPolicyIds = new Set(viewers.map((b) => json(b.ResponseHeadersPolicyId)));
  const extra = arr(c.CacheBehaviors) as Record<string, unknown>[];
  if (extra.length !== 1 || extra[0].PathPattern !== "/assets/*") out.push(`cache behaviours ${json(extra.map((b) => b.PathPattern))}: only /assets/* may be cached`);
  for (const b of extra) {
    if (b.PathPattern !== "/assets/*") continue;
    if (sorted(b.AllowedMethods) !== json(["GET", "HEAD"])) out.push(`/assets/* allows ${json(b.AllowedMethods)}, not GET and HEAD`);
    if (b.Compress !== true) out.push("/assets/* is not compressed");
    const cp = g(policy(b.CachePolicyId, "AWS::CloudFront::CachePolicy")?.Properties, "CachePolicyConfig");
    if (cp === undefined || g(cp, "MinTTL") !== 0) out.push(`/assets/*'s minimum TTL is ${json(g(cp, "MinTTL"))}, not 0 (a higher one caches the fallback page under a missing name)`);
    // break m2: an answer with no Cache-Control is not cached either (the default TTL applies then)
    if (cp !== undefined && g(cp, "DefaultTTL") !== 0) out.push(`/assets/*'s default TTL is ${json(g(cp, "DefaultTTL"))}, not 0 (an answer without Cache-Control would be cached)`);
    if (b.ForwardedValues !== undefined || b.MinTTL !== undefined || b.DefaultTTL !== undefined || b.MaxTTL !== undefined) out.push("/assets/* uses the legacy cache settings");
    if (!fwdOk(b.OriginRequestPolicyId)) out.push("/assets/*'s origin request policy is not the forward-all policy");
  }
  // (4) the response headers
  if (headersPolicyIds.size !== 1) out.push("the behaviours use different response header policies");
  const hp = g(policy(db.ResponseHeadersPolicyId, "AWS::CloudFront::ResponseHeadersPolicy")?.Properties, "ResponseHeadersPolicyConfig") as Record<string, unknown> | undefined;
  const sh = (g(hp, "SecurityHeadersConfig") ?? {}) as Record<string, unknown>;
  const hsts = (sh.StrictTransportSecurity ?? {}) as Record<string, unknown>;
  if (hsts.AccessControlMaxAgeSec !== HSTS_SECONDS || hsts.Override !== true) out.push(`HSTS is ${json(hsts)}, not max-age ${HSTS_SECONDS} overriding the origin`);
  if (hsts.IncludeSubdomains === true || hsts.Preload === true) out.push("HSTS names includeSubDomains or preload: cloudfront.net is not ours");
  if (g(sh, "ContentTypeOptions", "Override") !== true) out.push("no X-Content-Type-Options: nosniff");
  if (g(sh, "ReferrerPolicy", "ReferrerPolicy") !== "strict-origin-when-cross-origin" || g(sh, "ReferrerPolicy", "Override") !== false) out.push(`Referrer-Policy is ${json(sh.ReferrerPolicy)}, not strict-origin-when-cross-origin left to the app's own (no-referrer on /sign/ and /link)`);
  for (const k of Object.keys(sh)) if (!["StrictTransportSecurity", "ContentTypeOptions", "ReferrerPolicy"].includes(k)) out.push(`the response headers add ${k}: a blanket ${k} would break FO-2's framed web form or the app's own headers`);
  if (g(hp, "CustomHeadersConfig") !== undefined || g(hp, "CorsConfig") !== undefined) out.push("the response headers policy adds custom or CORS headers");
  const removed = arr(g(hp, "RemoveHeadersConfig", "Items")).map((x) => String(g(x, "Header")).toLowerCase()).sort();
  if (json(removed) !== json(["server", "x-powered-by"])) out.push(`the response headers policy removes ${json(removed)}, not X-Powered-By and Server`);
  // (5) logs
  const logBucket = (g(c, "Logging", "Bucket") as { "Fn::GetAtt"?: [string] } | undefined)?.["Fn::GetAtt"]?.[0];
  if (!logBucket || !edgeLogBuckets(t).has(logBucket)) out.push(`the distribution logs to ${json(g(c, "Logging", "Bucket"))}, not this stack's CloudFront log bucket`);
  if (g(c, "Logging", "IncludeCookies") !== false) out.push("the distribution's logs include cookies");
  // (6) the app
  const { service } = taskDefinitions(t);
  const e = service ? env(containers(service[1])[0]) : new Map();
  if (json(e.get("PLATFORM_ADDRESS_SUFFIX")) !== json({ "Fn::GetAtt": [distId, "DomainName"] })) out.push(`PLATFORM_ADDRESS_SUFFIX is ${json(e.get("PLATFORM_ADDRESS_SUFFIX"))}, not the distribution's AWS name`);
  if (e.get("PLATFORM_EDGE") !== EDGE) out.push(`PLATFORM_EDGE is ${json(e.get("PLATFORM_EDGE"))}, not "${EDGE}"`);
  return out;
}

/** PF-8cf break m4: CloudFront and listener rules join ESTATE_TYPES for edge mode only: a domain or F3 stack has none
 *  (a caching distribution planted there would pass every domain guard). */
export function noEdgeFindings(t: Template): string[] {
  return Object.entries((t.Resources ?? {}) as Record<string, Res>).filter(([, r]) => r.Type.startsWith("AWS::CloudFront::") || r.Type === "AWS::ElasticLoadBalancingV2::ListenerRule").map(([id, r]) => `${id}: ${r.Type} outside edge mode`);
}

/** PF-F3g (R1.66): GuardDuty Malware Protection for S3 on the documents bucket, and its role the only principal the
 *  bucket's put denies let through. Exactly one plan, on this stack's documents bucket (every object: no prefixes),
 *  tagging ENABLED, run as a role trusted by GuardDuty's malware service alone. That role carries no inline or managed
 *  policy and one AWS::IAM::Policy holding exactly GuardDuty's template (lib/malware-scan.ts) on that bucket and the
 *  data key: its only put is the validation object. Both put denies on the documents bucket carry exactly
 *  `ArnNotEquals aws:PrincipalArn <that role's ARN>`, and no other bucket-policy statement names a principal condition
 *  (no other role, account, wildcard or `*Like` exemption, on any bucket). */
export function malwareScanFindings(t: Template, region = "ca-central-1"): string[] {
  const out: string[] = [];
  const plans = all(t, "AWS::GuardDuty::MalwareProtectionPlan");
  if (plans.length !== 1) return [`${plans.length} GuardDuty malware plans, not 1 (on the documents bucket)`];
  const [planId, plan] = plans[0], p = plan.Properties ?? {};
  const docId = all(t, "AWS::S3::Bucket").map(([id]) => id).find((id) => /^DocumentsBucket[0-9A-F]{8}$/.test(id));
  if (!docId) return ["no documents bucket"];
  if (json(p.ProtectedResource) !== json({ S3Bucket: { BucketName: { Ref: docId } } })) out.push(`${planId}: protects ${json(p.ProtectedResource)}, not every object of ${docId}`);
  if (json(p.Actions) !== json({ Tagging: { Status: "ENABLED" } })) out.push(`${planId}: tagging is ${json(p.Actions)}, not ENABLED`);
  const roles = scanRolesOf(t, docId);
  const role = roles.length === 1 && !roles[0].startsWith("not ") ? roles[0] : undefined;
  if (!role) return [...out, `${planId}: its role ${json(p.Role)} is not one role of this stack trusted by ${MALWARE_SCAN_SERVICE} alone`];
  // (review I2) the plan's role is the only role of this stack GuardDuty's malware service may assume
  for (const [id, x] of all(t, "AWS::IAM::Role")) if (id !== role && json(x.Properties?.AssumeRolePolicyDocument).includes(MALWARE_SCAN_SERVICE)) out.push(`${id}: a second role GuardDuty's malware service may assume (only ${role}, the plan's)`);
  const r = t.Resources![role].Properties ?? {};
  for (const k of ["Policies", "ManagedPolicyArns", "PermissionsBoundary"]) if (r[k] !== undefined) out.push(`${role}: has ${k} (only GuardDuty's template, in one policy)`);
  const keyId = refId(g(arr(g(t.Resources![docId].Properties, "BucketEncryption", "ServerSideEncryptionConfiguration"))[0], "ServerSideEncryptionByDefault", "KMSMasterKeyID"));
  const bucketArn = { "Fn::GetAtt": [docId, "Arn"] }, objects = (tail: string) => ({ "Fn::Join": ["", [bucketArn, tail]] });
  const rule = { "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, `:events:${region}:`, { Ref: "AWS::AccountId" }, `:rule/${MANAGED_RULE}`]] };
  // keys sorted at every level and actions as a sorted set, so CDK's key order or minimizePolicies is no finding
  const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v;
  const norm = (st: Record<string, unknown>) => json(canon({ ...st, Action: [...arr(Array.isArray(st.Action) ? st.Action : [st.Action]).map(String)].sort() }));
  const want = [
    { Sid: "AllowManagedRuleToSendS3EventsToGuardDuty", Action: ["events:PutRule", "events:DeleteRule", "events:PutTargets", "events:RemoveTargets"], Condition: { StringLike: { "events:ManagedBy": MALWARE_SCAN_SERVICE } }, Effect: "Allow", Resource: rule },
    { Sid: "AllowGuardDutyToMonitorEventBridgeManagedRule", Action: ["events:DescribeRule", "events:ListTargetsByRule"], Effect: "Allow", Resource: rule },
    { Sid: "AllowPostScanTag", Action: ["s3:PutObjectTagging", "s3:GetObjectTagging", "s3:PutObjectVersionTagging", "s3:GetObjectVersionTagging"], Effect: "Allow", Resource: objects("/*") },
    { Sid: "AllowEnableS3EventBridgeEvents", Action: ["s3:PutBucketNotification", "s3:GetBucketNotification"], Effect: "Allow", Resource: bucketArn },
    { Sid: "AllowPutValidationObject", Action: "s3:PutObject", Effect: "Allow", Resource: objects(`/${VALIDATION_OBJECT}`) },
    { Sid: "AllowCheckBucketOwnership", Action: "s3:ListBucket", Effect: "Allow", Resource: bucketArn },
    { Sid: "AllowMalwareScan", Action: ["s3:GetObject", "s3:GetObjectVersion"], Effect: "Allow", Resource: objects("/*") },
    { Sid: "AllowDecryptForMalwareScan", Action: ["kms:GenerateDataKey", "kms:Decrypt"], Condition: { StringLike: { "kms:ViaService": `s3.${region}.amazonaws.com` } }, Effect: "Allow", Resource: { "Fn::GetAtt": [keyId, "Arn"] } },
  ].map((st) => norm(st as Record<string, unknown>));
  const attached = [...all(t, "AWS::IAM::Policy"), ...all(t, "AWS::IAM::ManagedPolicy")].filter(([, x]) => arr(x.Properties?.Roles).some((y) => refId(y) === role));
  if (attached.length !== 1) out.push(`${role}: ${attached.length} policies attached, not 1`);
  const got = attached.flatMap(([, x]) => arr(g(x.Properties, "PolicyDocument", "Statement")) as Record<string, unknown>[]).map(norm);
  for (const st of got) if (!want.includes(st)) out.push(`${role}: grant ${st.slice(0, 200)} is not in GuardDuty's template for this bucket and key`);
  for (const w of want) if (!got.includes(w)) out.push(`${role}: lacks GuardDuty's ${JSON.parse(w).Sid}`);
  // the bucket policies: the documents bucket's two put denies exempt that role exactly; nothing else names a principal
  const exempt = json({ "aws:PrincipalArn": { "Fn::GetAtt": [role, "Arn"] } });
  const principalKey = /"aws:(Principal|userid|username|SourceAccount|SourceArn|CalledVia|ViaAWSService|SourceIdentity)/i;
  for (const [pid, bp] of all(t, "AWS::S3::BucketPolicy")) for (const st of arr(g(bp.Properties, "PolicyDocument", "Statement")) as Record<string, unknown>[]) {
    const onDocs = json(bp.Properties?.Bucket) === json({ Ref: docId });
    const c = (st.Condition ?? {}) as Record<string, unknown>;
    if (onDocs && (st.Sid === "DenyPutNotKms" || st.Sid === "DenyPutNoEncryption")) {
      const extra = Object.keys(c).filter((k) => k !== "StringNotEquals" && k !== "Null");
      const base = st.Sid === "DenyPutNotKms" ? { StringNotEquals: { "s3:x-amz-server-side-encryption": "aws:kms" } } : { Null: { "s3:x-amz-server-side-encryption": "true" } };
      if (json({ ...base, ArnNotEquals: c.ArnNotEquals }) !== json(c)) out.push(`${pid}/${st.Sid}: its condition ${json(c).slice(0, 200)} is not the header test plus the role's exemption`);
      if (json(c.ArnNotEquals) !== exempt || extra.length !== 1) out.push(`${pid}/${st.Sid}: exempts ${json(extra.map((k) => ({ [k]: c[k] })))}, not exactly ArnNotEquals aws:PrincipalArn ${role}`);
      continue;
    }
    // AUD-2c: the locked archive's one deny on writers other than the service's task role, exactly as audit-archive.ts
    // writes it (and archiveTaskFindings holds it there); any other shape, Sid, bucket or role still fails below
    const taskRole = refId(taskDefinitions(t).service?.[1].Properties?.TaskRoleArn);
    if (st.Sid === "OnlyTheTaskRoleWrites" && taskRole && lockedBuckets(t).has(refId(bp.Properties?.Bucket) ?? "") && json(st.Action) === json(ARCHIVE_WRITE_ONLY_ROLE)
      && json(c) === json({ ArnNotEquals: { "aws:PrincipalArn": { "Fn::GetAtt": [taskRole, "Arn"] } } })) continue;
    if (st.Effect === "Deny" && principalKey.test(json(c))) out.push(`${pid}: ${json(st.Sid ?? st.Action)} names a principal condition ${json(c).slice(0, 160)} (only the documents bucket's two put denies may, for ${role})`);
  }
  return out;
}

/** AUD-2s (R1.97): the service task names the locked archive (PLATFORM_AUDIT_ARCHIVE_BUCKET, _REGION) and, when the
 *  bucket's default retention is in days (staging), caps the app's keep-until date at exactly those days
 *  (PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS); a bucket kept in years (production) has no cap. Staging wired without the cap
 *  would let PF-11c's close and the chain anchor lock test lines for 7 years. Every container of every task definition
 *  is read (review round 1, I2; breaker m2): only the service's one container carries the archive settings, each once,
 *  as a plain value, never a secret. */
export function archiveCapFindings(t: Template, region = "ca-central-1"): string[] {
  const ids = archiveIds(t);
  if (ids.length !== 1) return [`${ids.length} archive buckets, not 1`];
  const id = ids[0], svc = taskDefinitions(t).service;
  if (!svc) return ["no service task definition"];
  const out: string[] = [], named = (k: string) => k.startsWith("PLATFORM_AUDIT_ARCHIVE_");
  const dr = g(t.Resources?.[id]?.Properties, "ObjectLockConfiguration", "Rule", "DefaultRetention") as { Days?: unknown; Years?: unknown } | undefined;
  if (typeof dr?.Days !== "number" && typeof dr?.Years !== "number") out.push(`${id}: no default retention in days or years`);
  for (const [tid, td] of all(t, "AWS::ECS::TaskDefinition")) for (const c of containers(td)) {
    const names = (c.Environment ?? []).map((e) => e.Name).filter(named), secrets = (c.Secrets ?? []).map((e) => e.Name).filter(named);
    if (secrets.length) out.push(`${tid}/${c.Name}: ${secrets.join(", ")} given as a secret, not a plain value`);
    if (new Set(names).size !== names.length) out.push(`${tid}/${c.Name}: an archive setting named twice`);
    if (tid !== svc[0] && names.length) { out.push(`${tid}/${c.Name}: carries an archive setting (only the service's container may)`); continue; }
    if (tid !== svc[0]) continue;
    if (containers(td).length !== 1) out.push(`${tid}: ${containers(td).length} containers, not 1 (they would share the task role's archive grants)`);
    const e = env(c), keep = e.get("PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS");
    if (json(e.get("PLATFORM_AUDIT_ARCHIVE_BUCKET")) !== json({ Ref: id })) out.push(`${tid}/${c.Name}: PLATFORM_AUDIT_ARCHIVE_BUCKET is ${json(e.get("PLATFORM_AUDIT_ARCHIVE_BUCKET"))}, not the archive ${id}`);
    if (e.get("PLATFORM_AUDIT_ARCHIVE_REGION") !== region) out.push(`${tid}/${c.Name}: PLATFORM_AUDIT_ARCHIVE_REGION is ${json(e.get("PLATFORM_AUDIT_ARCHIVE_REGION"))}, not ${region}`);
    if (typeof dr?.Days === "number" && keep !== String(dr.Days)) out.push(`${tid}/${c.Name}: the archive is kept ${dr.Days} days but PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS is ${json(keep)}: the app would lock test lines for years`);
    if (typeof dr?.Years === "number" && keep !== undefined) out.push(`${tid}/${c.Name}: the archive is kept ${dr.Years} years but PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS is ${json(keep)}: production keeps ARCHIVE_YEARS`);
  }
  return out;
}

/** SOCIAL-SIGN-IN: a provider's ProviderDetails without its client_secret, when that secret is exactly the dynamic reference to
 *  this stage's own Google or Microsoft sign-in secret by name (the one dynamic reference outside RDS's master password);
 *  any other client_secret stays in and is a finding. */
function withoutProviderSecret(p: Record<string, unknown> | undefined, stage: string | undefined): Record<string, unknown> {
  const d = { ...((p?.ProviderDetails ?? {}) as Record<string, unknown>) }, ok = [googleSignInSecretName, microsoftSignInSecretName].map((f) => `{{resolve:secretsmanager:${f(stage as "staging")}:SecretString:::}}`);
  if (stage && ok.includes(String(d.client_secret))) delete d.client_secret;
  return { all: { ...p, ProviderDetails: d } };
}

/** SOCIAL-SIGN-IN (design product/screens/social-sign-in/concept.md §2): with no Social client, no domain, provider or OAuth
 *  flow anywhere (break m3 as before). With one: it is the firm staff pool's only Social client, named xr-<stage>-staff-social,
 *  with a secret, the code grant only, scopes exactly openid, email and profile, refresh as its only auth flow, no existence
 *  errors, the 28-day refresh life, one callback `https://<this stack's CloudFront distribution>/api/platform/session/social/callback`
 *  and one sign-out URL on the same address, Google first and never COGNITO (no password through it); the staff pool has one
 *  prefix domain expatready-<stage>-staff; every provider is on the staff pool: Google with exactly `openid email profile`, the
 *  email, email_verified and name mapping and its secret by reference; at most one OIDC provider named Microsoft, its issuer a
 *  single tenant `https://login.microsoftonline.com/<tenant GUID>/v2.0`, email_verified from xms_edov; and the service gets the
 *  client's id, the domain, the providers and the client's secret from Secrets Manager (xr/<stage>/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET). */
export function socialFindings(t: Template, stage: string): string[] {
  const out: string[] = [];
  const staff = all(t, "AWS::Cognito::UserPool").find(([, p]) => String(p.Properties?.UserPoolName) === `xr-${stage}-staff`)?.[0];
  const socials = all(t, "AWS::Cognito::UserPoolClient").filter(([, c]) => isSocialClient(c));
  const domains = all(t, "AWS::Cognito::UserPoolDomain"), idps = all(t, "AWS::Cognito::UserPoolIdentityProvider");
  if (!socials.length) {
    for (const [id] of [...domains, ...idps]) out.push(`${id}: a sign-in domain or provider with no Social client (break m3)`);
    return out;
  }
  if (socials.length !== 1) out.push(`${socials.length} Social clients, not one`);
  const dist = all(t, "AWS::CloudFront::Distribution").map(([id]) => id);
  if (dist.length !== 1) out.push(`social sign-in with ${dist.length} CloudFront distributions: it is built in edge mode only, calling back to its own distribution`);
  const at = (path: string) => json({ "Fn::Join": ["", ["https://", { "Fn::GetAtt": [dist[0], "DomainName"] }, path]] });
  for (const [id, c] of socials) {
    const P = c.Properties ?? {};
    if (P.ClientName !== `xr-${stage}-staff-social`) { out.push(`${id}: OAuth flows on with no hosted domain or real callback (break m3): only the staff pool's Social client xr-${stage}-staff-social may have them`); continue; }
    if (!staff || refId(P.UserPoolId) !== staff) out.push(`${id}: a Social client off the firm staff pool`);
    if (P.GenerateSecret !== true) out.push(`${id}: the Social client has no secret (only our server may exchange its codes)`);
    if (P.AllowedOAuthFlowsUserPoolClient !== true || json(arr(P.AllowedOAuthFlows)) !== json(["code"])) out.push(`${id}: OAuth flows ${json(P.AllowedOAuthFlows)}, not the code grant only`);
    if (json(arr(P.AllowedOAuthScopes).map(String).sort()) !== json(["email", "openid", "profile"])) out.push(`${id}: scopes ${json(P.AllowedOAuthScopes)}, not exactly openid, email and profile`);
    if (json(arr(P.ExplicitAuthFlows)) !== json(["ALLOW_REFRESH_TOKEN_AUTH"])) out.push(`${id}: the Social client allows ${json(P.ExplicitAuthFlows)}, not refresh only`);
    if (P.PreventUserExistenceErrors !== "ENABLED") out.push(`${id}: the Social client tells whether a person exists`);
    if (P.RefreshTokenValidity !== STAFF_REFRESH_MINUTES || g(P, "TokenValidityUnits", "RefreshToken") !== "minutes") out.push(`${id}: the Social client's refresh token lasts ${json(P.RefreshTokenValidity)}, not ${STAFF_REFRESH_MINUTES} minutes (PF-4br)`);
    if (json(arr(P.CallbackURLs).map(json)) !== json([at(SOCIAL_CALLBACK_PATH)])) out.push(`${id}: callbacks ${json(P.CallbackURLs)}, not exactly https://<the distribution>${SOCIAL_CALLBACK_PATH}`);
    if (json(arr(P.LogoutURLs).map(json)) !== json([at(SOCIAL_SIGN_OUT_PATH)])) out.push(`${id}: sign-out URLs ${json(P.LogoutURLs)}, not exactly https://<the distribution>${SOCIAL_SIGN_OUT_PATH}`);
    const sip = arr(P.SupportedIdentityProviders).map(String);
    if (sip[0] !== "Google" || sip.includes("COGNITO") || sip.some((x) => !["Google", MICROSOFT_PROVIDER].includes(x)) || new Set(sip).size !== sip.length) out.push(`${id}: providers ${json(sip)}, not Google (and Microsoft) only`);
  }
  if (domains.length !== 1 || refId(domains[0]?.[1].Properties?.UserPoolId) !== staff || domains[0]?.[1].Properties?.Domain !== socialDomainPrefix(stage as "staging") || domains[0]?.[1].Properties?.CustomDomainConfig !== undefined)
    out.push(`sign-in domains ${json(domains.map(([, d]) => d.Properties))}, not the one prefix domain ${socialDomainPrefix(stage as "staging")} on the staff pool`);
  const names = idps.map(([, p]) => String(p.Properties?.ProviderName));
  if (!names.includes("Google")) out.push("social sign-in with no Google provider");
  for (const [id, p] of idps) {
    const P = p.Properties ?? {}, d = (P.ProviderDetails ?? {}) as Record<string, unknown>;
    if (refId(P.UserPoolId) !== staff) out.push(`${id}: a provider off the firm staff pool`);
    if (P.ProviderName === "Google" && P.ProviderType === "Google") {
      if (!GOOGLE_SIGNIN_CLIENT_PATTERN.test(String(d.client_id))) out.push(`${id}: Google client id ${json(d.client_id)} is not a Google OAuth client id`);
      if (d.authorize_scopes !== "openid email profile") out.push(`${id}: Google scopes ${json(d.authorize_scopes)}, not "openid email profile" (non-sensitive: no Google verification)`);
      if (d.client_secret !== `{{resolve:secretsmanager:${googleSignInSecretName(stage as "staging")}:SecretString:::}}`) out.push(`${id}: the Google secret is not read by reference from ${googleSignInSecretName(stage as "staging")}`);
      if (json(P.AttributeMapping) !== json({ email: "email", email_verified: "email_verified", given_name: "given_name", family_name: "family_name" })) out.push(`${id}: Google mapping ${json(P.AttributeMapping)}, not email, email_verified and the names`);
    } else if (P.ProviderName === MICROSOFT_PROVIDER && P.ProviderType === "OIDC") {
      const m = /^https:\/\/login\.microsoftonline\.com\/([0-9a-f-]+)\/v2\.0$/.exec(String(d.oidc_issuer));
      if (!m || !GUID_PATTERN.test(m[1])) out.push(`${id}: Microsoft issuer ${json(d.oidc_issuer)} is not one tenant's (the tenant is the link's tid)`);
      if (!GUID_PATTERN.test(String(d.client_id))) out.push(`${id}: Microsoft client id ${json(d.client_id)} is not a GUID`);
      if (d.authorize_scopes !== "openid email profile") out.push(`${id}: Microsoft scopes ${json(d.authorize_scopes)}, not "openid email profile"`);
      if (d.client_secret !== `{{resolve:secretsmanager:${microsoftSignInSecretName(stage as "staging")}:SecretString:::}}`) out.push(`${id}: the Microsoft secret is not read by reference from ${microsoftSignInSecretName(stage as "staging")}`);
      if (json(P.AttributeMapping) !== json({ email: "email", email_verified: "xms_edov" })) out.push(`${id}: Microsoft mapping ${json(P.AttributeMapping)}, not email with email_verified from xms_edov`);
    } else out.push(`${id}: provider ${json(P.ProviderName)} of type ${json(P.ProviderType)}: only Google and one Microsoft OIDC provider`);
  }
  if (new Set(names).size !== names.length) out.push(`providers ${json(names)} named twice`);
  const { service } = taskDefinitions(t), c = service && containers(service[1])[0], e = c ? env(c) : new Map<string, unknown>();
  if (socials[0] && json(e.get("PLATFORM_COGNITO_SOCIAL_CLIENT_ID")) !== json({ Ref: socials[0][0] })) out.push(`PLATFORM_COGNITO_SOCIAL_CLIENT_ID is ${json(e.get("PLATFORM_COGNITO_SOCIAL_CLIENT_ID"))}, not the Social client`);
  const wantProviders = names.includes(MICROSOFT_PROVIDER) ? "google,microsoft" : "google";
  if (e.get("PLATFORM_SOCIAL_PROVIDERS") !== wantProviders) out.push(`PLATFORM_SOCIAL_PROVIDERS is ${json(e.get("PLATFORM_SOCIAL_PROVIDERS"))}, not "${wantProviders}"`);
  if (!/amazoncognito\.com/.test(json(e.get("PLATFORM_COGNITO_DOMAIN"))) || !json(e.get("PLATFORM_COGNITO_DOMAIN")).includes(domains[0]?.[0] ?? "\u0000")) out.push(`PLATFORM_COGNITO_DOMAIN is ${json(e.get("PLATFORM_COGNITO_DOMAIN"))}, not the staff pool's sign-in domain`);
  const sec = c ? (c.Secrets ?? []).filter((x) => x.Name === SOCIAL_SECRET_NAME).map((x) => secretName(t, x.ValueFrom)) : [];
  if (json(sec) !== json([`xr/${stage}/${SOCIAL_SECRET_NAME}`])) out.push(`the service's ${SOCIAL_SECRET_NAME} comes from ${json(sec)}, not [xr/${stage}/${SOCIAL_SECRET_NAME}]`);
  const codeKey = c ? (c.Secrets ?? []).filter((x) => x.Name === SOCIAL_CODE_KEY) : [];
  if (json(codeKey.map((x) => secretName(t, x.ValueFrom))) !== json([`xr/${stage}/${SOCIAL_CODE_KEY}`])) out.push(`the service's ${SOCIAL_CODE_KEY} is not the stack's own xr/${stage}/${SOCIAL_CODE_KEY}`);
  else { const id = (codeKey[0].ValueFrom as { Ref?: string }).Ref, r = id ? t.Resources?.[id] : undefined;
    const gen = g(r?.Properties, "GenerateSecretString") as Record<string, unknown> | undefined;
    if (!r || gen?.SecretStringTemplate !== undefined) out.push(`${SOCIAL_CODE_KEY} is not random (made from a template, or not made by this stack)`);
    // #7585 review nit 2: every person's code secret is derived from this key, so its strength is pinned (as PLATFORM_FILES_LINK_KEY's)
    else if (gen?.PasswordLength !== 48 || gen?.ExcludePunctuation !== true || gen?.IncludeSpace !== false) out.push(`${SOCIAL_CODE_KEY} is ${json(gen?.PasswordLength)} characters (punctuation excluded: ${json(gen?.ExcludePunctuation)}, spaces: ${json(gen?.IncludeSpace)}), not 48 letters and digits`);
    // #7585 review (9ebf2456) nit 3: and under the stack's own KMS key, as every key the stack makes
    if (r && !ownKey(t, g(r.Properties, "KmsKeyId"))) out.push(`${SOCIAL_CODE_KEY} is not encrypted with a KMS key this stack defines (${json(g(r.Properties, "KmsKeyId"))})`); }
  return out;
}
