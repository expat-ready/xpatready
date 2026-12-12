// IR-13: the product footer on the public pages (Pricing, Sign up and the legal pages): the brand, links to Pricing and
// the three legal pages, the service status (PL-8), and the plain note that their wording is Sample. Legal wording: Unconfirmed: no counsel.
import { Link } from "react-router-dom";
import { APP_NAME } from "./frame";

export const FOOTER_LINKS = [
  { to: "/pricing", label: "Pricing" },
  { to: "/legal/terms", label: "Terms of Service" },
  { to: "/legal/privacy", label: "Privacy Notice" },
  { to: "/legal/data-processing", label: "Data Processing Terms" },
  { to: "/status", label: "Status" },   // PL-8 part 1
  { to: "/accessibility", label: "Accessibility" },   // PL-11
] as const;

export function PublicFooter() {
  return (
    <footer className="mx-auto mt-12 max-w-5xl border-t border-border pt-4 pb-2 text-xs text-text-muted" data-public-footer>
      <nav aria-label="Site" className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="font-semibold text-text">{APP_NAME}</span>
        {FOOTER_LINKS.map((l) => <Link key={l.to} to={l.to} className="inline-flex min-h-6 items-center text-text-link underline-offset-2 hover:underline" data-footer-link={l.to}>{l.label}</Link>)}
      </nav>
      <p className="mt-2">Legal wording is Sample. Unconfirmed: no counsel.</p>
    </footer>
  );
}
