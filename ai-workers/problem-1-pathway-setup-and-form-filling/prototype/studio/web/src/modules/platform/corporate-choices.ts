// CORP-HIDE-RETAIL (R1.80, P-1121): whether the corporate choices show: Pipeline's Individual / Corporate switch, a lead's
// "Engage as: Corporate" and Reports' client type. The same server answer as the Corporate menu (useCorporateOn: the
// firm's plan allows corporate cases AND its switch "We also work for employers" is on or a corporate record is on file).
// A person who may not open cases (Sales / Intake has no agent/case:show, so useCorporateOn never asks for them) reads the
// same answer from GET /api/platform/corporate-work (`offered`), which every staff member may read.
// true: show; false: hidden (an old address asking for a corporate choice is ignored); null: not known yet (nothing shows,
// and nothing in the address is dropped).
import { useQuery } from "@tanstack/react-query";
import { useCorporateOn } from "./frame";
import { staffApi, useMe, useStaffToken } from "./session";

export const corporateWorkKey = (token: string | null) => ["pf", "corporate-work", token];

export function useCorporateChoices(): boolean | null {
  const viaCases = useCorporateOn(), token = useStaffToken(), me = useMe();
  const known = !!token && !!me.data, cases = known && me.data!.keys.includes("agent/case:show");
  // useCorporateOn's own query, observed (never fetched here): it says whether its answer is in yet.
  const menu = useQuery<boolean>({ queryKey: ["pf", "corporate-module", token], enabled: false });
  const other = useQuery({ queryKey: corporateWorkKey(token), enabled: known && !cases, retry: 2, staleTime: 60_000,
    queryFn: async () => (await staffApi<{ offered?: unknown }>("/platform/corporate-work")).offered === true });
  if (!known) return null;
  if (cases) return menu.isSuccess ? viaCases : null;
  return other.isSuccess ? other.data === true : null;
}
