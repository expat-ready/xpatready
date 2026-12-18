// QA-1420: a staff member changes their own password (identity/session/change-password.ts). The port follows
// PLATFORM_IDENTITY as the other sign-in ports (features/platform-staff-read.ts): local → the stand-in, checked by the
// sign-in port and kept by the stand-in admin; Cognito with a pool → ChangePassword with the person's own access token;
// else 503 SIGN_IN_NOT_SET_UP. Its own file, so it edits no line of another feature (features.ts).
import type { Feature } from "../features.ts";
import { identityConfig } from "../platform/identity/port.ts";
import { CognitoPasswordChange, LocalPasswordChange, NotSetUpPasswordChange, PASSWORD_CHANGE_PORT, PlatformPasswordController, StaffPasswordChange } from "../platform/identity/session/change-password.ts";
import { IDENTITY_ADMIN_PORT, LocalIdentityAdmin, type IdentityAdminPort } from "../platform/identity/session/provider.ts";
import { SIGN_IN_PORT, type SignInPort } from "../platform/identity/session/sign-in.ts";

export const passwordChangeFrom = (signIn: SignInPort, admin: IdentityAdminPort) => {
  const c = identityConfig();
  if (c.identity === "local" && admin instanceof LocalIdentityAdmin && signIn.via === "local") return new LocalPasswordChange(signIn, admin);
  if (c.identity === "cognito" && c.cognito.userPoolId) return new CognitoPasswordChange(c.cognito);
  return new NotSetUpPasswordChange();
};

export default {
  controllers: [PlatformPasswordController],
  providers: [{ provide: PASSWORD_CHANGE_PORT, useFactory: passwordChangeFrom, inject: [SIGN_IN_PORT, IDENTITY_ADMIN_PORT] }, StaffPasswordChange],
} satisfies Feature;
