// PF-8c: the deploy-access app (GitHub's OIDC provider and the deploy role), apart from the estate's app (bin/app.ts).
// `npm run synth:access` writes cdk.out.access/ with no account, key or network. The founder's one AWS step (CloudShell,
// deploy/RUNBOOK-deploy.md): npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access [-c xr:oidcProviderArn=<arn>]
import { App } from "aws-cdk-lib";
import { DeployAccessStack } from "../lib/deploy-access.ts";

const app = new App({ analyticsReporting: false, outdir: process.env.CDK_OUTDIR ?? "cdk.out.access" });
const existing = app.node.tryGetContext("xr:oidcProviderArn") as string | undefined;
new DeployAccessStack(app, "xr-deploy-access", { oidcProviderArn: existing });
app.synth();
