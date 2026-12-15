// SE-2 (Lead 7's ruling 3 on #6896): the Sample firm (`sample-firm`) seeds 4 people on its Team (Sample) plan of 5 seats
// since SE-2 added the front office and accounts person (`user-F`, Admin + Billing and finance). A suite that invites
// people into the Sample firm, or counts its Admins or seated staff, frees that seat at its own setup with this one helper:
// the front office person is deactivated (a deactivated person holds no seat and is no live Admin), so the suite's own
// seat arithmetic and role counts are what they were before SE-2. Every value is Sample.
//   freeSampleSeat(sql)   // sql: the suite's own psql runner on its database (as the database owner)

/** The actor id of the Sample firm's front office and accounts person (samples/firms.json, SE-2). */
export const FRONT_OFFICE_ACTOR = "user-F";

/** Deactivates the Sample firm's front office person on the suite's database; returns how many seats were freed (0 or 1:
 *  0 on a re-run, where the seed has left them deactivated). Review r2 nit on #6896: it throws when the person still holds
 *  a seat afterwards, so a suite never goes on with a seat it believes free. */
export function freeSampleSeat(sql: (q: string) => string): number {
  const n = sql(`with d as (update platform_staff s set status = 'DEACTIVATED' from platform_firm f where f.id = s.firm_id and f.key = 'sample-firm' and s.actor_id = '${FRONT_OFFICE_ACTOR}' and s.status <> 'DEACTIVATED' returning s.id) select count(*) from d`);
  const held = sql(`select count(*) from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.actor_id = '${FRONT_OFFICE_ACTOR}' and s.status <> 'DEACTIVATED'`);
  if (Number(held.split("\n").pop() || 0) !== 0) throw new Error(`freeSampleSeat: ${FRONT_OFFICE_ACTOR} still holds a Sample firm seat`);
  return Number(n.split("\n").pop() || 0);
}
