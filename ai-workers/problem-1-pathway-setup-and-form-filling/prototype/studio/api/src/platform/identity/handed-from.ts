// AG1-LEAVER (AG-1-50): "From <name>" on the Unassigned lists. A record a leaver's hand-over skipped carries the leaver's
// name in its hand-over audit line (`detail.fromName`, `detail.to` null); the list reads the record's latest such line.
// No column: the audit trail is the record (append-only), so no migration (the row's "no migration").
import type { Prisma } from "@prisma/client";
import { firmScope } from "../firm-scope.ts";

/** For each id, the leaver's name while the record's latest owner change is the `action` line that put it in Unassigned:
 *  a later line of `ends` (an assign, a take, a put-back) ends the tag (break F5); any other change (an edit, a priority)
 *  keeps it (break R2-2). */
export async function handedFrom(db: Pick<Prisma.TransactionClient, "$queryRaw">, firmId: string, action: string, ends: string[], ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await db.$queryRaw<{ key: string; action: string; name: string | null; to: string | null }[]>`
    select distinct on (entity_key) entity_key as key, action, detail->>'fromName' as name, detail->>'to' as to from audit_event
     where firm_id = ${firmScope(firmId).firmId}::uuid and entity_key = any(${ids}::text[]) and action = any(${[action, ...ends]}::text[])
     order by entity_key, at desc, id desc`;
  return new Map(rows.filter((r) => r.action === action && r.to === null && r.name).map((r) => [r.key, r.name!]));
}
