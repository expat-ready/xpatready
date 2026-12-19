// IR-4 (second track, Lead 44; concept section in the PR): Home's "Get your firm ready" checklist. GET
// /api/platform/me/firm-ready answers my items (only those I may do; "Set your hours" is everyone's own) and whether each
// is done, read from what is stored, so an item ticks itself once its page saves. The words and the pages live here.
// Drawn above "Needs you" while anything is left; gone once all my items are done (it is a start-up list, not a dashboard).
// Done is said in words and an icon, never colour alone. Hooks for the check: data-firm-ready, -item, -done, -count.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react";
import { z } from "zod";
import { Button, Notice } from "@/components/ui/controls";
import { staffApi } from "../session";
import { isHoldError, noRetryOnHold, useHoldSeen } from "../trial-banner";

export const FIRM_READY_KEYS = ["trial", "branding", "team", "hours", "web-form", "retainer", "import", "billing"] as const;
const FirmReady = z.object({
  /** Read loosely: an item key this page does not know yet is skipped, never a blank list. */
  items: z.array(z.object({ key: z.string(), done: z.boolean() })),
  done: z.number().int().min(0), total: z.number().int().min(0),
});

const ITEM: Record<(typeof FIRM_READY_KEYS)[number], { title: string; why: string; to: string }> = {
  // TRIAL-START (R1.19, QA-1545): only while the firm's free trial has not started, for a person who holds the key.
  trial: { title: "Finish starting your free trial", why: "No card needed. Your mailbox, booking page and web enquiry form open once it has started.", to: "/settings/billing" },
  branding: { title: "Add your logo and colour", why: "Client pages and emails show your firm's look.", to: "/platform/branding" },
  team: { title: "Invite your team", why: "Send each colleague an invitation with their role.", to: "/platform/team" },
  hours: { title: "Set your hours", why: "Clients can book you only inside your weekly hours.", to: "/account/availability" },
  "web-form": { title: "Turn on your web enquiry form", why: "Enquiries from your website arrive as new leads.", to: "/front-office/settings/web-form" },
  retainer: { title: "Upload your retainer template", why: "Each new client signs your own retainer.", to: "/front-office/settings/retainer-templates" },
  // PL-12 (CR-356): done once one import run has finished (people or open cases, through PF-10s's Import page).
  import: { title: "Import your clients", why: "Bring your clients and open matters from a spreadsheet (CSV).", to: "/platform/import" },
  billing: { title: "Set up billing", why: "Pay for your plan and finish what Plan and billing asks for, such as your business address.", to: "/settings/billing" },
};
const known = (k: string): k is keyof typeof ITEM => k in ITEM;

export const FIRM_READY_COPY = { heading: "Get your firm ready", count: (done: number, total: number) => `${done} of ${total} done`, loadFailed: "Could not load your checklist." } as const;

export function FirmReadySection() {
  const q = useQuery({ queryKey: ["pf", "home", "firm-ready"], queryFn: async () => FirmReady.parse(await staffApi("/platform/me/firm-ready")), refetchOnWindowFocus: true, retry: noRetryOnHold });
  useHoldSeen(q.error);
  // "Try again" pressed: once the list is back, focus its heading, not the top of the page (break m3). The flag ends with
  // that reload, success or failure, so a later background reload never moves focus (R2-m2).
  const retried = React.useRef(false), heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (!retried.current || q.isFetching) return; retried.current = false; if (q.isSuccess) heading.current?.focus(); }, [q.isSuccess, q.isFetching]);
  // A held firm: Home's banner says why; a first load: nothing yet, so the page does not jump.
  if (q.isPending || (q.isError && isHoldError(q.error))) return null;
  if (q.isError) return <Notice tone="danger" title={FIRM_READY_COPY.loadFailed} action={<Button variant="link" size="sm" onClick={() => { retried.current = true; void q.refetch(); }}>Try again</Button>} />;
  const items = q.data.items.filter((i) => known(i.key)), done = items.filter((i) => i.done).length;
  if (!items.length || done === items.length) return null;
  return (
    <section aria-labelledby="firm-ready-h" className="rounded-xl border border-border bg-surface-raised p-4" data-firm-ready>
      <h2 id="firm-ready-h" ref={heading} tabIndex={-1} className="text-base font-semibold outline-none">{FIRM_READY_COPY.heading}</h2>
      <p className="mt-0.5 text-sm text-text-muted" data-firm-ready-count>{FIRM_READY_COPY.count(done, items.length)}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((done / items.length) * 100)}%` }} />
      </div>
      <ul className="mt-2" aria-label="Steps to get your firm ready">
        {items.map((i) => {
          const it = ITEM[i.key as keyof typeof ITEM];
          return (
            <li key={i.key} data-firm-ready-item={i.key} data-firm-ready-done={i.done ? "yes" : "no"} className="flex items-start gap-3 border-t border-border py-3 first:border-t-0">
              {i.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-text-ok" aria-hidden="true" /> : <Circle className="mt-0.5 size-5 shrink-0 text-text-muted" aria-hidden="true" />}
              <div className="min-w-0">
                {i.done
                  ? <p className="font-medium text-text"><span className="line-through decoration-text-muted">{it.title}</span> <span className="text-sm font-normal text-text-muted">Done</span></p>
                  : <Link to={it.to} className="font-medium text-text-link underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">{it.title}</Link>}
                <p className="text-sm text-text-muted">{it.why}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
