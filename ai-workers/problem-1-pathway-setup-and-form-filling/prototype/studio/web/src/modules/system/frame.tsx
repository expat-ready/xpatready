// PF-17 part 4 PR B (R1.93; concept r2 §4a, §4b): our console's frame. The app's one Frame titled "Console" (BK-384: "ExpatReady · Console"),
// its own place line, a side menu by keys (none drawn when the person may open no page), the name and Sign out set apart
// at the end. No firm "?", no trial banner, no workspace tabs (PF-31 stays off: these pages are not a firm's). Until
// someone is signed in it shows the console's sign-in card, as the server's GET /api/system/session/door says
// (SA7-AUTH-STG1): on Cognito, email and password then the authenticator code (PasswordSignIn, plane "system"); where the
// stand-in exists, PF-4s's local stand-in by work email, with its own words; where neither, "not set up". The stand-in and
// its words never show where it is absent. Sign out ends the session in this tab.
import * as React from "react";
import { NavLink } from "react-router-dom";
import { Frame, tabName, useWhere, type Crumb } from "@/components/frame";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { COPY, endedWords, FIRM_READ_KEY, MAINTENANCE_COPY as MC, MAINTENANCE_KEY, MaintenanceIndicator, momentWords, SUPPORT_LIST_KEY, type SystemMe } from "./contract";
import { endSystemSession, systemApi, SystemApiError, systemSignedIn, systemSignIn, useSystemDoor, useSystemMe, useSystemSessionEnd, useSystemToken } from "./session";
import { PasswordSignIn } from "@/modules/platform/password-sign-in";
import { PRIVACY_SECTIONS } from "./privacy/contract";
import { PLATFORM_SECTIONS } from "./placeholders/sections";
import { SessionWatch } from "./session-watch";
import { useDemoChrome } from "@/lib/demo-chrome";   // QA-1301

/** Set by a sign-in on the card: the next page moves the focus to its heading once its first answer is in (review #9). */
let arrived = false;
export const takeArrival = () => { const a = arrived; arrived = false; return a; };

const MeCtx = React.createContext<SystemMe | null>(null);
/** The signed-in staff member, inside a console page. */
export const useSystemStaff = () => React.useContext(MeCtx)!;

const SECTIONS = [{ path: "/system/firms", label: "Firms", key: FIRM_READ_KEY }, { path: "/system/support", label: "Support", key: SUPPORT_LIST_KEY }];

function SignInCard({ because }: { because: string | null }) {
  const door = useSystemDoor();
  const heading = React.useRef<HTMLHeadingElement>(null);
  const demoChrome = useDemoChrome();   // QA-1301: the same rule as the firm's card (modules/platform/frame.tsx); the stand-in line also needs the stand-in door (SA7-AUTH-STG1)
  React.useEffect(() => { if (because) heading.current?.focus(); }, [because]);
  return (
    <section aria-labelledby="sys-sign-in" className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm" data-system-sign-in data-door={door.data ?? "unknown"}>
      <h1 id="sys-sign-in" ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{COPY.signInTitle}</h1>
      <p className="mt-1 text-sm text-text-muted">{COPY.signInLead}{door.data === "cognito" ? ` ${COPY.cognitoLead}` : door.data === "stand-in" && demoChrome ? <span data-system-sign-in-stand-in> {COPY.standInLead}</span> : null}</p>
      {because ? <Notice tone="info" className="mt-3"><span data-system-sign-in-ended>{because}</span></Notice> : null}
      {door.isPending ? <p role="status" className="mt-4 text-sm text-text-muted" data-loading>Checking how to sign in…</p>
        : door.isError ? <Notice tone="danger" className="mt-4" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void door.refetch()}>Retry</Button>}><span data-system-sign-in-error>{COPY.doorUnknown}</span></Notice>
          : door.data === "cognito" ? <div className="mt-4"><PasswordSignIn plane="system" headingLevel={2} onToken={(t, x) => systemSignedIn(t, x)} onSignedIn={() => { arrived = true; }} /></div>
            : door.data === "stand-in" ? <StandInForm />
              : <Notice tone="info" className="mt-4"><span data-system-sign-in-error>{COPY.standInOff}</span></Notice>}
    </section>
  );
}

/** PF-4s's local stand-in, by work email (only where the server says it exists). */
function StandInForm() {
  const [email, setEmail] = React.useState(""), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError(COPY.emailNeeded); return; }   // nothing is sent for a blank email (review #5)
    setBusy(true); setError(null);
    try { await systemSignIn(email.trim()); arrived = true; }
    catch (x) { setError(x instanceof SystemApiError ? (x.problem.code === "STAND_IN_OFF" ? COPY.standInOff : x.message) : "Could not sign in. Please try again."); }
    finally { setBusy(false); }
  };
  return (
      <form className="mt-4 flex flex-col gap-3" onSubmit={send} noValidate data-stand-in-sign-in>
        <Field label="Work email" error={null}><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required aria-invalid={error === COPY.emailNeeded || undefined} aria-describedby={error ? "sys-sign-in-error" : undefined} /></Field>
        {error ? <p id="sys-sign-in-error" role="alert" className="text-sm text-text-danger" data-system-sign-in-error>{error}</p> : null}
        <Button type="submit" busy={busy} className="self-start max-sm:min-h-11">Sign in</Button>
      </form>
  );
}

/** PF-21rs A1 (concept §4): the side menu's groups; a group's heading shows only when one of its links does. */
// Console routes (Lead 14, 4 Dec): the "Platform" group holds every page planned for R1.113 to R1.120 (placeholders/sections.tsx).
const GROUPS: { label: string | null; sections: { path: string; label: string; key: string | null }[] }[] = [{ label: null, sections: SECTIONS }, { label: "Privacy", sections: PRIVACY_SECTIONS },
  { label: "Platform", sections: PLATFORM_SECTIONS }];
// PF-113 part 2 (concept §4, UXL-08): Maintenance is the Platform group's last entry.

/** PF-113 part 2 (BR-1; SA-12-22): the band under the header on every console page while maintenance is on. Read on each
 *  page, every 30 s (Sample) and at once after a change (the page drops this query); a failed read or `known: false`
 *  keeps the last answer and never invents ON (no answer yet: no band). */
export const INDICATOR_EVERY_MS = 30_000;
function MaintenanceBand({ me }: { me: SystemMe }) {
  const token = useSystemToken();
  const q = useQuery({ queryKey: ["sys", "maintenance", "indicator", token], enabled: !!token, retry: false, refetchInterval: INDICATOR_EVERY_MS, refetchOnMount: "always",
    // `known: false` counts as a failed read, so the last known answer stays (react-query keeps it on an error).
    queryFn: async () => { const v = MaintenanceIndicator.parse(await systemApi("/maintenance/indicator", { background: true }));   /* PF-116 part 2: never the person's activity */ if (!v.known) throw new Error("not known yet"); return v; } });
  const v = q.data;
  if (!v?.on) return null;
  const failed = q.isError;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-l-4 border-border border-l-warn bg-warn/15 px-4 py-2 text-sm text-text" data-maintenance-band>
      <span><span aria-hidden="true" className="text-text-warn">▲ </span><b className="text-text-warn">{MC.bandOn}</b> · {MC.bandWhat} · {v.estimatedEnd ? MC.bandEnd(momentWords(v.estimatedEnd)) : MC.bandNoEnd}{failed ? <span className="block text-xs text-text-muted" data-band-failed>{MC.bandFailed}</span> : null}</span>
      {me.keys.includes(MAINTENANCE_KEY) ? <NavLink to="/system/maintenance" className="text-text-link underline">{MC.open}</NavLink> : null}
    </div>
  );
}
const allowed = (me: SystemMe) => GROUPS.map((g) => ({ ...g, sections: g.sections.filter((s) => s.key === null || me.keys.includes(s.key)) })).filter((g) => g.sections.length);

function Menu({ me }: { me: SystemMe }) {
  const item = ({ isActive }: { isActive: boolean }) => cn("block rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", isActive ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-surface-sunken");
  const groups = allowed(me);
  if (!groups.length) return null;   // no empty column for someone who may open no page here (breaker 5)
  return <nav aria-label="Console" className="hidden w-48 shrink-0 border-r border-border bg-surface-raised p-3 md:block">
    {groups.map((g) => { const links = g.sections.map((s) => <NavLink key={s.path} to={s.path} className={item}>{s.label}</NavLink>);
      return g.label ? <div key={g.label} role="group" aria-labelledby={`sys-menu-${g.label}`} className="mt-3"><p id={`sys-menu-${g.label}`} className="px-3 pb-1 text-xs font-medium text-text-muted">{g.label}</p>{links}</div> : <React.Fragment key="top">{links}</React.Fragment>; })}
  </nav>;
}

function Place({ crumbs }: { crumbs: Crumb[] }) {
  useWhere([{ label: "Console", to: "/system/firms" }, ...crumbs], null);
  return null;
}

/** A console page: the frame, the place line, and the page once one of our staff is signed in. */
export function SystemFrame({ crumbs = [], children }: { crumbs?: Crumb[]; children: React.ReactNode }) {
  const token = useSystemToken(), end = useSystemSessionEnd(), me = useSystemMe();
  const who = token ? me.data : undefined;
  const page = crumbs.length ? crumbs[crumbs.length - 1].label : "Console";
  React.useEffect(() => { const was = document.title; document.title = tabName(page, "Console"); return () => { document.title = was; }; }, [page]);
  const mine = who ? allowed(who).flatMap((g) => g.sections) : [];
  return (
    <Frame area="outside" title="Console" home="/system/firms"
      controls={who ? <><span className="hidden max-w-48 truncate text-sm text-text-muted sm:inline" data-system-who>{who.name}</span>
        <Button variant="outline" size="sm" onClick={() => endSystemSession(null)}>Sign out</Button></> : null}
      menu={who ? <Menu me={who} /> : null} band={who ? <MaintenanceBand me={who} /> : null}>
      <Place crumbs={crumbs} />
      {!token ? <SignInCard because={endedWords(end.code, end.detail)} />
        // A 401 has ended the session already (the card above, with its reason); anything else keeps it and says so (review #4).
        : me.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void me.refetch()}>Retry</Button>}>
          <span data-system-me-error>{COPY.meFailed} {me.error instanceof SystemApiError ? me.error.message : ""}</span></Notice>
          : !who ? <p role="status" className="text-sm text-text-muted" data-loading>Checking who is signed in…</p>
            : <MeCtx.Provider value={who}>
              <SessionWatch key={token} />{/* PF-116 part 2: the idle warning and the 12-hour notice (one per tab) */}
              {mine.length ? <nav aria-label="Console sections" className="-mt-2 mb-4 flex flex-wrap gap-1 md:hidden">{mine.map((s) => <NavLink key={s.path} to={s.path} className="rounded-lg px-3 py-2 text-sm text-text-link">{s.label}</NavLink>)}</nav> : null}
              {children}</MeCtx.Provider>}
    </Frame>
  );
}
