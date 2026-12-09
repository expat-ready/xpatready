// IR-8 (BR-3; concept product/screens/IR-8/concept.md): the walls between firms, counted live from the catalogue and classed
// as tests/check_pf12_walls.ts classes them (tests/lib/walls-classes.ts holds the suite's classes; tests/check_ir8_trust.ts
// asserts this file's "still to wall" equals the suite's on the same copy, so the two cannot drift apart unseen).
// Read-only catalogue reads as the app role; no table's rows are read here (the probe is firm-scope.ts's probeWalls).
type RawReader = { $queryRawUnsafe<T = unknown>(q: string, ...v: unknown[]): Promise<T> };

/** The families PF-12 walls (the suite's FAMILIES). */
export const WALL_FAMILIES = /^(platform_|fo_|money_|msg_|auto_|plat_complaint)/;
/** Platform-wide by design (the suite's EXCEPTIONS and its two platform-wide "elsewhere" tables): catalogues every firm
 *  reads, our own registers only the bypass reaches, the one audit trail and the event bus. Never "still to wall". */
export const PLATFORM_WIDE: readonly string[] = Object.freeze([
  "platform_plan", "platform_role_permission", "platform_setting_definition", "platform_permission_key", "platform_terms_version",
  "platform_plan_limit", "platform_limit_change",
  "platform_signup_pending", "plat_breach", "plat_breach_event", "plat_breach_notice", "plat_data_request", "plat_legal_hold", "plat_support_session",
  "audit_event", "module_event",
]);

export type WallCount = { firmTables: number; walled: number; platformWide: number; stillToWall: { area: string; count: number }[]; stillToWallNames: string[] };

/** One catalogue read: every table in the walls' scope (a family table, or any table with a firm_id or firm_key column),
 *  whether it is walled (row-level security on and forced, with a policy), and its class. */
export async function countWalls(db: RawReader): Promise<WallCount> {
  const rows = await db.$queryRawUnsafe<{ t: string; walled: boolean; firm_col: boolean }[]>(`select c.relname as t,
      (c.relrowsecurity and c.relforcerowsecurity and exists (select 1 from pg_policy p where p.polrelid = c.oid)) as walled,
      exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname in ('firm_id', 'firm_key') and not a.attisdropped) as firm_col
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by 1`);
  const scoped = rows.filter((r) => WALL_FAMILIES.test(r.t) || r.firm_col);
  const wide = scoped.filter((r) => PLATFORM_WIDE.includes(r.t));
  const rest = scoped.filter((r) => !PLATFORM_WIDE.includes(r.t));
  const still = rest.filter((r) => !r.walled).map((r) => r.t);
  const areas = new Map<string, number>();
  for (const t of still) { const a = areaOf(t); areas.set(a, (areas.get(a) ?? 0) + 1); }
  return { firmTables: scoped.length, walled: rest.length - still.length, platformWide: wide.length, stillToWall: [...areas].map(([area, count]) => ({ area, count })), stillToWallNames: still };
}
/** The plain area of a table still to wall: a family table is a platform record; anything else is the case side's. */
export const areaOf = (t: string) => (WALL_FAMILIES.test(t) ? "platform records" : "case files");
