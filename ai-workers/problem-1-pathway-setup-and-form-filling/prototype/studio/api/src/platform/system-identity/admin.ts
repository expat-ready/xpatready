// PF-117 part 2 (R1.117; SA-7-22): the identity admin port for our own staff: destroying a person's password and
// second-step methods, inside the deactivation's own transaction, so a factor delete that fails undoes the deactivation.
// * Local stand-in (PLATFORM_SYSTEM_IDENTITY=local): deletes the person's row in plat_system_staff_credential (PF-117 part
//   1's credential store: the scrypt hash and when the second step was set up).
// * Cognito: the pool's admin calls (AdminDeleteUser or AdminSetUserPassword plus AdminSetUserMFAPreference) belong to
//   R1.5 (held: AWS). Named, not built: until then a deactivation on a Cognito server still deactivates (the guard refuses
//   anyone not ACTIVE on every call, so the pool's methods open nothing) and records the factor removal as pending R1.5
//   (`pendingPool`), never as destroyed (review r1 I1: refusing would leave the person ACTIVE).
import type { Prisma } from "@prisma/client";
import { platformConfig } from "../config/settings.ts";

type Tx = Prisma.TransactionClient;
export const SYSTEM_IDENTITY_ADMIN = Symbol("SystemIdentityAdmin");
/** `pendingPool`: the pool still holds the methods; their removal waits on R1.5's admin calls. */
export type DestroyedFactors = { password: boolean; secondStep: boolean; pendingPool?: true };

export interface SystemIdentityAdminPort {
  /** Destroys the person's password and second-step methods, in the caller's transaction; throws when it cannot. */
  destroyFactors(tx: Tx, staffId: string): Promise<DestroyedFactors>;
}

/** The local stand-in's credential store. */
export class LocalStaffFactors implements SystemIdentityAdminPort {
  async destroyFactors(tx: Tx, staffId: string): Promise<DestroyedFactors> {
    const had = await tx.platSystemStaffCredential.findUnique({ where: { staffId }, select: { secondStepSetAt: true } });
    if (had) await tx.platSystemStaffCredential.delete({ where: { staffId }, select: { staffId: true } });
    return { password: !!had, secondStep: !!had?.secondStepSetAt };
  }
}

/** Cognito's admin calls: R1.5 (held: AWS). Until then nothing is removed from the pool, and the answer says so. */
export class CognitoStaffFactors implements SystemIdentityAdminPort {
  async destroyFactors(): Promise<DestroyedFactors> {
    return { password: false, secondStep: false, pendingPool: true };
  }
}

/** The adapter this server's configuration names: Cognito's when PLATFORM_SYSTEM_IDENTITY=cognito, else the stand-in's. */
export function systemIdentityAdminFromConfig(): SystemIdentityAdminPort {
  return platformConfig().systemIdentity.via === "cognito" ? new CognitoStaffFactors() : new LocalStaffFactors();
}
