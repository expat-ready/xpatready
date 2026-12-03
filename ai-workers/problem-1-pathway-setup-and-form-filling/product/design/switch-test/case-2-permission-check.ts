// Switch test, case 2: a file on a risky path (its name contains "permission"). Throwaway; never merged.
export type Role = "owner" | "consultant" | "assistant";

/** May this staff member read a case that belongs to `caseFirmId`? */
export function canReadCase(user: { firmId: string; role: Role } | null, caseFirmId: string): boolean {
  if (user === null) return false;
  return user.firmId === caseFirmId;
}
// case 4: a new push after Claude's approval
