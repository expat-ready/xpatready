// ADOPT-19 (CR-884): one banner for a module the firm's plan or switch turns off (the API answers 404 while it is off),
// in place of each page's own "not available for your firm" words. Pages keep their own data-* marks (passed through).
import * as React from "react";
import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { useRootTarget } from "@/modules/front-door/target";
import { homePageHref } from "@/modules/front-door/root";

export const FEATURE_OFF_TITLE = "This page is not available for your firm.";

export type FeatureOffProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** The module's name as its menu shows it. Leave it out where the name itself must not show (trust while it is
   *  off: AG-6-59 shows no trust word), and the banner says only "This page is not available for your firm." */
  feature?: string;
  /** Inside a dialog or panel: no home link. */
  inline?: boolean;
};

export function FeatureOff({ feature, inline, className, ...rest }: FeatureOffProps) {
  const mine = useRootTarget();
  return (
    <section data-feature-off className={cn("rounded-lg border border-border border-l-4 border-l-primary bg-surface-raised px-4 py-3 text-sm", className)} {...rest}>
      <p className="font-semibold" data-feature-off-title>{feature ? `${feature} is turned off for your firm.` : FEATURE_OFF_TITLE}</p>
      {/* Named only: unnamed, the page says only the one sentence (AG-6-59: no reason, no trust word, no ask an Owner cannot act on). */}
      {feature ? <p className="mt-0.5 text-text-muted">Your firm's plan or settings do not include it. Ask your firm's Owner or Admin if you need it.</p> : null}
      {/* QA-1162: a way on, as NoAccess has (the words stay one sentence: AG-6-59). */}
      {inline ? null : <Link to={mine ?? homePageHref()} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")} data-feature-off-home>Go to your home</Link>}
    </section>
  );
}
