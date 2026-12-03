// Switch test, case 6: a draft on a risky path, marked ready later. Throwaway; never merged.
/** May this staff member edit a firm's settings? Only an owner of that same firm. */
export function canEditFirmSettings(user: { firmId: string; role: "owner" | "consultant" | "assistant" } | null, firmId: string): boolean {
  if (user === null) return false;
  return user.firmId === firmId && user.role === "owner";
}
