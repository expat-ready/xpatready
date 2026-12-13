// SE-2 (Lead 7's ruling 3 on #6896): the Sample firm (`sample-firm`) seeds 4 people on its Team (Sample) plan of 5 seats
// since SE-2 added the front office and accounts person (`user-F`, Admin + Billing and finance). A suite that invites
// people into the Sample firm, or counts its Admins or seated staff, frees that seat at its own setup with this one helper:
// the front office person is deactivated (a deactivated person holds no seat and is no live Admin), so the suite's own
// seat arithmetic and role counts are what they were before SE-2. Every value is Sample.
//   freeSampleSeat(sql)   // sql: the suite's own psql runner on its database (as the database owner)

/** The actor id of the Sample firm's front office and accounts person (samples/firms.json, SE-2). */
export const FRONT_OFFICE_ACTOR = "user-F";

/** Deactivates the Sample firm's front office person on the suite's database; returns how many seats were freed (0 or 1). */
export function freeSampleSeat(sql: (q: string) => string): number {
  const n = sql(`with d as (update platform_staff s set status = 'DEACTIVATED' from platform_firm f where f.id = s.firm_id and f.key = 'sample-firm' and s.actor_id = '${FRONT_OFFICE_ACTOR}' and s.status <> 'DEACTIVATED' returning s.id) select count(*) from d`);
  return Number(n.split("\n").pop() || 0);
}
