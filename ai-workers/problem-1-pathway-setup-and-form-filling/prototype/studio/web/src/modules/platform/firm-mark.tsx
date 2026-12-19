// UI-4b (UI-SHELL-POLISH concept §2.2, §8 row UI-4): the firm's mark in the staff header and at the top of the phone menu
// drawer: its logo at 32 px, or, when it has none or the image does not load, a 32 px tile with its initials in the firm's
// brand colour (header-monogram.ts). Decorative: the firm's name is written beside it.
import * as React from "react";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { initialsOf, monogramColours } from "./header-monogram";

export function FirmMark({ name, logo, colour, className }: { name: string; logo: string | null; colour: string | null | undefined; className?: string }) {
  const [failed, setFailed] = React.useState<string | null>(null);   // the link that did not load (a new link tries again)
  if (logo && failed !== logo) return <img src={logo} alt="" className={cn("size-8 shrink-0 rounded-lg object-contain", className)} onError={() => setFailed(logo)} data-firm-logo />;
  const { tile, ink } = monogramColours(colour), letters = initialsOf(name);
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg font-heading text-sm font-semibold leading-none select-none", className)}
      style={{ backgroundColor: tile, color: ink }} data-firm-monogram={letters || "none"} data-firm-colour={tile}>
      {letters || <Building2 className="size-4" />}
    </span>
  );
}
