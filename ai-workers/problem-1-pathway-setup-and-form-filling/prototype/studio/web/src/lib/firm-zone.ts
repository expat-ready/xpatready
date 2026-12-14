// QA-613: the firm's own time zone for staff screens, read once per session from `GET /api/platform/clock` (any signed-in
// staff member) and kept: every staff time is written in it through lib/format.ts, never in the browser's zone. While the
// zone loads the hook answers null and a label shows LOADING_TIME ("…"), never a time in the wrong zone. If the route
// cannot be read (after the query's retries), the browser's own zone is used, as before this change, rather than leaving
// every time blank for the session (review r1 N2).
import { useQuery } from "@tanstack/react-query";
import { staffApi, useStaffToken } from "@/modules/platform/session";

export const FIRM_ZONE_KEY = ["platform", "clock"] as const;
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function useFirmZone(): string | null {
  const token = useStaffToken();
  const q = useQuery({ queryKey: [...FIRM_ZONE_KEY, token], enabled: !!token, staleTime: Infinity, queryFn: () => staffApi<{ zone: string }>("/platform/clock") });
  return q.data?.zone ?? (q.isError ? browserZone() : null);
}
