// Status, marker and tooltip pieces of the Programs screen. Status is shown by shape and words, never colour alone
// (EXPERIENCE §1); every status, marker and number that needs context has a tooltip that also opens on keyboard focus.
import * as React from "react";
import { CircleCheck, CircleDashed, CircleAlert, Sparkles } from "lucide-react";
import type { Status } from "../../../contracts/programs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function TipProvider({ children }: { children: React.ReactNode }) {
  return <TooltipProvider delayDuration={250}>{children}</TooltipProvider>;
}

/** A tooltip on a focusable trigger. Content describes the trigger (aria-describedby); it never names it. `focusable`
 *  makes a plain element reachable by keyboard (a number sets its tabIndex, for rows of a treegrid). */
export function Tip({ tip, children, focusable, label, keepOnPress }: { tip: React.ReactNode; children: React.ReactElement; focusable?: boolean | number; /** PL-22-K4 review I1: a click, Enter or Space on the trigger does not close the tip (a greyed control whose reason is the tip); blur, the pointer leaving and Escape still do. */ keepOnPress?: boolean; /** The words a screen reader gets for a tip that holds a control (PL-22-K4: the reason with its "See where used" link). */ label?: string }) {
  // Radix closes an open tooltip on any page scroll. Focusing a trigger below the fold scrolls the page just after the
  // tooltip opens, so a keyboard user never saw it (CS-NT1 part 4 put the case page's tips below the fold; c95 BIC-14,
  // A24-3 m3). A close that comes within 600 ms of the focus, while the trigger still has focus, is that scroll and is
  // ignored; blur and the pointer leaving close it as before, and Escape always closes it at once (WCAG 1.4.13, 2.1.2).
  const [open, setOpen] = React.useState(false);
  const focused = React.useRef<{ at: number; el: EventTarget | null }>({ at: 0, el: null });
  type TriggerProps = { onFocus?: (e: React.FocusEvent) => void; onKeyDown?: (e: React.KeyboardEvent) => void; tabIndex?: number };
  const el = children as React.ReactElement<TriggerProps>;
  const onFocus = (e: React.FocusEvent) => { focused.current = { at: Date.now(), el: e.currentTarget }; el.props.onFocus?.(e); };
  const onKeyDown = (e: React.KeyboardEvent) => { if (e.key === "Escape") { focused.current = { at: 0, el: null }; setOpen(false); } el.props.onKeyDown?.(e); };
  const child = React.cloneElement(el, { onFocus, onKeyDown, ...(focusable !== undefined && focusable !== false ? { tabIndex: focusable === true ? 0 : focusable } : {}) });
  const trigger = React.useRef<HTMLButtonElement | null>(null); // the trigger may be any element; only matches() and identity are used
  const change = (o: boolean) => {
    if (!o && Date.now() - focused.current.at < 600 && focused.current.el === document.activeElement) return;
    // Radix closes on the trigger's pointerdown and click; with keepOnPress that close is ignored while the trigger is
    // still hovered or focused (on blur or pointer leave it is neither, so those close as before).
    if (!o && keepOnPress && trigger.current && (trigger.current.matches(":hover") || trigger.current === document.activeElement)) return;
    setOpen(o);
  };
  return <Tooltip open={open} onOpenChange={change}><TooltipTrigger asChild ref={keepOnPress ? trigger : undefined}>{child}</TooltipTrigger><TooltipContent aria-label={label}>{tip}</TooltipContent></Tooltip>;
}

export const STATUS_TIP: Record<Status, string> = {
  READY: "Live: firms can open cases on this combination. It is in the latest release and passes the startable check (every form has a current edition, every person role has questions, every rule resolves).",
  NOT_READY: "Released, but firms cannot use it yet. Open it to see each missing item.",
  IN_SETUP: "Not released yet. Firms cannot use it until it is set up and released.",
};
const STATUS_STYLE: Record<Status, string> = {
  READY: "bg-ok/12 text-text-ok",
  NOT_READY: "bg-danger/12 text-text-danger",
  IN_SETUP: "bg-text/8 text-text",
};
const STATUS_ICON: Record<Status, typeof CircleCheck> = { READY: CircleCheck, NOT_READY: CircleAlert, IN_SETUP: CircleDashed };

export function StatusChip({ status, text, extraTip, tabIndex = 0 }: { status: Status; text: string; extraTip?: string; tabIndex?: number }) {
  const Icon = STATUS_ICON[status];
  return (
    <Tip focusable={tabIndex} tip={<>{STATUS_TIP[status]}{extraTip ? <><br />{extraTip}</> : null}</>}>
      <span className={cn("inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", STATUS_STYLE[status])} data-status={status}>
        <Icon className="size-3.5" aria-hidden />{text}
      </span>
    </Tip>
  );
}

export const AI_TIP = "AI read the forms and suggested a shared field for each form field. Nothing changes until you accept.";
export function AiMarker({ n, tabIndex = 0 }: { n: number; tabIndex?: number }) {
  if (!n) return null;
  return (
    <Tip focusable={tabIndex} tip={AI_TIP}>
      <span className="inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full bg-[#7c3aed]/12 px-2 py-0.5 text-xs font-semibold text-[#6d28d9] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-[#c4b5fd]">
        <Sparkles className="size-3.5" aria-hidden />AI proposals ({n})
      </span>
    </Tip>
  );
}

export const fmtMonth = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", year: "numeric", timeZone: "UTC" });
/** When something happened (QA-17): "today at" and the time today, the day and time on another day, the year when it is not this one. */
export function fmtWhen(iso: string | Date, now = new Date()) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `today at ${time}`;
  return `${d.toLocaleDateString("en-CA", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })}, ${time}`;
}
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const CHECKED_TIP = "When someone last compared this setup with IRCC's published forms and guides: the oldest date among its official files. Next review 12 months later; orange when overdue.";
