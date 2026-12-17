// FO-3s5 (R1.43; AG-4-40, AG-4-56, AG-4-59, AG-4-43; concept screens/fo-3-booking BR-18 and §5, board design/settings.html
// #c1): My account → Calendar inside PF-6's PlatformFrame. The caller's own connection only (GET/POST/DELETE
// /api/front-office/me/calendar, no key). Not connected: "Not connected" and one Connect button per provider the server
// offers (Microsoft hidden until its adapter lands, P-916). Connect asks the server for the provider's page and goes
// there; the provider sends the browser back to /account/calendar?calendar=connected|not-connected|failed|partial (FO-3s6). Connected:
// the calendars to tick ("Check for busy times", main pre-ticked), "Add my bookings to" (main pre-set), Save, and
// Disconnect with its confirm. Broken: "Needs reconnecting" and Reconnect. The server's refusal is shown on its field.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Button, Dialog, Field, Notice, Pill, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { PlatformFrame } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { ConnectAnswer, MyCalendarView, PATH, PROVIDER_WORDS, WORDS } from "./contract";

const API = "/front-office/me/calendar";

function MyCalendar() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const [params, setParams] = useSearchParams();
  const key = ["fo", "calendar", token];
  const q = useQuery({ queryKey: key, enabled: !!token, retry: false, queryFn: async () => MyCalendarView.parse(await staffApi(API)) });
  const [ticks, setTicks] = React.useState<string[] | null>(null);
  const [bookingCal, setBookingCal] = React.useState<string | null | undefined>(undefined);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"save" | "connect" | "disconnect" | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const disconnectBtn = React.useRef<HTMLButtonElement>(null);
  // Break m1 (round 1): only the words the callback sends (WORDS.back) are read (an own key: "__proto__" is nothing).
  const backWord = params.get("calendar"), back = backWord && Object.hasOwn(WORDS.back, backWord) ? backWord : null;
  // CONNECT-PARTIAL-GRANT: the permissions left unticked, by the callback's own words only (anything else is ignored).
  const missing = back === "partial" ? (params.get("missing") ?? "").split(",").filter((w) => Object.hasOwn(WORDS.missing, w)) : [];
  // FO-3s6-FOCUS (QA-907): Dismiss's focus move runs in the same commit that takes the notice away (a layout effect,
  // before the browser paints), never a frame later: in between, the focus sat on the page body (CI, a slow runner).
  const refocus = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!refocus.current || back) return;
    const to = document.querySelector<HTMLElement>("[data-calendar-connect], [data-calendar-reconnect]") ?? document.getElementById("cal-state") ?? document.getElementById("cal-root");
    if (!to) return;   // still loading: the next commit tries again
    refocus.current = false;
    to.focus();
  });

  if (q.isError) return <Notice tone="danger" title="Could not load your calendar settings" action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>;
  if (!q.data) return <p role="status" className="text-sm text-text-muted" data-loading>{WORDS.loading}</p>;
  const v = q.data;
  const providerWord = v.provider ? PROVIDER_WORDS[v.provider] : "";
  const shownTicks = ticks ?? v.busyCalendarIds, shownBooking = bookingCal === undefined ? v.bookingCalendarId : bookingCal;

  const connect = async (p: (typeof v.providers)[number]) => {
    if (busy) return;
    setBusy("connect"); setProblem(null);
    try { window.location.assign(ConnectAnswer.parse(await staffApi(`${API}/connect/${PATH[p]}`, { method: "POST", json: {} })).url); }
    catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Could not start the sign-in. Please try again."); setBusy(null); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("save"); setProblem(null); setErrors({});
    try {
      const after = MyCalendarView.parse(await staffApi(API, { method: "POST", json: { busyCalendarIds: shownTicks, bookingCalendarId: shownBooking } }));
      qc.setQueryData(key, after); setTicks(null); setBookingCal(undefined);
      toast.push({ tone: "ok", text: WORDS.saved });
    } catch (x) {
      if (x instanceof StaffApiError && x.problem.fields) setErrors(x.problem.fields as Record<string, string>);
      setProblem(x instanceof StaffApiError ? x.message : "Something went wrong. Nothing was saved. Please try again.");
    } finally { setBusy(null); }
  };
  const disconnect = async () => {
    setBusy("disconnect"); setProblem(null);
    try {
      const after = MyCalendarView.parse(await staffApi(API, { method: "DELETE" }));
      qc.setQueryData(key, after); setTicks(null); setBookingCal(undefined); setConfirm(false);
      toast.push({ tone: "ok", text: WORDS.disconnected });
    } catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Something went wrong. Please try again."); setConfirm(false); }
    finally { setBusy(null); }
  };

  // FO-3s6: Dismiss takes the notice away and puts the focus on the next action (Connect or Reconnect), else the section's
  // heading, else the section itself (calendar not available; break r1 m2), never on nothing (WCAG 2.4.3).
  const dismissBack = () => { refocus.current = true; params.delete("calendar"); params.delete("missing"); setParams(params, { replace: true }); };
  // CONNECT-PARTIAL-GRANT: a sign-in that did not connect offers Try again (the same provider's page, every box to tick).
  const retry = back && back !== "connected" && v.available && !v.connected && v.providers.length ? v.providers[0]! : null;

  return (
    <div id="cal-root" tabIndex={-1} className="flex max-w-2xl flex-col gap-6 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {back ? (
        <Notice tone={back === "connected" ? "ok" : "warn"} action={<div className="flex shrink-0 gap-2">
          {retry ? <Button busy={busy === "connect"} disabled={!!busy} onClick={() => void connect(retry)} data-calendar-try-again>{WORDS.tryAgain}</Button> : null}
          <Button variant="outline" onClick={dismissBack} data-calendar-dismiss>Dismiss</Button></div>}>
          <span role="status" data-calendar-back={back}>{WORDS.back[back]}</span>
          {missing.length ? <span className="mt-1 block" data-calendar-missing>{WORDS.missingLead} {missing.map((w) => WORDS.missing[w]).join("; ")}.</span> : null}
        </Notice>
      ) : null}
      {problem ? <Notice tone="danger" title="Not done"><span data-calendar-problem>{problem}</span></Notice> : null}
      {!v.available ? <Notice tone="info"><span data-calendar-unavailable>{WORDS.notAvailable}</span></Notice>
        : !v.connected ? (
          <section aria-labelledby="cal-state" data-calendar-state="not-connected">
            <h2 id="cal-state" tabIndex={-1} className="mb-3 text-base font-semibold">{WORDS.notConnected}</h2>
            <div className="flex flex-wrap gap-2">
              {v.providers.map((p) => <Button key={p} busy={busy === "connect"} disabled={!!busy} onClick={() => void connect(p)} data-calendar-connect={p}>{WORDS.connect(PROVIDER_WORDS[p])}</Button>)}
            </div>
          </section>
        ) : v.status === "NEEDS_RECONNECTING" ? (
          <section aria-labelledby="cal-state" data-calendar-state="needs-reconnecting">
            <h2 id="cal-state" tabIndex={-1} className="mb-2 flex items-center gap-2 text-base font-semibold">{providerWord} <Pill tone="warn">{WORDS.needsReconnecting}</Pill></h2>
            <p className="mb-3 text-sm text-text-muted">{WORDS.brokenHint}</p>
            <div className="flex flex-wrap gap-2">
              {v.provider && v.providers.includes(v.provider) ? <Button busy={busy === "connect"} disabled={!!busy} onClick={() => void connect(v.provider!)} data-calendar-reconnect>{WORDS.reconnect}</Button> : null}
              <Button ref={disconnectBtn} variant="outline" disabled={!!busy} onClick={() => setConfirm(true)} data-calendar-disconnect>{WORDS.disconnect}</Button>
            </div>
          </section>
        ) : (
          <form onSubmit={save} noValidate aria-labelledby="cal-state" data-calendar-state="connected">
            <h2 id="cal-state" tabIndex={-1} className="mb-3 flex items-center gap-2 text-base font-semibold">{providerWord} <Pill tone="ok">{WORDS.connected}</Pill></h2>
            {v.calendarsUnavailable || !v.calendars ? <Notice tone="warn"><span data-calendar-list-unavailable>{WORDS.listUnavailable}</span></Notice> : (
              <>
                <fieldset className="mb-4" aria-describedby={errors.busyCalendarIds ? "busy-hint busy-error" : "busy-hint"} data-calendar-busy>
                  <legend className="mb-1 text-sm font-medium">{WORDS.busy}</legend>
                  <p id="busy-hint" className="mb-2 text-xs text-text-muted">{WORDS.busyHint}</p>
                  {v.calendars.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 py-1 text-sm">
                      <input type="checkbox" className="size-4" checked={shownTicks.includes(c.id)} data-calendar-tick={c.id}
                        onChange={(e) => setTicks(e.target.checked ? [...shownTicks, c.id] : shownTicks.filter((x) => x !== c.id))} />
                      {c.name}{c.primary ? " (main)" : ""}
                    </label>
                  ))}
                  {errors.busyCalendarIds ? <p id="busy-error" role="alert" className="text-xs text-danger">{errors.busyCalendarIds}</p> : null}
                </fieldset>
                <Field label={WORDS.bookingCal} error={errors.bookingCalendarId ?? null} className="mb-4 max-w-sm">
                  <Select value={shownBooking ?? ""} onChange={(e) => setBookingCal(e.target.value || null)} data-calendar-booking>
                    <option value="">{WORDS.noBookingCal}</option>
                    {v.calendars.filter((c) => c.can_write).map((c) => <option key={c.id} value={c.id}>{c.name}{c.primary ? " (main)" : ""}</option>)}
                  </Select>
                </Field>
              </>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {v.calendars && !v.calendarsUnavailable ? <Button type="submit" busy={busy === "save"} disabled={!!busy} data-calendar-save>{WORDS.save}</Button> : null}
              <Button ref={disconnectBtn} type="button" variant="outline" disabled={!!busy} onClick={() => setConfirm(true)} data-calendar-disconnect>{WORDS.disconnect}</Button>
              <span className="text-xs text-text-muted">{WORDS.disconnectHint}</span>
            </div>
          </form>
        )}
      <Dialog open={confirm} onOpenChange={setConfirm} title={WORDS.confirmTitle(providerWord)} description={WORDS.confirmBody} returnFocus={() => disconnectBtn.current}
        footer={<><Button variant="outline" onClick={() => setConfirm(false)} data-calendar-keep>{WORDS.keep}</Button><Button busy={busy === "disconnect"} onClick={() => void disconnect()} data-calendar-confirm-disconnect>{WORDS.disconnect}</Button></>}>
      </Dialog>
    </div>
  );
}

export function MyCalendarPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.title }]}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.title}</h1>
      <p className="mb-4 text-sm text-text-muted">{WORDS.intro}</p>
      <MyCalendar />
    </PlatformFrame>
  );
}
