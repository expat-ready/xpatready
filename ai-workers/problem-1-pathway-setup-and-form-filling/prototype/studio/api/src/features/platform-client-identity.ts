// PF-4p part 1 (R1.62): clients' own sign-in plane, the one guard of /api/portal/* (APP_GUARD) and the client's own reads
// (api/src/platform/client-identity/). PlatformClock is PF-4's own provider (features/platform-identity.ts), named again
// so each is one class. PF-4pa part 1: activation by invitation (ClientActivation) and the password port; part 2: sign-in
// with a password (ClientPasswordSignIn). CP9-3: the employer's roster read (EmployerRoster).
import { APP_GUARD } from "@nestjs/core";
import type { Feature } from "../features.ts";
import { ClientActivation } from "../platform/client-identity/activation.ts";
import { CLIENT_CREDENTIAL_PORT, clientCredentialPortFromConfig } from "../platform/client-identity/credential.ts";
import { EmployerRoster } from "../platform/client-identity/employer.ts";
import { ClientGuard } from "../platform/client-identity/guard.ts";
import { PortalActivationController, PortalController, PortalEmployerController, PortalSignInController } from "../platform/client-identity/routes.ts";
import { CLIENT_IDENTITY_PORT, ClientIdentity, clientIdentityPortFromConfig } from "../platform/client-identity/service.ts";
import { ClientPasswordSignIn } from "../platform/client-identity/sign-in.ts";
import { PlatformClock } from "../platform/identity/port.ts";
export default {
  controllers: [PortalController, PortalActivationController, PortalSignInController, PortalEmployerController],
  providers: [PlatformClock, { provide: CLIENT_IDENTITY_PORT, useFactory: clientIdentityPortFromConfig, inject: [PlatformClock] }, ClientIdentity, { provide: CLIENT_CREDENTIAL_PORT, useFactory: clientCredentialPortFromConfig }, ClientActivation, ClientPasswordSignIn, EmployerRoster, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }],
} satisfies Feature;
