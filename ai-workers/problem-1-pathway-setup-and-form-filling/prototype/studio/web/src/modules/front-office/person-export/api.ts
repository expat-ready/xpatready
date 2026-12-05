// PF-26s (R1.34; concept-addendum.md §3, §4, §8): the reads and writes of one person's data export, under
// /api/front-office/people/:personId/exports (parts 1-2 on main). The screen only reads the API; the rules are in rules.ts.
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTabActive } from "@/components/workspace";
import { endSession, staffApi, StaffApiError, staffToken } from "../sales/session";
import { downloadOutcomeOf, ExportList, ExportView, fileNameOf, lineOf, offerOf, polls, STALE_MS, type DownloadOutcome } from "./rules";

const base = (personId: string) => `/front-office/people/${encodeURIComponent(personId)}/exports`;
export const exportKeys = { allowed: (p: string) => ["fo", "person-export", p, "allowed"], list: (p: string) => ["fo", "person-export", p, "list"] };

/** The server's answer to "is this action offered?", asked once per person and kept (§3). A refusal's words are kept
 *  for the "Not available yet" state. */
export function useOffer(personId: string | null) {
  const q = useQuery({
    queryKey: exportKeys.allowed(personId ?? "-"), enabled: !!personId, retry: false, staleTime: Infinity,
    queryFn: async () => {
      try { await staffApi(`${base(personId!)}/allowed`); return { status: 200, code: null, title: null, detail: null }; }
      catch (e) {
        if (e instanceof StaffApiError) return { status: e.status, code: e.problem.code ?? null, title: e.problem.title ?? null, detail: e.problem.detail ?? null };
        return null;   // a network error: hidden (§3), not the user's to act on
      }
    },
  });
  return { offer: offerOf(q.data ?? null), problem: q.data ?? null };
}

/** This user's exports of this person, newest first (the API lists only the requester's); polled every 5 s only while
 *  the latest is being prepared and the workspace tab shows (§8.9). */
export function useLatest(personId: string | null, enabled: boolean, expired: ReadonlySet<string>) {
  const shown = useTabActive();
  const q = useQuery({
    queryKey: exportKeys.list(personId ?? "-"), enabled: !!personId && enabled, retry: false,
    queryFn: async () => ExportList.parse(await staffApi(base(personId!))),
    refetchInterval: (query) => (polls(lineOf(query.state.data?.items[0], Date.now(), expired), shown) ? 5_000 : false),
  });
  // Break M1: a QUEUED export crossing STALE_MS while the page is open must turn into "Export failed" even though the
  // last poll brings back the same data (no re-render): one timer re-renders at the limit.
  const latest = q.data?.items[0], [, tick] = React.useState(0);
  const staleAt = latest?.state === "QUEUED" ? Date.parse(latest.createdAt) + STALE_MS : null;
  React.useEffect(() => {
    if (staleAt === null || staleAt <= Date.now()) return;
    const t = setTimeout(() => tick((n) => n + 1), staleAt - Date.now() + 50);
    return () => clearTimeout(t);
  }, [staleAt]);
  return { latest, line: lineOf(latest, Date.now(), expired) };
}

/** POST …/exports { reason }: the export (QUEUED), or the API's refusal (StaffApiError). */
export function useRequestExport(personId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reason: string) => ExportView.parse(await staffApi(base(personId), { method: "POST", json: { reason } })),
    onSettled: () => qc.invalidateQueries({ queryKey: exportKeys.list(personId) }),
  });
}

/** §8.1: the download needs the Bearer header, so it is fetched and saved as a file, never a plain link. */
export async function downloadExport(personId: string, exportId: string): Promise<DownloadOutcome> {
  let res: Response;
  const token = staffToken();
  try { res = await fetch(`/api${base(personId)}/${encodeURIComponent(exportId)}/download`, { headers: { authorization: `Bearer ${token}` } }); }
  catch { return downloadOutcomeOf(null); }
  // Break m3: a 401 ends the session here, as staffApi does (the sign-in card shows again), unless another session took over.
  if (res.status === 401) { if (staffToken() === token) endSession("NOT_SIGNED_IN"); return downloadOutcomeOf(401); }
  let title: string | undefined;
  if (!res.ok) { try { title = ((await res.json()) as { title?: string }).title; } catch { /* not JSON */ } }
  const outcome = downloadOutcomeOf(res.status, { title });
  if (outcome.to !== "save") return outcome;
  try {
    const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = fileNameOf(res.headers.get("content-disposition"));
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1_000);
  } catch { return downloadOutcomeOf(null); }
  return outcome;
}
