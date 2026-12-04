// FO-12b (AG-2-31 rule 4, AG-2-59 rules 2, 17; PF-20f n6): the front office's quiet check for FO_PERSON, registered on
// PF-20's registry. A person is quiet ("not started") when an import made or filled them and they have no lead: an
// import is a record only (PF-10t, AG-18-43, -59) and nothing is sent to it. A merged-away person is quiet too (the
// survivor is messaged, AG-2-91 rule 8). A person the firm does not have answers undefined: the engine reads it as
// "quiet state unknown" and sends nothing (fail closed). Unconfirmed: AG-2-59's "Start client automations" switch is not
// built; when it is, it ends a person's quiet state here.
import type { Prisma } from "@prisma/client";
import { firmScope } from "../../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;

export async function foPersonQuiet(tx: Tx, firmId: string, personId: string): Promise<boolean | undefined> {
  const p = await tx.foPerson.findFirst({ where: firmScope(firmId, { id: personId }), select: { id: true, mergedIntoId: true, _count: { select: { leads: true } } } });
  if (!p) return undefined;
  if (p.mergedIntoId) return true;
  if (p._count.leads > 0) return false;
  const imported = await tx.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM plat_import_row WHERE firm_id = ${firmId}::uuid AND record_id = ${personId}::uuid AND record_kind = 'fo_person' AND phase = 'RUN'`;
  return (imported[0]?.n ?? 0) > 0;
}

/** Many people at once (Message many's preview): the ids of the quiet ones among `ids` (missing ones count as quiet). */
export async function quietAmong(tx: Tx, firmId: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT x.id::text AS id FROM unnest(${ids}::uuid[]) AS x(id)
     WHERE NOT EXISTS (SELECT 1 FROM fo_person p WHERE p.firm_id = ${firmId}::uuid AND p.id = x.id)
        OR EXISTS (SELECT 1 FROM fo_person p WHERE p.firm_id = ${firmId}::uuid AND p.id = x.id AND p.merged_into_id IS NOT NULL)
        OR (NOT EXISTS (SELECT 1 FROM fo_lead l WHERE l.firm_id = ${firmId}::uuid AND l.person_id = x.id)
            AND EXISTS (SELECT 1 FROM plat_import_row r WHERE r.firm_id = ${firmId}::uuid AND r.record_id = x.id AND r.record_kind = 'fo_person' AND r.phase = 'RUN'))`;
  return new Set(rows.map((r) => r.id));
}
