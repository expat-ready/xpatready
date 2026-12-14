// PF-8a: the app with its two environments. Used by bin/app.ts (cdk synth) and by the tests, so both read one definition.
import { App, Stack, type AppProps } from "aws-cdk-lib";
import { Template as Assert } from "aws-cdk-lib/assertions";
import type { SynthStack, Template } from "./checks.ts";
import { BackupCopyStack } from "./backup.ts";
import { EstateStack, type Stage } from "./estate.ts";
import { EDGE, EDGE_ABORT_DAYS, EDGE_LOG_DAYS } from "./edge.ts";
import { WafLogsStack, WafStack, type WafMode } from "./waf.ts";

export const STAGES: Stage[] = ["staging", "production"];

export function buildApp(props: AppProps = {}): { app: App; stacks: Partial<Record<Stage, EstateStack>>; copies: Record<Stage, BackupCopyStack>; wafs?: Partial<Record<Stage, WafStack>> } {
  // No version-reporting metadata leaves (tech gate entry 8: telemetry off); account left unresolved (synth needs none).
  const app = new App({ analyticsReporting: false, ...props });
  // PF-8rc: each stage's ca-west-1 copy vault is its own stack, deployed before the home stack whose plan copies into it
  const copies = Object.fromEntries(STAGES.map((stage) => [stage, new BackupCopyStack(app, `xr-${stage}-copy`, { stage })])) as Record<Stage, BackupCopyStack>;
  // AWS-WAF: in edge mode a stage's web ACL (us-east-1) and its log bucket (ca-central-1) are built only with that stage's
  // mode named (`-c xr:wafMode:<stage>=count|block`, no default: review F-2, a deploy that forgets it builds nothing rather
  // than putting a blocking ACL back to count), and its home stack only with the mode and the ACL's ARN
  // (`-c xr:webAclArn:<stage>=<the WAF stack's WebAclArn output>`), so the first step deploys the WAF stacks alone and no
  // distribution is ever built without its web ACL (lib/waf.ts; README "AWS WAF")
  const edge = app.node.tryGetContext("xr:edge") === EDGE;
  if (app.node.tryGetContext("xr:wafMode") !== undefined) throw new Error("xr:wafMode is per stage: -c xr:wafMode:<stage>=count|block (edge mode only)");
  const modeOf = (stage: Stage) => app.node.tryGetContext(`xr:wafMode:${stage}`) as WafMode | undefined;
  const homes = STAGES.filter((stage) => !edge || (app.node.tryGetContext(`xr:webAclArn:${stage}`) !== undefined && modeOf(stage) !== undefined));
  const stacks: Partial<Record<Stage, EstateStack>> = Object.fromEntries(homes.map((stage) => [stage, new EstateStack(app, `xr-${stage}`, { stage })]));
  for (const stage of homes) stacks[stage]!.addStackDependency(copies[stage], "the plan copies into this vault");
  if (!edge) {
    for (const stage of STAGES) if (modeOf(stage) !== undefined) throw new Error(`xr:wafMode:${stage} is for xr:edge=cloudfront only (AWS WAF sits on the edge's distribution)`);
    return { app, stacks, copies };
  }
  const wafs = Object.fromEntries(STAGES.filter((stage) => modeOf(stage) !== undefined).map((stage) => {
    const logs = new WafLogsStack(app, `xr-${stage}-waf-logs`, { stage, logDays: EDGE_LOG_DAYS, abortDays: EDGE_ABORT_DAYS });
    const waf = new WafStack(app, `xr-${stage}-waf`, { stage, mode: modeOf(stage)! });
    waf.addStackDependency(logs, "the web ACL logs into this bucket");
    stacks[stage]?.addStackDependency(waf, "the distribution takes this web ACL");
    return [stage, waf];
  })) as Partial<Record<Stage, WafStack>>;
  return { app, stacks, copies, wafs };
}

/** Every stack of an app, nested stacks included, with its synthesized template: the region guard's input, so a stack
 *  added later (a us-east-1 certificate stack, a nested stack) is scanned without anyone remembering to list it. */
export function allStacks(app: App): SynthStack[] {
  return app.node.findAll().filter((c): c is Stack => Stack.isStack(c)).map((s) => ({
    name: s.node.path,
    region: s.region,
    template: Assert.fromStack(s).toJSON() as Template,
  }));
}
