// PF-4bp part 1 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md r2 F3 and §8): staging is deployed in domain
// mode with `-c xr:domain=lab.expatready.com` (qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md steps 2-3) and
// serves the app at https://app.staging.lab.expatready.com. That deploy context already gives both staff pools passkeys
// (QA-643) with relying party `staging.lab.expatready.com`; the 4 Dec AWS read shows the live pools' first factors, relying
// party and user verification (reports/aws-evidence/2026-12-04/16-p23.out; that read has no WebAuthnFactorConfiguration or
// tier, which this file pins from the template only; PF-4bp part 2, review-fresh-2 N2). A WebAuthn relying party works on its own host and every host under it,
// so a passkey made there works on app.staging.lab.expatready.com: the pool half needs no new setting. This file pins it
// on that exact context, so a change that moves the relying party off the app's host fails here. No new context value
// (an earlier draft added one for no-domain mode; the fresh reviewer showed staging is not in that mode). Synth only:
// no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allStacks, buildApp } from "../lib/app.ts";
import type { Template } from "../lib/checks.ts";
import { poolFindings } from "../lib/service-checks.ts";

/** The context staging's deploys pass (qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md, step 3). */
const STAGING_CONTEXT = { "xr:domain": "lab.expatready.com", "xr:serviceTasks": "1" };
/** The host staging's app answers on (deploy-smoke.sh's target; qa/CAPABILITIES.md R1.1). */
const APP_HOST = "app.staging.lab.expatready.com";
const RP = "staging.lab.expatready.com";

type Props = { [k: string]: unknown; UserPoolName?: string; WebAuthnRelyingPartyID?: string; WebAuthnUserVerification?: string; WebAuthnFactorConfiguration?: string; Policies?: { SignInPolicy?: { AllowedFirstAuthFactors?: string[] } } };
type R = { Type: string; Properties?: Props };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const poolOf = (t: Template, name: string) => of(t, "AWS::Cognito::UserPool").find(([, p]) => p.Properties!.UserPoolName === name)!;
/** WebAuthn's rule for a page's relying party: its own host, or a parent of it on a label boundary (never a sibling). */
const coversHost = (rp: string, host: string) => host === rp || host.endsWith(`.${rp}`);

const staging = allStacks(buildApp({ context: STAGING_CONTEXT }).app).find((s) => s.name === "xr-staging")!.template;

test("PF-4bp part 1 pass: on staging's deploy context both staff pools take passkeys with user verification as both steps, relying party staging.lab.expatready.com", () => {
  for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) {
    const P = poolOf(staging, name)[1].Properties!;
    assert.deepEqual(P.Policies?.SignInPolicy?.AllowedFirstAuthFactors, ["PASSWORD", "WEB_AUTHN"], name);
    assert.equal(P.WebAuthnRelyingPartyID, RP, name);
    assert.equal(P.WebAuthnUserVerification, "required", name);
    assert.equal(P.WebAuthnFactorConfiguration, "MULTI_FACTOR_WITH_USER_VERIFICATION", name);
  }
  assert.deepEqual(poolFindings(staging, "staging", RP), []);
});

test("PF-4bp part 1 pass: that relying party covers the app's host app.staging.lab.expatready.com", () => {
  for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) assert.ok(coversHost(String(poolOf(staging, name)[1].Properties!.WebAuthnRelyingPartyID), APP_HOST), name);
});

test("PF-4bp part 1 fail: a relying party that does not cover the app's host is told apart, and poolFindings refuses it", () => {
  // the rule itself: a sibling, a longer host, a look-alike suffix and another site do not cover the app's host
  for (const rp of ["other.staging.lab.expatready.com", "app.staging.lab.expatready.com.evil.example", "ging.lab.expatready.com", "evil.example", "www.app.staging.lab.expatready.com"]) assert.equal(coversHost(rp, APP_HOST), false, rp);
  assert.equal(coversHost("lab.expatready.com", APP_HOST), true); // a parent covers it too; poolFindings still holds the pool to the stack's domain
  for (const [rp, name] of [["other.staging.lab.expatready.com", "xr-staging-staff"], ["evil.example", "xr-staging-own-staff"]] as const) {
    const t = clone(staging);
    poolOf(t, name)[1].Properties!.WebAuthnRelyingPartyID = rp;
    assert.ok(poolFindings(t, "staging", RP).join("\n").includes(`passkey relying party "${rp}", not ${RP}`), `${name} ${rp}`);
  }
});
