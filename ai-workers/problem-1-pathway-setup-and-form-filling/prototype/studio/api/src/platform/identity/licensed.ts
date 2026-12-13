// AG1-LICENCE (AG-1-58): "a licensed user" is an active person of the firm with a licence record and the represent duty's
// keys (BR-3), one rule for every caller: the retainers' representative list (front-office/retainers/service.ts, where it
// was first written) and the firm's default lead representative (features/default-lead-representative.ts).
// Runs in the caller's firm scope (PF-12); Test: tests/check_ag1_licence.ts, tests/check_fo5_retainers.ts.
import { Prisma, type PrismaClient } from "@prisma/client";
import { DUTY_KEYS } from "./keys.ts";

type Raw = Pick<PrismaClient, "$queryRaw"> | Pick<Prisma.TransactionClient, "$queryRaw">;

/** The firm's licensed people (AG-1-58): active, a licence record, and every key of the represent duty. By name. */
export async function licensedStaff(db: Raw, firmId: string): Promise<{ staffId: string; name: string }[]> {
  const keys = [...DUTY_KEYS.represent];
  const rows = await (db as Pick<PrismaClient, "$queryRaw">).$queryRaw<{ id: string; display_name: string }[]>(Prisma.sql`
    select s.id::text, s.display_name from platform_staff s
     join platform_staff_credential c on c.firm_id = s.firm_id and c.staff_id = s.id
    where s.firm_id = ${firmId}::uuid and s.status = 'ACTIVE'
      and (select count(distinct rp.permission_key) from platform_role_grant g join platform_role_permission rp on rp.role = g.role
            where g.firm_id = s.firm_id and g.staff_id = s.id and g.ended_at is null and rp.permission_key = any(${keys})) = ${keys.length}
    order by s.display_name, s.id`);
  return rows.map((r) => ({ staffId: r.id, name: r.display_name }));
}
