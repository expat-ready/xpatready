// QA-1429 (CL-AD2, UXL-07; Carbon's Copy button): the one Copy button for a value a person must paste elsewhere (the firm
// key first; case, client, lead and prospect numbers may adopt it later).
// * A native button, type="button" (never submits): its visible word "Copy", then " <what>" for screen readers only, so
//   each Copy on a page has its own name (WCAG 2.5.3: the visible word starts the name).
// * The clipboard where the browser allows it (a secure page), else the old copy command on a hidden field; the result is
//   said in a status line either way ("Firm key copied." or how to copy it by hand), so a screen reader hears it; the line
//   is emptied first, so a second press is announced again (break m6).
// * The value is never logged or stored.
import * as React from "react";
import { Button } from "@/components/ui/controls";

async function copyText(text: string): Promise<boolean> {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch { /* fall back below */ }
  const field = document.createElement("textarea");
  field.value = text; field.setAttribute("readonly", ""); field.style.position = "fixed"; field.style.opacity = "0";
  document.body.appendChild(field);
  try { field.select(); return document.execCommand("copy"); } catch { return false; } finally { field.remove(); }
}

/** `what` names the value in the person's words, lower case ("firm key"): "Copy firm key", "Firm key copied." */
export function CopyButton({ text, what, className }: { text: string; what: string; className?: string }) {
  const [said, setSaid] = React.useState<"" | "yes" | "no">("");
  const Thing = what.charAt(0).toUpperCase() + what.slice(1);
  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className ?? ""}`} data-copy-button>
      <Button type="button" variant="secondary" size="sm" className="max-sm:min-h-11" onClick={async () => { const r = (await copyText(text)) ? "yes" : "no"; setSaid(""); setTimeout(() => setSaid(r), 50); }}>Copy<span className="sr-only"> {what}</span></Button>
      <span role="status" className="text-xs text-text-muted" data-copy-status={said || undefined}>{said === "yes" ? `${Thing} copied.` : said === "no" ? `Could not copy: select the ${what} and copy it yourself.` : ""}</span>
    </span>
  );
}
