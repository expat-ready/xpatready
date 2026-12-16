// PF-4s: sign-in for ExpatReady's own staff on a pool of their own, the one guard of /api/system/* (APP_GUARD, after
// core.ts's and PF-4's) and the wall that keeps their sessions off every other path (api/src/platform/system-identity/).
// PF-117 part 1: StaffInvites (the invite link and the staff list), its mail the messages feature's MESSAGES_MAIL (PF-19p),
// SA7-AUTH-STG1: our staff's Cognito door (cognito-door.ts), its port only where PLATFORM_SYSTEM_IDENTITY=cognito, its
// attempts sealed by the server's key ring (none: the door answers 503).
// reached by its Symbol.for key (invites.ts STAFF_INVITE_MAIL).
// PF-117 part 2: the identity admin port (admin.ts: the stand-in's credential store; Cognito's admin calls are R1.5's).
// PlatformClock and IDENTITY_PORT are PF-4's own providers (features/platform-identity.ts), named again so each is one class.
import { APP_GUARD } from "@nestjs/core";
import { randomBytes } from "node:crypto";
import { Secret } from "../platform/config/secret.ts";
import type { Feature } from "../features.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { SystemGuard, SystemPlaneWall } from "../platform/system-identity/guard.ts";
import { SystemIdentityController, SystemInviteController, SystemStaffController } from "../platform/system-identity/routes.ts";
import { StaffInvites } from "../platform/system-identity/invites.ts";
import { SystemStaffAccess } from "../platform/system-identity/staff.ts";
import { SYSTEM_IDENTITY_ADMIN, systemIdentityAdminFromConfig } from "../platform/system-identity/admin.ts";
import { SYSTEM_SIGN_IN_BOX, SYSTEM_SIGN_IN_PORT, SystemCognitoDoor, systemSignInPortFromConfig } from "../platform/system-identity/cognito-door.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { aesGcmSecretBox } from "../platform/secret-box/aes-gcm.ts";
import { SYSTEM_IDENTITY_PORT, SystemIdentity, systemIdentityPortFromConfig } from "../platform/system-identity/service.ts";
/** As the firm door's: the server's key ring, or on a local server without one a random key for this run (an attempt is 15 minutes). */
const systemBoxFrom = () => { const c = platformConfig(); return c.secretBox ? aesGcmSecretBox(c.secretBox) : c.environment === "local" ? aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("system sign-in attempt key (this run)", randomBytes(32).toString("base64"))]]) }) : null; };
export default {
  controllers: [SystemIdentityController, SystemStaffController, SystemInviteController],
  providers: [PlatformClock, { provide: SYSTEM_IDENTITY_PORT, useFactory: systemIdentityPortFromConfig, inject: [PlatformClock] }, SystemIdentity, { provide: SYSTEM_IDENTITY_ADMIN, useFactory: systemIdentityAdminFromConfig }, { provide: SYSTEM_SIGN_IN_PORT, useFactory: systemSignInPortFromConfig }, { provide: SYSTEM_SIGN_IN_BOX, useFactory: systemBoxFrom }, SystemCognitoDoor,
    SystemStaffAccess, StaffInvites, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }],
} satisfies Feature;
