// CP1-PORTAL-SWITCH-UI (QA-1265, R1.62; Lead 2 on #7144): the screens for CP1-PORTAL-SWITCH's routes, no API change.
// * CasePortalSwitch, on the case page: the case's "Client portal" switch, drawn only for staff holding
//   agent/portal:configure-visibility (GET|PUT /api/platform/cases/:id/portal-switch). It says whether the client sees the
//   case's items in their portal, and whether that is set on this case or follows the firm's default.
// * FirmPortalDefault, on Settings › Advanced: the firm's default for new cases, drawn only for staff holding
//   agent/portal:configure-policy (GET|PUT /api/platform/portal/default).
// The server decides: a 403 or 404 shows the server's own words where the person acted, and the switch shows the stored
// value after every refusal.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useToast } from "@/lib/api";
import { cn } from "@/lib/utils";
import { staffApi, StaffApiError, useMe, useStaffToken } from "@/modules/platform/session";

export const PORTAL_SWITCH_KEY = { visibility: "agent/portal:configure-visibility", policy: "agent/portal:configure-policy" } as const;
const CaseSwitch = z.object({ caseId: z.string(), portalOn: z.boolean(), setOnCase: z.boolean(), firmDefault: z.boolean() });
type CaseSwitch = z.infer<typeof CaseSwitch>;
const Default = z.object({ on: z.boolean() });

/** The server's words for a refusal it explained (403, 404, 409, 422); anything else is a plain retry line. */
const refusal = (e: unknown) => e instanceof StaffApiError && e.status < 500 && e.status !== 401 ? e.message : "Not changed. Try again.";
const onOff = (on: boolean) => (on ? "On" : "Off");

/** The switch itself: a button with role switch, its state in words beside it (never colour alone). */
function SwitchButton({ on, busy, labelledBy, describedBy, onFlip, data }: { on: boolean; busy: boolean; labelledBy: string; describedBy: string; onFlip: () => void; data: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelledBy} aria-describedby={describedBy} aria-disabled={busy || undefined} aria-busy={busy || undefined}
      onClick={() => { if (!busy) onFlip(); }} {...{ [data]: "" }}
      className={cn("inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border px-1 py-1 pr-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40",
        on ? "border-primary bg-primary/10 text-text" : "border-border bg-surface text-text")}>
      <span aria-hidden className={cn("relative h-6 w-11 rounded-full transition-colors", on ? "bg-primary" : "bg-text-muted/40")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]", on ? "left-[22px]" : "left-0.5")} />
      </span>
      <span data-portal-switch-state>{onOff(on)}</span>
    </button>
  );
}

/** The case page's "Client portal" switch (agent/portal:configure-visibility); nothing is drawn without the key. */
export function CasePortalSwitch({ caseId }: { caseId: string }) {
  const token = useStaffToken(), me = useMe(), qc = useQueryClient(), toast = useToast();
  const may = !!me.data?.keys.includes(PORTAL_SWITCH_KEY.visibility);
  const key = ["pf", "portal-switch", token, caseId];
  const q = useQuery({ queryKey: key, enabled: may, retry: false, queryFn: async () => CaseSwitch.parse(await staffApi(`/platform/cases/${encodeURIComponent(caseId)}/portal-switch`)) });
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const held = React.useRef(false);   // a double click sends one PUT (busy arrives a render late)
  if (!may) return null;
  const flip = async (s: CaseSwitch) => {
    if (held.current) return; held.current = true; setBusy(true); setProblem(null);
    try {
      const saved = CaseSwitch.parse(await staffApi(`/platform/cases/${encodeURIComponent(caseId)}/portal-switch`, { method: "PUT", json: { on: !s.portalOn } }));
      qc.setQueryData(key, saved);
      toast.push({ tone: "ok", text: `Client portal turned ${saved.portalOn ? "on" : "off"} for this case` });
    } catch (e) {
      setProblem(refusal(e));
      await qc.invalidateQueries({ queryKey: key });   // show the stored value, whatever happened
    } finally { held.current = false; setBusy(false); }
  };
  const s = q.data;
  const words = !s ? "" : s.portalOn ? "The client sees this case's items in their portal." : "The client does not see this case's items in their portal.";
  const where = !s ? "" : s.setOnCase ? `Set on this case. The firm's default for new cases is ${onOff(s.firmDefault).toLowerCase()}.` : `Follows the firm's default (${onOff(s.firmDefault).toLowerCase()}).`;
  return (
    <section aria-labelledby={`portal-switch-h-${caseId}`} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 rounded-lg border border-border bg-surface-raised px-3 py-2"
      data-case-portal-switch={q.isError ? "error" : s ? (s.portalOn ? "on" : "off") : "loading"}>
      <div className="min-w-0 flex-1 basis-56">
        <h3 id={`portal-switch-h-${caseId}`} className="text-sm font-semibold text-text">Client portal</h3>
        {q.isError ? <p role="alert" className="mt-0.5 text-sm text-text-danger" data-portal-switch-problem>{refusal(q.error) === "Not changed. Try again." ? "Could not read the client portal switch. Reload the page." : refusal(q.error)}</p>
          : !s ? <p role="status" className="mt-0.5 text-sm text-text-muted" data-loading>Loading…</p>
          : <>
            <p id={`portal-switch-words-${caseId}`} className="mt-0.5 text-sm text-text-muted" data-portal-switch-words>{words} {where}</p>
            {problem ? <p role="alert" className="mt-0.5 text-sm text-text-danger" data-portal-switch-problem>{problem}</p> : null}
          </>}
      </div>
      {s ? <SwitchButton on={s.portalOn} busy={busy} labelledBy={`portal-switch-h-${caseId}`} describedBy={`portal-switch-words-${caseId}`} onFlip={() => void flip(s)} data="data-portal-switch-control" /> : null}
    </section>
  );
}

/** Settings › Advanced: the firm's default for new cases (agent/portal:configure-policy); nothing is drawn without the key. */
export function FirmPortalDefault({ keys }: { keys: readonly string[] }) {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const may = keys.includes(PORTAL_SWITCH_KEY.policy);
  const key = ["pf", "portal-default", token];
  const q = useQuery({ queryKey: key, enabled: may && !!token, retry: false, queryFn: async () => Default.parse(await staffApi("/platform/portal/default")) });
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const held = React.useRef(false);
  if (!may) return null;
  const flip = async (on: boolean) => {
    if (held.current) return; held.current = true; setBusy(true); setProblem(null);
    try {
      const saved = Default.parse(await staffApi("/platform/portal/default", { method: "PUT", json: { on: !on } }));
      qc.setQueryData(key, saved);
      await qc.invalidateQueries({ queryKey: ["pf", "portal-switch"] });   // the case pages show the firm's default
      toast.push({ tone: "ok", text: `Client portal for new cases turned ${saved.on ? "on" : "off"}` });
    } catch (e) {
      setProblem(refusal(e));
      await qc.invalidateQueries({ queryKey: key });
    } finally { held.current = false; setBusy(false); }
  };
  return (
    <section aria-labelledby="portal-default-h" className="rounded-xl border border-border bg-surface-raised" data-portal-default={q.isError ? "error" : q.data ? onOff(q.data.on).toLowerCase() : "loading"}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="portal-default-h" className="text-base font-semibold">Client portal for new cases</h2>
          <p id="portal-default-words" className="mt-1 text-sm text-text-muted" data-portal-default-words>
            On: a new case's items show to its client in their portal until someone changes the case's own switch. Existing cases keep the setting they have now.
          </p>
          {q.isError ? <p role="alert" className="mt-1 text-sm text-text-danger" data-portal-default-problem>{refusal(q.error) === "Not changed. Try again." ? "Could not read the firm's default. Reload the page." : refusal(q.error)}</p> : null}
          {problem ? <p role="alert" className="mt-1 text-sm text-text-danger" data-portal-default-problem>{problem}</p> : null}
        </div>
        {q.data ? <SwitchButton on={q.data.on} busy={busy} labelledBy="portal-default-h" describedBy="portal-default-words" onFlip={() => void flip(q.data.on)} data="data-portal-default-control" />
          : !q.isError ? <p role="status" className="text-sm text-text-muted" data-loading>Loading…</p> : null}
      </div>
    </section>
  );
}

