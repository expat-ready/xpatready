// CORP-HIDE-RETAIL (R1.80, P-1121): whether the corporate choices show: Pipeline's Individual / Corporate switch, a lead's
// "Engage as: Corporate" and Reports' client type. The same answer as the Corporate menu (useCorporateOn: the firm's plan
// allows corporate cases AND its switch "We also work for employers" is on). A person who may not open cases (Sales /
// Intake has no agent/case:show, so useCorporateOn never asks for them) reads the same server answer from
// GET /api/platform/corporate-work, which every staff member may read. False while it is asked, so nothing flashes.
import { useQuery } from "@tanstack/react-query";
import { useCorporateOn } from "./frame";
import { staffApi, useMe, useStaffToken } from "./session";

export const corporateWorkKey = (token: string | null) => ["pf", "corporate-work", token];

export function useCorporateChoices(): boolean {
  const viaCases = useCorporateOn(), token = useStaffToken(), me = useMe();
  const other = !!token && !!me.data && !me.data.keys.includes("agent/case:show");
  const q = useQuery({ queryKey: corporateWorkKey(token), enabled: other, retry: 2, staleTime: 60_000,
    queryFn: async () => (await staffApi<{ offered?: unknown }>("/platform/corporate-work")).offered === true });
  return viaCases || (other && q.data === true);
}
