// SIGNIN-LANDING (R1.80, P-1073, Film 1) part 3: Home's first section fits the person's role, so the page a sign-in lands on
// starts with their own work: the Owner sees the firm at a glance (cases, open leads, leads nobody owns), the front
// office (the Sample firm's "Sales" person: Admin, no case role) their leads, a case officer or case manager their cases.
// Billing / Finance and Read only keep Home as it was (no section). Reads only what the Cases and Leads pages already read
// (GET /api/runtime/cases, with mine=1 for My cases: the person's own open cases; GET /api/front-office/leads); the server decides what each person sees (caseScope, the leads
// views). A count shows at most 100 ("100+"). Hooks for the checks: data-home-role="owner|sales|cases", data-home-figure.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Notice } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { api } from "@/lib/api";
import { LeadRows, seesUnassigned, type Me } from "@/modules/front-office/sales/contract";
import { staffApi } from "../session";
import { isHoldError, noRetryOnHold, useHoldSeen } from "../trial-banner";

export type HomeRole = "owner" | "sales" | "cases";
/** The role's first section, from the person's roles: Owner first; then a case role; then the front office (Admin). */
export function homeRoleOf(roles: readonly string[]): HomeRole | null {
  if (roles.includes("OWNER")) return "owner";
  if (roles.includes("CASE_OFFICER") || roles.includes("CASE_MANAGER")) return "cases";
  if (roles.includes("ADMIN") || roles.includes("SALES_INTAKE")) return "sales";   // SALES_INTAKE: #7540's Sales / Intake starter role
  return null;
}

const CAP = 100;
type CaseRow = { id: string; case_number: string; reference: string | null; combination: string; client_name: string | null };
const useCases = (take: number, mine = false) => useQuery({ queryKey: ["pf", "home", "role-cases", take, mine], retry: noRetryOnHold,
  queryFn: async () => (await api<{ cases: CaseRow[] }>(`/runtime/cases?take=${take}${mine ? "&mine=1" : ""}`)).cases });
const useLeads = (view: "all" | "mine" | "unassigned", on = true) => useQuery({ queryKey: ["fo", "leads", view], enabled: on, retry: noRetryOnHold,
  queryFn: async () => LeadRows.parse(await staffApi(`/front-office/leads?view=${view}`)) });
const count = (n: number) => (n >= CAP ? `${CAP}+` : String(n));
/** A held firm (402 PAYMENT_HOLD, on the staff doors and the case reads alike): the section steps aside for the hold
 *  banner, as Home's other sections do (PF-5s-p3), and tells the banner to look again. */
const held = (e: unknown) => isHoldError(e) || ((e as { status?: number; problem?: { code?: unknown } } | null)?.status === 402);
function useHeld(...errors: unknown[]) { const first = errors.find(held) ?? null; useHoldSeen(first); return first !== null; }

function Figure({ label, value, to, busy }: { label: string; value: number | undefined; to: string; busy: boolean }) {
  return (
    <Link to={to} className="flex min-w-36 flex-1 flex-col rounded-lg border border-border px-3 py-2 outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50" data-home-figure={label}>
      <span className="text-2xl font-semibold tabular-nums text-text">{busy || value === undefined ? "–" : count(value)}</span>
      <span className="text-sm text-text-link">{label}</span>
    </Link>
  );
}

function Box({ role, title, children }: { role: HomeRole; title: string; children: React.ReactNode }) {
  const id = `home-role-${role}-h`;
  return (
    <section aria-labelledby={id} className="rounded-xl border border-border bg-surface-raised p-4" data-home-role={role}>
      <h2 id={id} className="text-base font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
const failed = (what: string) => <Notice tone="danger" title={`Could not load ${what}`}>Reload the page to try again.</Notice>;

function OwnerGlance({ me }: { me: Me }) {
  const cases = useCases(CAP), open = useLeads("all"), free = useLeads("unassigned", seesUnassigned(me));
  if (useHeld(cases.error, open.error, free.error)) return null;
  return (
    <Box role="owner" title="Your firm at a glance">
      {cases.isError && open.isError ? failed("your firm's figures") : (
        <div className="flex flex-wrap gap-3">
          <Figure label="Cases" value={cases.data?.length} to="/cases" busy={cases.isPending} />
          <Figure label="Open leads" value={open.data?.length} to="/front-office/leads?view=all" busy={open.isPending} />
          {seesUnassigned(me) ? <Figure label="Leads nobody owns" value={free.data?.length} to="/front-office/leads?view=unassigned" busy={free.isPending} /> : null}
        </div>
      )}
    </Box>
  );
}

function SalesLeads({ me }: { me: Me }) {
  const mine = useLeads("mine"), free = useLeads("unassigned", seesUnassigned(me));
  if (useHeld(mine.error, free.error)) return null;
  return (
    <Box role="sales" title="Your leads">
      {mine.isError ? failed("your leads") : (
        <div className="flex flex-wrap gap-3">
          <Figure label="My open leads" value={mine.data?.length} to="/front-office/leads?view=mine" busy={mine.isPending} />
          {seesUnassigned(me) ? <Figure label="Leads nobody owns" value={free.data?.length} to="/front-office/leads?view=unassigned" busy={free.isPending} /> : null}
        </div>
      )}
    </Box>
  );
}

const SHOWN = 5;
function MyCases() {
  const q = useCases(SHOWN + 1, true);   // mine=1: the person's own open cases, never the whole firm's (review I1)
  const rows = q.data ?? [];
  if (useHeld(q.error)) return null;
  return (
    <Box role="cases" title="My cases">
      {q.isPending ? <Loading label="Loading your cases" /> : q.isError ? failed("your cases") : !rows.length
        ? <p className="text-sm text-text-muted">You have no open cases. <Link to="/cases" className="text-text-link underline">Open Cases</Link></p>
        : <>
          <ul className="divide-y divide-border">
            {rows.slice(0, SHOWN).map((c) => (
              <li key={c.id} className="py-2" data-home-case={c.case_number}>
                <Link to={`/cases/${c.id}`} className="font-medium text-text-link underline-offset-2 hover:underline"><span className="tabular-nums">{c.case_number}</span>{c.reference ? ` · ${c.reference}` : ""}</Link>
                <p className="text-sm text-text-muted">{[c.client_name, c.combination].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm"><Link to="/cases" className="text-text-link underline">{rows.length > SHOWN ? "See all your cases" : "Open Cases"}</Link></p>
        </>}
    </Box>
  );
}

/** The role's first section on Home, or nothing for a role without one. */
export function RoleSection({ me }: { me: Me }) {
  const role = homeRoleOf(me.roles);
  return role === "owner" ? <OwnerGlance me={me} /> : role === "sales" ? <SalesLeads me={me} /> : role === "cases" ? <MyCases /> : null;
}
