// QA-613: the firm's own time zone for staff screens, read once per session from `GET /api/platform/clock` (any signed-in
// staff member) and kept: every staff time is written in it through lib/format.ts, never in the browser's zone. Until
// the zone has come back the hook answers null, and a caller writes nothing rather than a time in the wrong zone.
import { useQuery } from "@tanstack/react-query";
import { staffApi, useStaffToken } from "@/modules/platform/session";

export const FIRM_ZONE_KEY = ["platform", "clock"] as const;

export function useFirmZone(): string | null {
  const token = useStaffToken();
  const q = useQuery({ queryKey: [...FIRM_ZONE_KEY, token], enabled: !!token, staleTime: Infinity, queryFn: () => staffApi<{ zone: string }>("/platform/clock") });
  return q.data?.zone ?? null;
}
