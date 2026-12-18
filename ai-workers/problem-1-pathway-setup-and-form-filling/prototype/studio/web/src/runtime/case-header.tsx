// UI-6 (UI-SHELL-POLISH concept §2.3 "Case page", §8 UI-6; P-1078 look-OK, P-1079 gap round G1, G12, G20): the case
// page header's actions. The one filled button on the case page is the case's next step: the same action, words and
// address the next-step rule gives (case-overview-rules.ts nextStepOf, BR-3), so it sits above the fold on every part of
// the page; the Next step card keeps the rule's words only. Every other header action is under "More actions"
// (secondary). On a phone (below 768 px) each action takes its own full-width row, primary first, so nothing runs past
// the screen at 320 px (G1, WCAG 1.4.10); from 768 px they sit on the right, primary last (DOM order stays primary first,
// so the keyboard meets the next step first at every width).
import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { MenuRoot } from "@/components/ui/menu-root";
import type { NextStep } from "./case-overview-rules";

export type MoreAction = { key: string; label: string; onSelect: () => void; busy?: boolean };
const ITEM = "flex min-h-9 cursor-pointer items-center rounded-lg px-2 text-sm outline-none data-[highlighted]:bg-text/5 data-[disabled]:cursor-default data-[disabled]:text-text-muted";

export function CaseHeaderActions({ step, more }: { step: NextStep; more: MoreAction[] }) {
  const primary = step.key === "loading" ? <Skeleton className="h-11 w-full md:h-9 md:w-32" data-case-primary="loading" />
    : step.button ? <Button asChild className="w-full md:w-auto max-md:min-h-11"><a href={step.button.href} data-case-primary={step.key} data-overview-next-go>{step.button.label}</a></Button>
    : null;
  if (!primary && !more.length) return null;
  return (
    <div className="flex w-full shrink-0 flex-col gap-2 md:w-auto md:flex-row-reverse md:items-center" data-case-actions>
      {primary}
      {more.length ? (
        <MenuRoot modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button variant="secondary" className="w-full md:w-auto max-md:min-h-11" data-case-more>More actions<ChevronDown aria-hidden /></Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-56 rounded-lg border border-border bg-surface-raised p-1 shadow-lg" data-case-more-menu>
              {more.map((a) => (
                <DropdownMenu.Item key={a.key} className={ITEM} disabled={a.busy} onSelect={a.onSelect} data-case-more-item={a.key} {...(a.key === "new-case-from" ? { "data-new-case-from-this-case": "" } : {})}>{a.label}</DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </MenuRoot>
      ) : null}
    </div>
  );
}

/** PL-22-K5 kept under UI-6: from 1024 px the Overview and the people cards fill the rest of the first screen, so the
 *  panels below start under the fold. The header above them changes height (a long title, the links line, Details open),
 *  so the area's own top is measured, not guessed: min-height = the screen's height less that top (the frame's bar and
 *  sample band included, since the top is read from the page's start). Below 1024 px nothing is set. */
export function useFillFirstScreen(ref: React.RefObject<HTMLElement | null>, ready: boolean) {
  React.useLayoutEffect(() => {
    const el = ref.current; if (!el || !ready) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const set = () => { el.style.minHeight = wide.matches ? `calc(100svh - ${Math.round(el.getBoundingClientRect().top + window.scrollY)}px)` : ""; };
    set(); const ro = new ResizeObserver(set); const above = el.parentElement?.querySelector("[data-case-header]"); if (above) ro.observe(above);
    wide.addEventListener("change", set);
    return () => { ro.disconnect(); wide.removeEventListener("change", set); el.style.minHeight = ""; };
  }, [ref, ready]);
}
