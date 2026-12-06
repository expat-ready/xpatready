// PF-4ps part (b1) (R1.62, map row 62; AG-15-29, -30, -54; FO-14 as merged): the client's own progress stream and
// "last update", read by the client: GET /api/portal/stream (@PortalClient). Its own controller, as activation's and
// sign-in's (routes.ts), so the suites that mount only PortalController need no stream port (challenge M1).
// * The front office's Engagement.streamFor is reached through the PORTAL_STREAM token only (bound useExisting Engagement
//   in features/platform-client-portal-stream.ts): no import across modules.
// * "Last update" is streamFor's: the newest "Tell the client" update whose email was SENT or DELIVERED, never a
//   sign-in or an activity event (BR-7). One per person (Lead 36 on #5333, question 2), so a case filter leaves it as is.
// * The client's own activity events never leave the server: the answer is built field by field, `activity` dropped.
// * A case is named (caseId, caseNumber) only when it is one of the client's own cases (case_client.fo_person_id, as
//   ClientIdentity's own cases); any other case on an update reads as a general one: both null, its number never sent.
// * Each update's `date` is YYYY-MM-DD in the firm's time zone (platform.time_zone).
// * `?caseId=<one of the client's own cases>` keeps that case's updates; any other value (another client's case,
//   another firm's, an unknown or malformed id) is the same 404 as GET /api/portal/cases/:id. Any other query field is
//   a 422 naming it (PF-28's one input rule). The filter is FO-14's own query (streamFor's caseId), so the cap of 20 is
//   per case: a quiet case keeps its updates however many general ones follow (breaker Major 1; Lead 37 on #5372: (a)).
//   lastUpdate stays the person's.
import { Controller, Get, Header, Inject, Injectable, Query, Req } from "@nestjs/common";
import { z } from "zod";
import { Db } from "../../core.ts";
import { notInFirm, withFirm } from "../firm-scope.ts";
import { parseInput, strict } from "../http/input.ts";
import { readSetting, TIME_ZONE } from "../settings.ts";
import { PortalClient, clientOf, type ClientContext } from "./keys.ts";
import { UUID } from "./service.ts";

/** What the portal needs of the front office's stream (Engagement.streamFor's shape, FO-14). */
export type PortalStreamSource = {
  streamFor(firmId: string, personId: string, caseId?: string): Promise<{ lastUpdate: Date | null; updates: { at: Date; text: string; caseId: string | null }[] }>;
};
export const PORTAL_STREAM = Symbol.for("platform.PortalStreamSource");

export type PortalStreamItem = { at: string; date: string; text: string; caseId: string | null; caseNumber: string | null };
export type PortalStream = { lastUpdate: string | null; updates: PortalStreamItem[] };

// No length cap here: any value that is not a UUID is the one 404, as GET /api/portal/cases/:id (review Nit 2).
const StreamQuery = strict({ caseId: z.string().optional() });

@Injectable()
export class ClientStream {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PORTAL_STREAM) private readonly source: PortalStreamSource) {}

  async read(c: ClientContext, query: unknown): Promise<PortalStream> {
    const q = parseInput(StreamQuery, query ?? {});
    const filter = q.caseId === undefined ? null : q.caseId.toLowerCase();
    if (filter !== null && !UUID.test(filter)) return notInFirm("case");
    const [own, zone, stream] = await Promise.all([
      this.ownCases(c),
      withFirm(c.firmId, () => readSetting<string>(this.db, c.firmId, TIME_ZONE.key)),
      this.source.streamFor(c.firmId, c.personId, filter ?? undefined),
    ]);
    if (filter !== null && !own.has(filter)) return notInFirm("case");
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    const updates = stream.updates.map((u): PortalStreamItem => {
      const id = u.caseId?.toLowerCase() ?? null, number = id ? own.get(id) : undefined;
      return { at: u.at.toISOString(), date: day.format(u.at), text: u.text, caseId: number ? id : null, caseNumber: number ?? null };
    });
    return { lastUpdate: stream.lastUpdate?.toISOString() ?? null, updates };
  }

  /** The client's own cases (id → number): those whose case-side client names the account's person. */
  private ownCases(c: ClientContext) {
    return withFirm(c.firmId, async () => {
      const rows = await this.db.$queryRaw<{ id: string; n: string }[]>`SELECT k.id::text AS id, k.case_number AS n FROM runtime_case k
        JOIN case_client cc ON cc.id = k.client_id AND cc.firm_id = k.firm_id WHERE k.firm_id = ${c.firmId}::uuid AND cc.fo_person_id = ${c.personId}::uuid`;
      return new Map(rows.map((r) => [r.id, r.n]));
    });
  }
}

@Controller("api/portal")
export class PortalStreamController {
  constructor(@Inject(ClientStream) private readonly stream: ClientStream) {}

  // Never cached: the firm's own words to the client (breaker m2; a shared computer's browser cache).
  @Get("stream") @Header("Cache-Control", "no-store") @PortalClient("a client's own progress stream and last update")
  read(@Req() r: { portalClient?: ClientContext }, @Query() q: unknown) { return this.stream.read(clientOf(r), q); }
}
