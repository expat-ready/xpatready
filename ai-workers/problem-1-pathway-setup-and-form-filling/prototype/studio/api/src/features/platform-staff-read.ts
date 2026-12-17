// PF-4b (contracts §1.2, §7): staff reads, web session, invitation acceptance. The provider's admin side follows
// PLATFORM_IDENTITY: local → the stand-in; otherwise the Cognito admin adapter (PF-4bc; 503 when no pool is configured).
// PF-19r: MAIL_PORT is the app's MailPort over MessagePort (MESSAGES_MAIL, features/platform-messages.ts), so the
// invitation and the two-step reset notice get the one layout, the firm's sender name, the consent gate and the daily cap.
import type { Feature } from "../features.ts";
import { PlatformClock, identityConfig } from "../platform/identity/port.ts";
import { MAIL_PORT } from "../platform/identity/session/mail.ts";
import { CognitoIdentityAdmin, IDENTITY_ADMIN_PORT, LocalIdentityAdmin, type IdentityAdminPort } from "../platform/identity/session/provider.ts";
import { PlatformPasskeyController, PlatformSessionController, PlatformSocialController, PlatformSignInController, PublicInvitationController } from "../platform/identity/session/routes.ts";
import { CognitoPasskeys } from "../platform/identity/session/cognito-passkey.ts";
import { LocalPasskeys, PASSKEY_PORT } from "../platform/identity/session/passkey.ts";
import { PASSKEY_DECOY_KEY, PasskeyDoor } from "../platform/identity/session/passkey-door.ts";
import { StaffRefresh } from "../platform/identity/session/refresh.ts";
import { CognitoSocial, NoSocial, SOCIAL_PORT } from "../platform/identity/session/social.ts";
import { SOCIAL_CODE_KEY, SOCIAL_ORIGIN, SocialDoor } from "../platform/identity/session/social-door.ts";
import { PlatformSession } from "../platform/identity/session/service.ts";
import { CognitoSignIn } from "../platform/identity/session/cognito-sign-in.ts";
import { LocalSignIn, NotSetUpSignIn, SIGN_IN_BOX, SIGN_IN_PORT, SignInDoor } from "../platform/identity/session/sign-in.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { Secret } from "../platform/config/secret.ts";
import { aesGcmSecretBox } from "../platform/secret-box/aes-gcm.ts";
import { createHash, hkdfSync, randomBytes } from "node:crypto";
import { StaffReadController } from "../platform/staff-read/routes.ts";
import { StaffReads } from "../platform/staff-read/service.ts";
import { MESSAGES_MAIL } from "./platform-messages.ts";

// PF-4bs part 4: the Cognito side seals its set-password codes with the same box as the sign-in attempts (another purpose).
const adminFrom = (clock: PlatformClock) => { const c = identityConfig(); return c.identity === "local" ? new LocalIdentityAdmin(() => clock.now()) : new CognitoIdentityAdmin(c.cognito, { box: boxFrom() }); };
// PF-4bs part 2a/2b: the sign-in page's provider side (the stand-in; Cognito when a pool and app client are configured, part
// 2b; else 503) and the box that seals its
// attempts: the server's key ring, or on a local server without one a random key for this run (an attempt is 15 minutes).
/** ContextData's ServerName (break m5): the host the sign-in page is served from. */
const publicHost = () => { try { return new URL(process.env.STUDIO_PUBLIC_URL ?? "").host || undefined; } catch { return undefined; } };
const signInFrom = (clock: PlatformClock, admin: IdentityAdminPort) => { const c = identityConfig(); return c.identity === "local" ? new LocalSignIn(c.localSecret ? createHash("sha256").update(`pf4bs sign-in ${c.localSecret}`).digest() : randomBytes(32), () => clock.now(), (email) => (admin instanceof LocalIdentityAdmin ? admin.passwordOf(email) : undefined))
  : c.identity === "cognito" && c.cognito.userPoolId && c.cognito.clientId ? new CognitoSignIn(c.cognito, { serverName: publicHost() }) : new NotSetUpSignIn(); };
// PF-4bp part 3: PasskeyPort. The stand-in's relying party is the page's host (STUDIO_PUBLIC_URL, else this port on
// localhost: WebAuthn takes no IP address as a relying party); Cognito's the staff pool's Passkey client (ready only with
// its id and secret; else the passkey doors answer 503). QA-1060: Cognito's relying party is the stack's domain, which the
// stack also gives as PLATFORM_ADDRESS_SUFFIX (deploy/cdk/lib/service.ts), so the decoy's rpId is that; unset (a
// run outside a domain stack), none, never the firm-address default (review r1 N1). Exported for its test (review r1 I1).
export const passkeysFrom = (clock: PlatformClock) => { const c = identityConfig(); if (c.identity === "local") return new LocalPasskeys(new URL(process.env.STUDIO_PUBLIC_URL || `http://localhost:${process.env.STUDIO_PORT ?? 4400}`).origin, () => clock.now());
  const p = platformConfig().cognito, key = p.passkeyClientSecret ?? null; return new CognitoPasskeys({ userPoolId: p.userPoolId, passkeyClientId: p.passkeyClientId ?? null, passkeyClientSecret: key, relyingPartyId: platformConfig().addressSuffixGiven ? platformConfig().addressSuffix : null }); };
const boxFrom = () => { const c = platformConfig(); return c.secretBox ? aesGcmSecretBox(c.secretBox) : c.environment === "local" ? aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("sign-in attempt key (this run)", randomBytes(32).toString("base64"))]]) }) : null; };
/** PF-4bp part 3, break r3 M1: the passkey decoys' key, the same on every task behind the load balancer and across deploys:
 *  derived (HKDF, its own label) from the key ring's oldest held version, which changes only when the engineer retires it;
 *  on a local server without a key ring, from the local secret; else random for this run (one local process). */
const passkeyDecoyKey = () => {
  const c = platformConfig(), ring = c.secretBox;
  if (ring) { const v = Math.min(...ring.keys.keys()); return Buffer.from(hkdfSync("sha256", Buffer.from(ring.keys.get(v)!.reveal(), "base64"), Buffer.from("expat-ready passkey decoy"), Buffer.from(`v${v}`), 32)); }
  const local = identityConfig().localSecret;
  return local ? createHash("sha256").update(`pf4bp passkey decoy ${local}`).digest() : randomBytes(32);
};
// SOCIAL-SIGN-IN part b: the staff pool's built-in Google (and Microsoft) federation through the Social client, on Cognito
// only (no stand-in: the local server shows no social button); its code key; the page's origin (STUDIO_PUBLIC_URL, which the
// stack sets to the address Cognito calls back to).
export const socialFrom = () => { const c = identityConfig(), s = platformConfig().social;
  return c.identity !== "cognito" || !s ? new NoSocial() : new CognitoSocial({ userPoolId: c.cognito.userPoolId, clientId: s.clientId, clientSecret: s.clientSecret, domain: s.domain, providers: s.providers }); };
const socialCodeKey = () => { const k = platformConfig().social?.codeKey; return k ? Buffer.from(k.reveal(), "utf8") : null; };
const socialOrigin = () => { try { return new URL(process.env.STUDIO_PUBLIC_URL ?? "").origin; } catch { return ""; } };
export default {
  controllers: [PlatformSessionController, PlatformSignInController, PublicInvitationController, StaffReadController, PlatformPasskeyController, PlatformSocialController],
  providers: [{ provide: IDENTITY_ADMIN_PORT, useFactory: adminFrom, inject: [PlatformClock] }, { provide: MAIL_PORT, useExisting: MESSAGES_MAIL }, PlatformSession, StaffReads,
    { provide: SIGN_IN_PORT, useFactory: signInFrom, inject: [PlatformClock, IDENTITY_ADMIN_PORT] }, { provide: SIGN_IN_BOX, useFactory: boxFrom }, SignInDoor, StaffRefresh, { provide: PASSKEY_PORT, useFactory: passkeysFrom, inject: [PlatformClock] }, { provide: PASSKEY_DECOY_KEY, useFactory: passkeyDecoyKey }, PasskeyDoor,
    { provide: SOCIAL_PORT, useFactory: socialFrom }, { provide: SOCIAL_CODE_KEY, useFactory: socialCodeKey }, { provide: SOCIAL_ORIGIN, useFactory: socialOrigin }, SocialDoor],
} satisfies Feature;
