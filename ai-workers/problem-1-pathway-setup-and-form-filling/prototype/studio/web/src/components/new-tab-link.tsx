// PL-20 (P-993 (1)): the one link that opens a new tab. In-app links open in the same tab (React Router `Link`); a new tab
// only where industry practice puts one: an outside site, a file opened beside the app, or (PL-20 review I1, a question
// for the tech lead) an in-app page read beside an unfinished task a same-tab move would lose. Each caller names its reason
// (`reason`, also on the element as data-new-tab, so a journey lists the kept links). WCAG G201: rel="noopener noreferrer"
// and a visible hint, the brand's link colour with a 14 px outside-link icon (lucide, as documents-drawer.tsx uses), plus
// words for a screen reader unless the link's own words already say "new tab" (`said`). The guard
// tests/check_pl20_new_tab_guard.ts refuses any other `_blank` or `window.open(` without a `// new-tab:` reason.
import * as React from "react";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

const NEW_TAB = "_blank"; // new-tab: the shared new-tab link; each caller passes its reason

export type NewTabLinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "target" | "rel"> & {
  href: string;
  /** Why this link leaves the app's tab: "outside site: …", "file beside the app: …" or "in-app page beside an unfinished task: …". */
  reason: string;
  /** The link's own words (on screen or for a screen reader) already say it opens a new tab, so none are added. */
  said?: boolean;
};

export function NewTabLink({ href, reason, said, className, children, ...rest }: NewTabLinkProps) {
  return (
    <a {...rest} href={href} target={NEW_TAB} rel="noopener noreferrer" data-new-tab={reason} className={cn("text-text-link underline", className)}>
      {children}
      <ExternalLink aria-hidden data-new-tab-hint className="ml-0.5 inline-block size-3.5 shrink-0 align-[-0.125em]" />
      {said ? null : <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}
