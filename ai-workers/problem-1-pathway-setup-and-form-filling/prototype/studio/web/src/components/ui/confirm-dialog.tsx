// IR-15: the app's own confirm, in place of the browser's window.confirm (which cannot be styled, names no action on its
// buttons and leaves the page's own look). One host, mounted once in main.tsx, shows one question at a time; any code
// asks with `askConfirm(...)` and awaits a yes or no. Built on the Radix dialog already in use (no new package).
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";
import { Button } from "@/components/ui/controls";

export type ConfirmAsk = {
  /** The question, as one plain sentence ("Discard your unsaved changes?"). It is the dialog's title. */
  message: string;
  /** An optional second line under the question. */
  detail?: string;
  /** The button that goes ahead. Default "Discard": most questions ask before throwing typed work away. */
  yes?: string;
  /** The button that keeps things as they are. Default "Keep editing". */
  no?: string;
  /** The yes button in the danger colour (default true: it throws something away). */
  danger?: boolean;
};

type Waiting = ConfirmAsk & { answer: (yes: boolean) => void; from: Element | null };

let queue: Waiting[] = [];
let justAnswered = false;   // true until the event that answered a question has finished (see `asking`)
const listeners = new Set<() => void>();
const changed = () => { for (const l of listeners) l(); };
let held = false;   // PF-113: true while the maintenance page shows (see `holdConfirms`)

/** PF-113 (#5775, Lead 57): while the maintenance page shows, no question is asked. An open one is answered no and a new one
 *  is answered no at once, so the work underneath is kept and no dialog takes the focus from the page or hides it from a
 *  screen reader. The panel below may ask when the page takes the focus (a focus outside reads as a close). */
export function holdConfirms(on: boolean): void {
  held = on;
  if (!on || queue.length === 0) return;
  const open = queue; queue = []; changed();
  for (const q of open) q.answer(false);
}

/** Ask the person a yes-or-no question in the app's own dialog. Resolves true for the yes button, false for the no
 *  button, Escape or a click outside. Questions asked while one is open wait their turn. With no host mounted (a test
 *  render without main.tsx) it answers false, which keeps the person's work. */
export function askConfirm(ask: string | ConfirmAsk): Promise<boolean> {
  const a = typeof ask === "string" ? { message: ask } : ask;
  if (listeners.size === 0 || held) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => { queue = [...queue, { ...a, answer: resolve, from: document.activeElement }]; changed(); });
}

/** True while a question is open, or in the same event that just answered one: the Escape that says no must not also
 *  close the panel underneath, which would ask again (a layer below can see the same key press). */
export const asking = (): boolean => queue.length > 0 || justAnswered;

/** For a guard that may be answered at once: `true` passes without asking, otherwise the question is asked. */
export const sureOr = (ok: boolean, ask: string | ConfirmAsk): boolean | Promise<boolean> => ok || askConfirm(ask);

/** Runs `then` when `ok` is true or the person answers yes; for click handlers that cannot await. */
export function whenSure(ok: boolean, ask: string | ConfirmAsk, then: () => void): void {
  if (ok) { then(); return; }
  void askConfirm(ask).then((yes) => { if (yes) then(); });
}

/** Runs `then` once a guard's answer (`sureOr`'s, or a plain boolean) is yes. */
export function onceSure(answer: boolean | Promise<boolean>, then: () => void): void {
  if (answer === true) then();
  else if (answer !== false) void answer.then((yes) => { if (yes) then(); });
}

/** The single host: mounted once at the root. */
export function ConfirmHost() {
  const [, render] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { listeners.add(render); return () => { listeners.delete(render); }; }, []);
  const current = queue[0];
  const noRef = React.useRef<HTMLButtonElement>(null);
  // The question has no trigger button, so focus goes back by hand to where it was when it was asked (WCAG 2.4.3).
  const back = React.useRef<Element | null>(null);
  const settle = (yes: boolean) => {
    if (!current || queue[0] !== current) return;   // answered once only (Escape may reach both handlers below)
    back.current = current.from;
    queue = queue.slice(1);
    justAnswered = true; setTimeout(() => { justAnswered = false; }, 0);
    current.answer(yes);
    changed();
  };
  return (
    <DialogPrimitive.Root open={!!current} onOpenChange={(o) => { if (!o) settle(false); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        {current ? (
          <DialogPrimitive.Content role="alertdialog" data-confirm-dialog
            // The safe answer has the focus first, so Enter never throws work away by accident (WAI-ARIA alertdialog).
            onOpenAutoFocus={(e) => { e.preventDefault(); noRef.current?.focus(); }}
            onEscapeKeyDown={(e) => e.stopImmediatePropagation()}   // this Escape is the answer, not a close for the layer below
            // The panel below is a separate Radix tree, so Radix may count it, not this question, as the top layer: the
            // question answers its own Escape (no), and `asking()` keeps the panel from treating it as a close.
            onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); settle(false); } }}
            onCloseAutoFocus={(e) => { e.preventDefault(); const el = back.current; back.current = null; if (el instanceof HTMLElement && el.isConnected) el.focus(); }}
            // With no second line there is nothing to describe it (Radix's own way to say so: aria-describedby undefined).
            {...(current.detail ? {} : { "aria-describedby": undefined })}
            className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-surface-raised shadow-xl outline-none">
            <div className="px-6 pt-5">
              <DialogPrimitive.Title className="text-base font-semibold [overflow-wrap:anywhere]">{current.message}</DialogPrimitive.Title>
              {current.detail ? <DialogPrimitive.Description className="mt-1 text-sm text-text-muted [overflow-wrap:anywhere]">{current.detail}</DialogPrimitive.Description> : null}
            </div>
            <div className="flex flex-wrap justify-end gap-2 px-6 py-4">
              <Button ref={noRef} type="button" variant="ghost" data-confirm-no onClick={() => settle(false)}>{current.no ?? "Keep editing"}</Button>
              <Button type="button" variant={current.danger === false ? "default" : "destructive"} data-confirm-yes onClick={() => settle(true)}>{current.yes ?? "Discard"}</Button>
            </div>
          </DialogPrimitive.Content>
        ) : null}
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
