// AS-2cs (concept product/screens/AS-2cs/concept.md; R1.107; AG-3-34, AG-3-38, AG-3-41): the answers of AS-2c's share route
// and AS-2cs's three reads under /api/front-office/people/:personId/assessment. Shapes only: the server says whether the
// person may be given a copy and whether review comes first; the screen invents neither.
import { z } from "zod";
import { staffToken } from "@/modules/platform/session";

export const SHARE_KEY = "agent/assessment:share";
export const ENGAGE_LINE = "Engage the lead to share an assessment";

export const ShareItem = z.object({ id: z.string(), assessment_id: z.string(), program: z.string().nullable(), content_type: z.string(), pdf: z.boolean(), shared_by: z.string(), shared_at: z.string() });
export type ShareItem = z.infer<typeof ShareItem>;
export const Standing = z.object({ can_share: z.boolean(), review_before_sharing: z.boolean(), items: z.array(ShareItem) });
export type Standing = z.infer<typeof Standing>;
export const Shared = z.object({ id: z.string(), file_key: z.string(), pdf: z.boolean(), shared_at: z.string() }).passthrough();

/** A file route read as bytes with the staff token (a plain link or a frame's src carries no token: challenge M3). */
export async function fileOf(path: string): Promise<{ url: string; pdf: boolean } | { problem: string }> {
  const token = staffToken();
  // Fresh review I2: a fetch that fails outright (no network) is a plain problem, never a page error.
  let res: Response;
  try { res = await fetch(`/api${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }); }
  catch { return { problem: "Could not reach the server. Check the connection and try again." }; }
  if (!res.ok) {
    const p = await res.json().catch(() => ({})) as { detail?: string; title?: string };
    return { problem: p.detail ?? p.title ?? "Could not load the copy. Please try again." };
  }
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), pdf: (res.headers.get("content-type") ?? "").startsWith("application/pdf") };
}
