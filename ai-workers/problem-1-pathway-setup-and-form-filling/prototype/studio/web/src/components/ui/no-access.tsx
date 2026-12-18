// ADOPT-19 (CR-884): one "no access" state for every staff page, in place of each page's own refusal words.
// It names what is missing in plain words (the permission's label as the Roles page shows it, never the raw key),
// who can give it (the firm's Owner or Admin) and one way home. Pages keep their own data-* marks (passed through).
import * as React from "react";
import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { keyWords } from "@/modules/platform/staff/contract";
import { useRootTarget } from "@/modules/front-door/target";
import { homePageHref } from "@/modules/front-door/root";

import { NO_ACCESS_ASK, NO_ACCESS_TITLE } from "@/components/no-access-words";   // CL-B: one copy of the words
export { NO_ACCESS_ASK, NO_ACCESS_TITLE };
/** The permission in words: "Invoice: show", never "agent/invoice:show". */
export const permissionWords = (key: string) => keyWords(key);
/** One sentence for a refusal after an action (a 403 answer): the same ask, with the permission when it is known. */
export const noAccessLine = (key?: string) =>
  key ? `You need the "${permissionWords(key)}" permission. ${NO_ACCESS_ASK}` : `You don't have permission to do this. ${NO_ACCESS_ASK}`;

/** QA-1180, QA-1181: a data call the server refused for a missing permission (403 MISSING_PERMISSION). A page whose own read
 *  is refused so shows NoAccess, never an error; any other 403 (not licensed, a proxy's page) stays the page's error (break m1). */
export const isRefusal = (e: unknown) => { const x = e as { status?: unknown; problem?: { code?: unknown } } | null; return x?.status === 403 && x.problem?.code === "MISSING_PERMISSION"; };

export type NoAccessProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** The permission key the page needs (shown in words). */
  need?: string;
  /** Inside a dialog or panel: no home link. */
  inline?: boolean;
  children?: React.ReactNode;
};

export function NoAccess({ need, inline, children, className, ...rest }: NoAccessProps) {
  const mine = useRootTarget();
  return (
    <section data-no-access className={cn("rounded-lg border border-border border-l-4 border-l-warn bg-surface-raised px-4 py-3 text-sm", className)} {...rest}>
      <p className="font-semibold" data-no-access-title>{NO_ACCESS_TITLE}</p>
      <p className="mt-0.5 text-text-muted" data-no-access-need>{need ? <>It needs the <span className="font-medium text-text">"{permissionWords(need)}"</span> permission. </> : null}{NO_ACCESS_ASK}</p>
      {children ? <div className="mt-0.5 text-text-muted">{children}</div> : null}
      {inline ? null : <Link to={mine ?? homePageHref()} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")} data-no-access-home>Go to your home</Link>}
    </section>
  );
}
