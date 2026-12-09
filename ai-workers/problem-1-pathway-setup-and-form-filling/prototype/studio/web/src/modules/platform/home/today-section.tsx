// PL-18 HOME-TODAY (concept screens/pl-18-home-today r2, Lead 60 on 8 Dec): Home's "Bookings today", between "Needs you"
// and "My Tasks" (Q3). My bookings as host (`view=mine`, no key, AG-4-67 rule 2) on today's office date, from the
// Calendar's own feed; the rules are today-bookings.ts's. Always drawn (Q2): an honest "No bookings today." when there are
// none. A held firm (402) draws nothing, as My Tasks. Every row opens its booking (a host always opens their own by its
// link, AG-4-67 rule 2; review I1); "Open the calendar" only for a person with the Bookings menu (the list key). Hooks for the check: data-home-bookings / -item / -count / -empty.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Notice } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { Feed, LIST_KEY } from "@/modules/front-office/booking/calendar/contract";
import { staffApi } from "../session";
import { isHoldError, noRetryOnHold, useHoldSeen } from "../trial-banner";
import { zoneName } from "./contract";
import { bookingLink, calendarLink, ended, noteOf, feedWindow, rowWords, timeWords, TODAY_COPY as C, TODAY_SHOWN, todayOf, todays } from "./today-bookings";

export function TodayBookingsSection({ keys }: { keys: readonly string[] }) {
  // The browser's date picks the window (a day either side); the office's date then picks the rows (M5).
  // Breaker F2: a minute's tick, so the day moves on at the office's midnight and a booking turns "Ended" while Home is open.
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(t); }, []);
  const w = feedWindow(todayOf(now, Intl.DateTimeFormat().resolvedOptions().timeZone));
  const q = useQuery({ queryKey: ["fo", "bookings", "feed", "mine", w.from, w.to], refetchOnWindowFocus: true, retry: noRetryOnHold,
    queryFn: async () => Feed.parse(await staffApi(`/front-office/bookings/feed?view=mine&from=${encodeURIComponent(w.from)}&to=${encodeURIComponent(w.to)}`)) });
  useHoldSeen(q.error);
  if (q.isError && isHoldError(q.error)) return null;
  const lists = keys.includes(LIST_KEY);
  const zone = q.data?.officeTimeZone ?? "", today = zone ? todayOf(now, zone) : "";
  const rows = q.data ? todays(q.data.items, zone, today) : [];
  const open = lists && today ? <Link to={calendarLink(today)} className="text-text-link underline" data-home-bookings-calendar>{C.open}</Link> : null;
  return (
    <section aria-labelledby="home-bookings-h" className="rounded-xl border border-border bg-surface-raised p-4" data-home-bookings>
      <h2 id="home-bookings-h" className="text-base font-semibold">{C.heading}</h2>
      {q.isPending ? <div className="mt-3"><Loading label={C.loading} /></div>
        : q.isError ? <Notice tone="danger" title={C.loadFailed} className="mt-3" action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
          : !rows.length ? <p className="mt-2 text-sm text-text" data-home-bookings-empty>{C.empty} {open}</p>
            : <>
              <p className="mt-0.5 text-sm text-text-muted"><span data-home-bookings-count>{C.count(rows.length)}</span>{open ? <> · {open}</> : null}</p>
              <ul className="mt-2" aria-label={C.heading}>
                {rows.slice(0, TODAY_SHOWN).map((b) => {
                  const past = ended(b, now);
                  return (
                    <li key={b.id} data-home-booking={b.id} className="flex flex-col gap-0.5 border-t border-border py-2 first:border-t-0 sm:flex-row sm:items-baseline sm:gap-3">
                      <span className={past ? "whitespace-nowrap text-sm text-text-muted tabular-nums" : "whitespace-nowrap text-sm font-medium tabular-nums"}>{timeWords(b, zone)}{past ? ` · ${C.ended}` : ""}</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <Link to={bookingLink(b, today)} className="text-text-link underline-offset-2 hover:underline" data-home-booking-open>{rowWords(b)}</Link>
                        {noteOf(b) ? <span className="ml-2 text-sm font-medium text-text" data-home-booking-attendance>{noteOf(b)}</span> : null}
                      </span>
                    </li>);
                })}
              </ul>
              <p className="mt-2 text-xs text-text-muted">{rows.length > TODAY_SHOWN ? `${C.more(TODAY_SHOWN, rows.length)} ` : ""}Times in {zoneName(zone)}.</p>
            </>}
    </section>
  );
}
