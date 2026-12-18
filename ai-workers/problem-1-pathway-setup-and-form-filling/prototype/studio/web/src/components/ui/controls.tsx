// Button follows the team's button.tsx variants (ERv2-frontend@5ccd9fa src/components/ui/button.tsx) without its
// tooltip wrapper; Dialog, Input, Select, Textarea and Field follow the team's class conventions on Radix primitives.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { useTabActive } from "@/components/workspace";   // PF-31: a hidden workspace tab keeps its dialogs closed (its state stays)
import { askConfirm, asking } from "@/components/ui/confirm-dialog";   // IR-15: the app's own confirm, not window.confirm

export const buttonVariants = cva(
  ["inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-xs font-medium", "transition-all shrink-0", "disabled:pointer-events-none disabled:opacity-50",
    '[&_svg]:pointer-events-none [&_svg:not([class*="size-"])]:size-4 [&_svg]:shrink-0', "outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]", "cursor-pointer"],
  {
    variants: {
      variant: {
        // A disabled primary is plainly grey, not a half-faded blue that still reads as clickable (DV-d1-4, tech lead 31 Oct);
        // while busy (aria-busy) it keeps its colour and the spinner. The ring is inset so the size does not change. A button
        // greyed with aria-disabled (kept focusable so its reason is read, e.g. Start setup) takes the same look; its grey
        // ring gives way to the focus ring when it is reached by keyboard (#133 re-review, WCAG 2.4.7).
        // QA-1111, QA-1122 (the founder's 44 px, WCAG 2.5.5): below 640 px a filled (primary) button is at least 44 px tall,
        // whatever its size; the client pages' "Save and continue" already was.
        default: "max-sm:min-h-11 bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover disabled:not-aria-busy:opacity-100 disabled:not-aria-busy:bg-surface disabled:not-aria-busy:text-text-muted disabled:not-aria-busy:shadow-none disabled:not-aria-busy:ring-1 disabled:not-aria-busy:ring-inset disabled:not-aria-busy:ring-border aria-disabled:opacity-100 aria-disabled:bg-surface aria-disabled:hover:bg-surface aria-disabled:text-text-muted aria-disabled:shadow-none aria-disabled:not-focus-visible:ring-1 aria-disabled:not-focus-visible:ring-inset aria-disabled:not-focus-visible:ring-border",
        destructive: "bg-danger text-danger-contrast hover:bg-danger-hover focus-visible:ring-danger/20 dark:bg-danger/30",
        outline: "border border-border-strong bg-gradient-to-b from-surface-raised to-surface-sunken shadow-sm hover:bg-text/5 hover:text-text dark:bg-none dark:bg-surface-raised dark:hover:bg-surface",
        secondary: "border border-border bg-surface-raised text-text shadow-sm hover:bg-text/5",
        ghost: "hover:bg-text/5 hover:text-text",
        link: "text-text-link underline-offset-4 hover:underline",
      },
      size: { default: "h-9 px-4 py-2 has-[>svg]:px-3", sm: "h-8 rounded-lg gap-1.5 px-3 has-[>svg]:px-2.5", lg: "h-10 rounded-lg px-6 has-[>svg]:px-4", icon: "size-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export interface ButtonProps extends React.ComponentProps<"button">, VariantProps<typeof buttonVariants> { asChild?: boolean; busy?: boolean }
// BASICS-SWEEP-FORMS (keyboard focus lost): a busy button is disabled, so the browser drops its focus to the page body
// and a keyboard user starts again from the top after every save (client and case notes: Add note). The button notes
// that it held the focus when it went busy and takes it back when it is ready again, if nothing else took it meanwhile
// (a dialog that closed, a field the form focused) and it is still on the page and enabled.
function useFocusKeptWhileBusy(busy: boolean | undefined, disabled: boolean | undefined, ref: React.ForwardedRef<HTMLButtonElement>) {
  const el = React.useRef<HTMLButtonElement | null>(null), had = React.useRef(false);
  React.useImperativeHandle(ref, () => el.current as HTMLButtonElement, []);
  React.useLayoutEffect(() => {
    const node = el.current;
    if (busy) { if (node && document.activeElement === node) had.current = true; return; }
    if (!had.current) return;
    had.current = false;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (node && node.isConnected && !disabled && lost) node.focus({ preventScroll: true });
  }, [busy, disabled]);
  return el;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, busy, children, disabled, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  const keepRef = useFocusKeptWhileBusy(asChild ? false : busy, disabled, asChild ? null : ref);   // a Slot keeps the ref itself
  if (asChild) return <Slot ref={ref} data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props}>{children}</Slot>;
  return <Comp ref={keepRef} data-slot="button" className={cn(buttonVariants({ variant, size, className }))} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>{busy ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : null}{children}</Comp>;
});
Button.displayName = "Button";

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("h-9 w-full rounded-lg border border-border-strong bg-surface-raised px-3 text-sm text-text placeholder:text-text-muted outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:border-danger disabled:opacity-60", className)} {...props} />
));
Input.displayName = "Input";
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn("min-h-20 w-full rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text placeholder:text-text-muted outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:border-danger", className)} {...props} />
));
Textarea.displayName = "Textarea";
export const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn("h-9 w-full rounded-lg border border-border-strong bg-surface-raised px-2 text-sm text-text outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]", className)} {...props} />
));
Select.displayName = "Select";

/** `calm`: the error is said politely (role status), for a filter whose list stays on screen (R1.30, QA-572), not as an alert. */
export function Field({ label, hint, error, children, className, calm, id: given }: { label: React.ReactNode; hint?: React.ReactNode; error?: string | null; children: React.ReactNode; className?: string; calm?: boolean;
  /** UI-8 (an error summary's links, GOV.UK pattern): the control's id, so a link elsewhere on the page can focus it. */
  id?: string }) {
  const auto = React.useId(), id = given ?? auto;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-text">{label}</label>
      {React.isValidElement(children) ? React.cloneElement(children as React.ReactElement<any>, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-note` : undefined }) : children}
      {calm && !hint ? <p id={`${id}-note`} role="status" className={error ? "text-xs text-text-danger" : "sr-only"}>{error ?? ""}</p>   /* kept mounted, so the words are announced when they arrive */
        : error ? <p id={`${id}-note`} role="alert" className="text-xs text-text-danger">{error}</p> : hint ? <p id={`${id}-note`} className="text-xs text-text-muted">{hint}</p> : null}
    </div>
  );
}

/** A dialog or panel opens on its first field, not on Close (QA-41: Enter on Close threw the form away). With no field
 *  it opens on itself, so a screen reader reads its title and Tab reaches its buttons. */
function openOnFirstField(e: Event) {
  const box = e.currentTarget as HTMLElement | null;
  e.preventDefault();
  const field = box?.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
  (field ?? box)?.focus();
}

/** QA-123 (WCAG 2.4.3): the element that had focus when a dialog or panel opened (the button that opened it), read
 *  during the render that opens it, before Radix moves focus inside. On close, focus goes back there when the caller
 *  names no `returnFocus` and it is still on the page; without it, a panel opened without a Radix trigger dropped focus
 *  to the page body (QA-110, QA-123, QA-437). */
function useOpener(open: boolean) {
  // React's "adjust state while rendering" pattern (no ref read in render, react-hooks/refs): the opening render notes
  // the element that has focus, before Radix moves it inside.
  const focusedNow = () => { if (typeof document === "undefined") return null; const el = document.activeElement as HTMLElement | null; return el && el !== document.body ? el : null; };
  const [was, setWas] = React.useState(open);
  const [opener, setOpener] = React.useState<HTMLElement | null>(() => (open ? focusedNow() : null));
  if (open !== was) { setWas(open); if (open) setOpener(focusedNow()); }
  // Only when focus is lost (on the page body or a node gone with the dialog): a page that moved focus itself on close
  // (the Stages strip's heading after a start, C6.17 review M3) keeps it.
  return () => {
    const now = document.activeElement;
    const lost = !now || now === document.body || !now.isConnected;
    return lost && opener?.isConnected ? opener : null;
  };
}

/** QA-118 (STANDARDS keyboard): Enter in a one-line field marked `data-enter-saves`, in a panel that names `onEnter`,
 *  does what its primary button does (no panel is a <form>). Only marked fields (break B2: Enter in a field with
 *  suggestions picks one, never saves a half-built rule); never in a panel opened over this one (review I-1, break B1:
 *  React passes a key up through portals), nor while typing an accent. */
function enterKey(onEnter: (() => void) | undefined) {
  return onEnter ? (e: React.KeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    // Review I-1: React passes a key up through portals, so Enter in a panel opened over this one (its Sources) is not ours.
    if (!e.currentTarget.contains(t)) return;
    if (e.key !== "Enter" || e.defaultPrevented || e.nativeEvent.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!(t instanceof HTMLInputElement) || !t.hasAttribute("data-enter-saves")) return;
    e.preventDefault();
    onEnter();
  } : undefined;
}

/** guard: once a field in the dialog was changed, closing it by Escape, the X or the overlay asks before discarding.
 *  initialFocus: the field to start in, asked when the content mounts (else the first field). */
export function Dialog({ open, onOpenChange, title, description, children, footer, wide, guard, initialFocus, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode; wide?: boolean; guard?: boolean; initialFocus?: () => HTMLInputElement | null | undefined;
  /** A dialog opened without a Radix trigger: where the focus goes when it closes (as Panel's, WCAG 2.4.3; PF-21rs A1 break B1). */
  returnFocus?: () => HTMLElement | null | undefined }) {
  const touched = React.useRef(false), shown = useTabActive(), opener = useOpener(open);
  // A new opening starts untouched, however the last one closed (a Cancel button skips `change`: PF-21rs A1 review m3).
  React.useEffect(() => { if (open) touched.current = false; }, [open]);
  const close = () => { touched.current = false; onOpenChange(false); };
  const change = (o: boolean) => {
    if (o) { onOpenChange(o); return; }
    if (asking()) return;   // as Panel: the question's own Escape is not a close
    if (!(guard && touched.current)) { close(); return; }
    void askConfirm("Discard your unsaved changes?").then((yes) => { if (yes) close(); });
  };
  return (
    <DialogPrimitive.Root open={open && shown} onOpenChange={change}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content onOpenAutoFocus={(e) => { const el = initialFocus?.(); if (el && !el.disabled) { e.preventDefault(); el.focus(); } else openOnFirstField(e); }} onCloseAutoFocus={(e) => { const el = returnFocus?.() ?? opener(); if (el) { e.preventDefault(); el.focus(); } }} className={cn("fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-surface-raised shadow-xl outline-none", wide ? "max-w-4xl" : "max-w-lg")}>
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <div>
              <DialogPrimitive.Title className="text-base font-semibold [overflow-wrap:anywhere]">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-1 text-xs text-text-muted">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close className="rounded-lg p-1 text-text-muted hover:bg-text/5" aria-label="Close"><X className="size-4" /></DialogPrimitive.Close>
          </div>
          {children != null && children !== false ? <div className="overflow-y-auto px-6 py-4" onChangeCapture={() => { touched.current = true; }} onInputCapture={() => { touched.current = true; }}>{children}</div> : null}
          {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** IR-15: a close asked by Escape, the overlay or the X goes through `confirmClose`; a plain true closes at once (as
 *  before), false keeps it open, and a question (the app's confirm dialog) closes it only on yes. */
function askedClose(o: boolean, confirmClose: (() => boolean | Promise<boolean>) | undefined, onOpenChange: (o: boolean) => void) {
  if (o || !confirmClose) { onOpenChange(o); return; }
  if (asking()) return;   // a key or click that belongs to an open (or just answered) question never closes the panel below
  const ok = confirmClose();
  if (ok === true) onOpenChange(false);
  else if (ok !== false) void ok.then((yes) => { if (yes) onOpenChange(false); });
}

/** The team's right-anchored panel (Dialog variant="panel" / Sheet, P-48): any pane that collects a value. Pinned
 *  header (title, optional badge), scrolling body, pinned footer (Close left, primary right). */
export function Panel({ open, onOpenChange, title, description, badge, children, footer, bodyLabel, returnFocus, confirmClose, wide, onEnter }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: React.ReactNode; badge?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode;
  /** G1 PR 2b (review MJ-2, WCAG 2.4.3): a panel opened without a Radix trigger names where focus goes when it closes
   *  (the button that opened it, or the next one when that row left the list); otherwise focus would fall to the page. */
  returnFocus?: () => HTMLElement | null | undefined;
  /** G1 PR 2b (break M4): asked before the panel closes by Escape, the overlay or the X; false keeps it open (the
   *  caller asks the person, e.g. "Discard the source you typed?"). */
  confirmClose?: () => boolean | Promise<boolean>;
  /** C2.12 slice 3 (WCAG 2.1.1, axe scrollable-region-focusable): a panel whose body may hold no focusable item names its
   *  scrolling body, which then takes focus so a keyboard can scroll it. */
  bodyLabel?: string;
  /** CS-D5 (Lead 4 on #3005): a document preview may take up to 60% of the window (at most 960 px) from 1024 px, full
   *  width below: a recorded exception to the 480-560 px side panel, so small print on a scan can be read. */
  wide?: boolean;
  /** QA-118: what Enter in a one-line field does (the primary button's action); without it Enter does nothing. */
  onEnter?: () => void }) {
  const opener = useOpener(open);
  // S6 1b (Lead early look): while a side panel is open, toasts move clear of it (styles/index.css), so they never cover
  // its footer's Accept or Reject.
  const shown = useTabActive();
  React.useEffect(() => { if (!open || !shown) return; document.body.dataset.panelOpen = "true"; return () => { delete document.body.dataset.panelOpen; }; }, [open, shown]);
  return (
    <DialogPrimitive.Root open={open && shown} onOpenChange={(o) => askedClose(o, confirmClose, onOpenChange)}>
      <DialogPrimitive.Portal>
        {/* PF-31: a side panel starts below the workspace strip (--ws-top), so the open items stay one click away. */}
        <DialogPrimitive.Overlay className="fixed inset-x-0 bottom-0 top-[var(--ws-top,0px)] z-50 bg-black/25" />
        <DialogPrimitive.Content onOpenAutoFocus={openOnFirstField} onKeyDown={enterKey(onEnter)} onInteractOutside={(e) => { if ((e.target as Element | null)?.closest?.("[data-workspace-strip]")) e.preventDefault(); }} onCloseAutoFocus={(e) => { const el = returnFocus?.() ?? opener(); if (el) { e.preventDefault(); el.focus(); } }} className={`fixed bottom-0 right-0 top-[var(--ws-top,0px)] z-50 flex w-full ${wide ? "lg:max-w-[min(60vw,960px)]" : "max-w-[560px]"} flex-col border-l border-border bg-surface-raised shadow-xl outline-none`}>
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><DialogPrimitive.Title className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{title}</DialogPrimitive.Title>{badge}</div>
              {description ? <DialogPrimitive.Description className="mt-1 text-xs text-text-muted">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close className="rounded-lg p-1 text-text-muted hover:bg-text/5" aria-label="Close"><X className="size-4" /></DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-4" {...(bodyLabel ? { tabIndex: 0, role: "region", "aria-label": bodyLabel } : {})}>{children}</div>
          {footer ? <div className="flex items-center justify-between gap-2 border-t border-border px-6 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const TONE: Record<string, string> = {
  neutral: "border-border bg-surface text-text-muted", info: "border-transparent bg-primary/10 text-text-link", ok: "border-transparent bg-ok/12 text-text-ok",
  warn: "border-transparent bg-warn/15 text-text-warn", danger: "border-transparent bg-danger/12 text-text-danger", ai: "border-transparent bg-ai/12 text-text-ai", strong: "border-transparent bg-primary text-primary-foreground",
};
export function Pill({ tone = "neutral", children, className, title }: { tone?: keyof typeof TONE | string; children: React.ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cn("inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-0.5 text-xs font-medium leading-4", TONE[tone] ?? TONE.neutral, className)}>{children}</span>;
}

export function Notice({ tone = "info", title, children, action, className }: { tone?: "info" | "ok" | "warn" | "danger" | "ai"; title?: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const bar: Record<string, string> = { info: "border-l-primary", ok: "border-l-ok", warn: "border-l-warn", danger: "border-l-danger", ai: "border-l-ai" };
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-start justify-between gap-3 rounded-lg border border-border border-l-4 bg-surface-raised px-4 py-3", bar[tone], className)}>
      <div className="min-w-0 text-sm">{title ? <p className="font-semibold">{title}</p> : null}{children ? <div className="mt-0.5 text-text-muted">{children}</div> : null}</div>
      {action}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "ok" | "warn" | "danger" | "info" }) {
  const c = tone === "ok" ? "text-text-ok" : tone === "warn" ? "text-text-warn" : tone === "danger" ? "text-text-danger" : tone === "info" ? "text-text-link" : "text-text";
  return (
    <div className="rounded-xl border border-border bg-surface-raised px-4 py-3 shadow-sm">
      <p className="text-xs font-medium text-text-muted">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold leading-tight", c)}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-text-muted">{sub}</p> : null}
    </div>
  );
}

export function Table({ head, children, className, dense, label, headClass }: { head: React.ReactNode[]; children: React.ReactNode; className?: string; dense?: boolean; /** The table's name when a heading is not plain text. */ label?: string; /** Extra classes per heading cell (a column hidden at some widths). */ headClass?: (string | undefined)[] }) {
  return (
    // Focusable, so a keyboard can scroll it sideways on a narrow screen (WCAG 2.1.1; review 24 Oct should 1).
    <div tabIndex={0} role="region" aria-label={label ?? `Table: ${head.filter((h) => typeof h === "string").join(", ")}`} className={cn("relative overflow-x-auto rounded-xl border border-border bg-surface-raised outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-surface text-xs text-text-muted"><tr>{head.map((h, i) => <th key={i} className={cn("border-b border-border px-3 font-medium", dense ? "py-1.5" : "py-2", headClass?.[i])}>{h}</th>)}</tr></thead>
        <tbody className="[&_td]:border-b [&_td]:border-border [&_tr:last-child_td]:border-b-0 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top">{children}</tbody>
      </table>
    </div>
  );
}
