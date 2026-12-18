// IR-3: the header's read of the person's own firm (name, logo link and, UI-4a, brand colour), GET /api/platform/branding/header. Its own file
// with its own staffApi import, so the frame's shared session import line can change (PF-4br's sign-out) without it.
import { useQuery } from "@tanstack/react-query";
import { HeaderFirm } from "./header-identity";
import { staffApi } from "./session";

/** The signed-in person's firm for the header; off until someone is signed in (`firmId`). */
export function useHeaderFirm(token: string | null | undefined, firmId: string | undefined) {
  return useQuery({ queryKey: ["pf", "header-firm", token, firmId], enabled: !!firmId, retry: false, staleTime: 60_000, queryFn: async () => HeaderFirm.parse(await staffApi("/platform/branding/header")) });
}
