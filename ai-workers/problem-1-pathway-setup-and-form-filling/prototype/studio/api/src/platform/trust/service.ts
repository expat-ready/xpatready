// IR-8 (concept product/screens/IR-8/concept.md BR-3 to BR-7; Lead 44 on #5594): the Trust page's live reads, firm side
// only (the public /trust calls nothing). Every read is the session firm's own or the catalogue's; nothing is written.
//  * walls: the live count (walls.ts) and the probe (firm-scope.ts probeWalls); one live read per firm per 10 s, the
//    numbers cached (never the names: those are added per request, for Owner and Admin only).
//  * region: where this server and its files run (AWS_REGION, PLATFORM_FILES_REGION); none: "not hosted".
//  * sign-in: how many of the firm's staff signed in during the last 7 days (no names).
//  * Verify now (P-937): the firm's own chain, bounded (chain-read.ts); one per firm per 60 s and one at a time, both held
//    in this task's memory (two tasks: at most two a minute per firm; a question for the tech lead on the PR).
import { Inject, Injectable } from "@nestjs/common";
import { Db } from "../../core.ts";
import { platformConfig } from "../config/settings.ts";
import { filesAdapterOf, s3SettingsOf } from "../files/choose.ts";
import { firmScope, probeWalls } from "../firm-scope.ts";
import { problem, type StaffContext } from "../identity/keys.ts";
import { readChain, STATEMENT_TIMEOUT_MS, type ChainRead } from "./chain-read.ts";
import { countWalls, type WallCount } from "./walls.ts";

export const PROBE_EVERY_MS = 10_000;
export const VERIFY_EVERY_MS = 60_000;
export const VERIFY_DEADLINE_MS = 15_000;
/** The Sample firms whose lines go on the demo's own chain (migration audit__aud1c_hash_chain, aud_event_chain_key;
 *  tests/check_ir8_trust.ts fails when the migration's list and this one differ). */
export const SAMPLE_CHAIN_FIRMS: readonly string[] = ["sample-firm", "sample-solo"];
const NAMES_FOR = ["OWNER", "ADMIN"];

type Walls = Omit<WallCount, "stillToWallNames"> & { probe: { ok: boolean; readAt: string } };

@Injectable()
export class TrustService {
  private readonly walls = new Map<string, { at: number; walls: Walls; names: string[] }>();
  /** Break I-1: one live read per firm at a time; requests that arrive while it runs share it. */
  private readonly reading = new Map<string, Promise<{ at: number; walls: Walls; names: string[] }>>();
  private readonly verified = new Map<string, number>();
  /** Break m-2: each firm's last Verify answer, shown again with "too soon" (a reload or a colleague still sees it). */
  private readonly lastVerify = new Map<string, ChainRead & { checkedAt: string }>();
  /** Test seam: how many live reads this task has run (break I-1's check counts them). */
  liveReads = 0;
  private verifying = false;
  /** Test seams: the clock and Verify's deadline. */
  now: () => number = Date.now;
  deadlineMs = VERIFY_DEADLINE_MS;
  statementTimeoutMs = STATEMENT_TIMEOUT_MS;
  constructor(@Inject(Db) private readonly db: Db) {}

  /** GET /api/platform/trust/live */
  async live(actor: StaffContext) {
    const firmId = firmScope(actor.firmId).firmId;
    const hit = this.walls.get(firmId), fresh = hit && this.now() - hit.at < PROBE_EVERY_MS;
    let w = fresh ? hit : undefined, shared = false;
    if (!w) {
      let p = this.reading.get(firmId);
      shared = !!p;
      if (!p) {
        p = (async () => {
          this.liveReads++;
          const [count, probe] = [await countWalls(this.db), await probeWalls(this.db)];
          const { stillToWallNames, ...numbers } = count;
          const v = { at: this.now(), walls: { ...numbers, probe: { ok: probe.ok, readAt: new Date(this.now()).toISOString() } }, names: stillToWallNames };
          this.walls.set(firmId, v);
          return v;
        })().finally(() => this.reading.delete(firmId));
        this.reading.set(firmId, p);
      }
      w = await p;
    }
    const names = actor.roles.some((r) => NAMES_FOR.includes(r)) ? { stillToWallNames: w.names } : {};
    return { walls: { ...w.walls, ...names, cached: !!fresh || shared }, region: this.region(), signIn: { signedInLast7Days: await this.signedIn(firmId) } };
  }

  region() {
    const service = platformConfig().hosting?.region ?? null;
    let files: string | null;
    try { files = filesAdapterOf() === "s3" ? s3SettingsOf().region : null; } catch { files = null; }   // a refused files setting stops the start-up anyway
    return { service, files };
  }

  private async signedIn(firmId: string): Promise<number> {
    const [r] = await this.db.$queryRaw<{ n: number }[]>`select count(*)::int as n from platform_staff where firm_id = ${firmId}::uuid and last_sign_in_at > now() - interval '7 days'`;
    return Number(r?.n ?? 0);
  }

  /** POST /api/platform/trust/verify-chain */
  async verify(actor: StaffContext) {
    const firmId = firmScope(actor.firmId).firmId;
    if (SAMPLE_CHAIN_FIRMS.includes(actor.firmKey)) return { result: "sample" as const, linesRead: 0, checkedAt: new Date(this.now()).toISOString() };
    const last = this.verified.get(firmId);
    if (last !== undefined && this.now() - last < VERIFY_EVERY_MS) {
      const retryAfter = Math.ceil((VERIFY_EVERY_MS - (this.now() - last)) / 1000);
      const lastAnswer = this.lastVerify.get(firmId);
      return problem(429, "Checked a moment ago", `Your firm's chain was checked ${Math.floor((this.now() - last) / 1000)} seconds ago. You can check again in ${retryAfter} seconds.`, { code: "TOO_SOON", retryAfter, checkedAgo: Math.floor((this.now() - last) / 1000), ...(lastAnswer ? { last: lastAnswer } : {}) });
    }
    if (this.verifying) return problem(429, "Busy", "Another check is running on this server. Try again in a few seconds.", { code: "BUSY", retryAfter: 5 });
    this.verifying = true; this.verified.set(firmId, this.now());
    try {
      const r = { ...(await readChain(this.db, firmId, this.deadlineMs, this.now, this.statementTimeoutMs)), checkedAt: new Date(this.now()).toISOString() };
      this.lastVerify.set(firmId, r);
      return r;
    } finally { this.verifying = false; }
  }
}
