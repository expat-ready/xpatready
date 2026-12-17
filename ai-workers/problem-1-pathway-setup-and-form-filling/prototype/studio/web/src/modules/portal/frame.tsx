// PF-4ps (b2) (concept §4 "Client shell", BR-8): the client portal's own frame, no Studio shell and no staff session. One
// column (max 640 px, 16 px gutters at 375, centred wider), the firm's banner, logo, name and colour from the public branding
// read (PF-13), the signed-in client's name and Sign out at the end of the header, and "Questions? Contact <firm>." under.
// The booking pages' brand helpers are used read-only (P-584 (4): this module draws its own page).
import * as React from "react";
import { Button, Input } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { BRAND_WAIT_MS, BrandImage, brandStyle, samePath, useDrawnBrand, useFavicon, usePublicBrand, type PublicBrand } from "@/modules/front-office/booking-public/brand";
import { COPY } from "./copy";
import { useParams } from "react-router-dom";
import { RouteBoundary } from "@/components/ui/route-boundary";   // ADOPT-03
import { NotFoundPage } from "@/components/not-found-page";   // QA-1347: a firm key no firm has

/** `missing` (QA-1347): the address names no firm; the frame shows the app's Page not found in place of the page. */
export type FrameBrand = { brand: PublicBrand | null; waiting: boolean; missing?: boolean };
/** The brand a page draws (BR-8): once the page knows its firm's name (Set up from the link check, signed-in pages from /me),
 *  the booking pages' decide-once rule, which also refuses a brand whose name is not the page's firm; before that (Sign in,
 *  Forgot password, a state with no answer) the read for the page's own firm key, the address being the firm's own. */
export function useFrameBrand(firmKey: string, firmName?: string | null): FrameBrand {
  const known = typeof firmName === "string" ? firmName : undefined;
  const decided = useDrawnBrand(firmKey, known), open = usePublicBrand(firmKey);
  // The brand is decoration: a page never waits on it longer than the booking pages do (BRAND_WAIT_MS; review b2 I2). Past
  // that it draws without a brand and keeps it so, so colours never change in front of the client.
  const [lateFor, setLateFor] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (open.settled) return;
    const t = setTimeout(() => setLateFor(firmKey), BRAND_WAIT_MS);
    return () => clearTimeout(t);
  }, [firmKey, open.settled]);
  if (open.missing) return { brand: null, waiting: false, missing: true };   // QA-1347: no firm has this key
  if (known !== undefined) return decided;
  if (lateFor === firmKey) return { brand: null, waiting: false };   // too late: no brand for this firm, even when it arrives
  return { brand: open.brand, waiting: !open.settled };
}

/** The page's one h1; it takes focus when the page or its state changes, so a screen reader starts there. */
export function PageHeading({ children, ...rest }: { children: React.ReactNode } & React.ComponentProps<"h1">) {
  const ref = React.useRef<HTMLHeadingElement>(null);
  const words = typeof children === "string" ? children : "";
  React.useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [words]);
  return <h1 ref={ref} tabIndex={-1} className="text-2xl font-semibold outline-none [overflow-wrap:anywhere]" {...rest}>{children}</h1>;
}

/** ADOPT-03: a portal page that fails says so inside the portal's frame, with the way back to the client's own Home. */
function PortalBoundary({ children }: { children: React.ReactNode }) {
  const { firmKey = "" } = useParams();
  return <RouteBoundary home={firmKey ? { to: `/portal/${encodeURIComponent(firmKey)}`, label: "Go to your home" } : null}>{children}</RouteBoundary>;
}

export function PortalFrame({ title, firmName, drawn, signedIn, children }: {
  title: string; firmName: string | null; drawn: FrameBrand;
  /** Signed in: the client's name (from /me) and Sign out. */ signedIn?: { name: string | null; onSignOut: () => void; busy?: boolean };
  children: React.ReactNode;
}) {
  React.useEffect(() => { document.title = firmName ? `${title} · ${firmName}` : title; }, [title, firmName]);
  const { brand, waiting } = drawn;
  const name = firmName ?? brand?.name ?? null;
  const logo = samePath(brand?.logo ?? null), banner = samePath(brand?.banner ?? null);
  useFavicon(samePath(brand?.favicon ?? null));
  // QA-1347: an address under the portal of a firm that does not exist is the app's one Page not found (IR-12 BR-6), never
  // a sign-in form with no firm on it.
  if (drawn.missing) return <NotFoundPage />;
  return (
    <div className="flex min-h-screen flex-col bg-surface" style={brandStyle(brand)} data-portal-frame data-brand-colour={brand?.colour} data-brand-state={waiting ? "waiting" : brand ? "brand" : "none"}>
      {banner ? <BrandImage src={banner} alt="" className="block h-20 w-full object-cover sm:h-28" data-brand-banner /> : null}
      <header className="border-b border-border bg-surface-raised py-3" style={brand ? { borderBottom: "3px solid var(--brand-rule)" } : undefined}>
        <div className="mx-auto flex w-full max-w-[640px] flex-wrap items-center gap-3 px-4">
          {logo ? <BrandImage src={logo} alt={`${name ?? "The firm"} logo`} className="h-10 w-auto max-w-32 shrink-0 object-contain" data-brand-logo /> : null}
          <p dir="auto" className="min-h-6 min-w-0 flex-1 text-base font-semibold [overflow-wrap:anywhere]" data-firm-name>{name ?? ""}</p>
          {signedIn ? (
            <div className="flex items-center gap-3">
              {signedIn.name ? <span dir="auto" className="text-sm text-text-muted [overflow-wrap:anywhere]" data-portal-client-name>{signedIn.name}</span> : null}
              <Button type="button" variant="secondary" className="min-h-11" busy={signedIn.busy} onClick={signedIn.onSignOut} data-portal-sign-out>{COPY.signOut}</Button>
            </div>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-6 sm:py-8">{waiting ? <Loading label={COPY.loading} rows={3} /> : <PortalBoundary>{children}</PortalBoundary>}</main>
      <footer className="mx-auto w-full max-w-[640px] px-4 pb-6 text-sm text-text-muted" data-portal-footer>{COPY.contact(name)}</footer>
    </div>
  );
}

/** A password field with Show (BR-4; GOV.UK Password input): paste allowed, no confirm field, the browser's own autocomplete
 *  word, and the server's or the length check's words on the field. */
export const PasswordField = React.forwardRef<HTMLInputElement, { label: string; hint?: string; error?: string | null; value: string; onChange: (v: string) => void; autoComplete: "new-password" | "current-password"; readOnly?: boolean }>(
  function PasswordField({ label, hint, error, value, onChange, autoComplete, readOnly }, ref) {
    const [shown, setShown] = React.useState(false);
    const id = React.useId(), note = `${id}-note`;
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {hint ? <p id={`${id}-hint`} className="text-sm text-text-muted">{hint}</p> : null}
        <div className="flex items-stretch gap-2">
          <Input ref={ref} id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} readOnly={readOnly}
            spellCheck={false} autoCapitalize="none" aria-invalid={error ? true : undefined} aria-describedby={[hint ? `${id}-hint` : "", error ? note : ""].filter(Boolean).join(" ") || undefined}
            className="h-11 min-w-0 flex-1 text-base" data-password-field />
          <Button type="button" variant="secondary" className="min-h-11 shrink-0" aria-pressed={shown} aria-label={COPY.toggleLabel[shown ? "hide" : "show"]} onClick={() => setShown((s) => !s)} data-password-show>{shown ? COPY.hide : COPY.show}</Button>
        </div>
        {error ? <p id={note} role="alert" className="text-sm text-text-danger" data-field-error>{error}</p> : null}
      </div>
    );
  });
