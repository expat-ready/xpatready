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

export const NO_ACCESS_TITLE = "You don't have access to this";
export const NO_ACCESS_ASK = "Ask your firm's Owner or Admin.";
/** The permission in words: "Invoice: show", never "agent/invoice:show". */
export const permissionWords = (key: string) => keyWords(key);
/** One sentence for a refusal after an action (a 403 answer): the same ask, with the permission when it is known. */
export const noAccessLine = (key?: string) =>
  key ? `You need the "${permissionWords(key)}" permission. ${NO_ACCESS_ASK}` : `You don't have permission to do this. ${NO_ACCESS_ASK}`;

/** QA-1180, QA-1181: a data call the server refused (403). A page whose own read is refused shows NoAccess, never an error. */
export const isRefusal = (e: unknown) => (e as { status?: unknown } | null)?.status === 403;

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
