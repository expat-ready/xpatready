// IR-8: the Trust page's two live answers (api/src/platform/trust/service.ts) and the words for their states.
import { z } from "zod";

export const Verify = z.object({ result: z.enum(["no-break", "mismatch", "stopped", "sample"]), linesRead: z.number(), fromSeq: z.number().optional(), checkedAt: z.string() });
export type Verify = z.infer<typeof Verify>;
export const Live = z.object({
  walls: z.object({
    firmTables: z.number(), walled: z.number(), platformWide: z.number(),
    stillToWall: z.array(z.object({ area: z.string(), count: z.number() })),
    stillToWallNames: z.array(z.string()).optional(),
    probe: z.object({ ok: z.boolean(), readAt: z.string() }), cached: z.boolean(),
  }).nullable(),   // null: the walls read failed; the other boxes still answer (break R2-3)
  region: z.object({ service: z.string().nullable(), files: z.string().nullable() }),
  signIn: z.object({ signedInLast7Days: z.number() }),
  /** Verify's state for this firm: its last answer, seconds until the next run is allowed, its own run going now. */
  verify: z.object({ last: Verify.nullable(), retryAfter: z.number(), running: z.boolean() }),
});
export type Live = z.infer<typeof Live>;

export const TRUST_PATH = "/platform/trust";
export const PUBLIC_TRUST_PATH = "/trust";
export const AUDIT_READ = "agent/audit:read";
export const EXPORT_LIST = "agent/firm-data-export:list";
const REGION_NAMES: Record<string, string> = { "ca-central-1": "Canada, Central", "ca-west-1": "Canada, West" };
export const regionWords = (r: string) => (REGION_NAMES[r] ? `${r} (${REGION_NAMES[r]})` : r);
const n = (x: number) => x.toLocaleString("en-CA");
export const WORDS = {
  title: "Trust",
  subtitle: "How your firm's data is protected, and the proof you can check yourself.",
  publicSubtitle: "How ExpatReady protects an immigration firm's data. Each promise names its proof.",
  liveFailed: "We couldn't run the live check just now, so this box shows no result. Try again in a moment.",
  wallHolds: "Wall holds: with no firm set, and as an unknown firm, no walled record was visible.",
  wallNeeds: "Needs attention: the check saw a record it should not have, or could not run as the app. Our team is told by the walls suites; contact support.",
  notHosted: "Local copy: not hosted",
  noBreak: (lines: number) => `No break found in ${n(lines)} lines read`,
  mismatch: (seq: number) => `A line no longer matches, from line ${n(seq)}. Our team checks every chain every 30 minutes; contact support.`,
  stopped: (lines: number) => `Stopped after ${n(lines)} lines: the platform's own check covers the rest.`,
  running: "Your firm's chain is being checked now. The answer shows here when it is done.",
  waitFor: (s: number) => `You can check again in ${s} ${s === 1 ? "second" : "seconds"}.`,
  sample: "Sample firm: its changes are on the demo's own chain, which restarts at each reset.",
  platformCheck: "The platform also checks every chain every 30 minutes and alerts our team on a break. Nothing of a line's content is shown.",
  signedIn: (k: number) => `${n(k)} ${k === 1 ? "person" : "people"} signed in during the last 7 days`,
  walledLine: (w: { walled: number; firmTables: number; platformWide: number }) => `${n(w.walled)} of ${n(w.firmTables - w.platformWide)} firm tables walled · ${n(w.platformWide)} platform-wide by design.`,
  stillLine: (parts: { area: string; count: number }[]) => `Still to wall: ${parts.map((p) => `${n(p.count)} ${p.count === 1 ? "table" : "tables"} (${p.area})`).join(", ")}.`,
};
export const time = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" });
