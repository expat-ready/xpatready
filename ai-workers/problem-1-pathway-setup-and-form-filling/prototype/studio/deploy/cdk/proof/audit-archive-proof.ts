// AUD-2c (map row 97): the one live proof of the archive's lock, in the founder's AWS account, deployed by hand from the
// Mac and never by CI or a lane. The same construct as the estate (lib/audit-archive.ts) with 1-day compliance retention
// and a 2-day lifecycle, alone in its own stack in ca-central-1 (no service, no access-log bucket). Bucket and key are
// kept on stack deletion (RemovalPolicy.RETAIN), so proof/cleanup-proof.sh removes them by hand once the day has passed.
//   npm run synth:proof                                                     (synth only, no account: cdk.out.proof/)
//   npx cdk deploy --app "node proof/audit-archive-proof.ts" xr-proof-audit-archive   (the founder, on the Mac)
//   bash proof/prove-object-lock.sh   then, after day 2,   bash proof/cleanup-proof.sh
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { App, CfnOutput, LegacyStackSynthesizer, Stack, type AppProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { AuditArchive } from "../lib/audit-archive.ts";
import { HOME_REGION } from "../lib/estate.ts";

export const PROOF_STACK = "xr-proof-audit-archive";

export class AuditArchiveProofStack extends Stack {
  readonly archive: AuditArchive;
  constructor(scope: Construct, id: string) {
    // the region is pinned in code, as the estate's is: a stray AWS_REGION cannot move the proof
    // no CDK bootstrap in the founder's account: LegacyStackSynthesizer deploys with the CLI's own credentials and needs
    // a bootstrap bucket only for assets, which this stack has none of (aws-cdk-lib 2.275.0 legacy.d.ts); no
    // BootstrapVersion parameter or rule is written (test/audit-archive.test.ts holds that)
    super(scope, id, { env: { region: HOME_REGION }, synthesizer: new LegacyStackSynthesizer(), description: "AUD-2c: one-day Object Lock proof (compliance mode); removed by proof/cleanup-proof.sh" });
    this.archive = new AuditArchive(this, "AuditArchive", { stage: "proof" });
    new CfnOutput(this, "BucketName", { value: this.archive.bucket.bucketName });
    new CfnOutput(this, "KeyId", { value: this.archive.key.keyId });
  }
}

export function buildProofApp(props: AppProps = {}): { app: App; stack: AuditArchiveProofStack } {
  const app = new App({ analyticsReporting: false, ...props });
  return { app, stack: new AuditArchiveProofStack(app, PROOF_STACK) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) buildProofApp({ outdir: process.env.CDK_OUTDIR ?? "cdk.out.proof" }).app.synth();
