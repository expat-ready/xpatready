// FO-6cs (concept §4): the signing page's own small frame, no Studio shell and no staff session. It names the firm the
// door gave (never on the not-found page, BR-7). While it is open the page sends no Referer anywhere and asks not to be
// indexed (BR-8: the link's token is in the address; FO-6 note rule 10, 4a review m6).
// IR-7 (concept product/screens/IR-7/concept.md §4): the firm's brand from the door's answer: banner, logo beside the name,
// tagline, the brand colour on the header's rule and as the page's primary colour, the favicon; the images load from this
// page's own address (`samePath`) and simply go away if they stop answering. No brand (not found, no answer): the plain
// header, as before. Reuses the booking pages' brand helpers, read only.
import * as React from "react";
import { Link } from "react-router-dom";   // QA-1431
import { BrandImage, brandStyle, samePath, useFavicon } from "../booking-public/brand";
import type { Brand } from "./contract";

function useHeadMeta(name: string, content: string) {
  React.useEffect(() => {
    const m = document.createElement("meta");
    m.name = name; m.content = content; m.dataset.fo6cs = "";
    document.head.prepend(m);   // first in <head>, so it applies before any other referrer setting
    return () => m.remove();
  }, [name, content]);
}

/** `reply` false: the page's own next step already says to reply to the firm (QA-1112), so the footer is not said twice. */
/** `back` (QA-1431): the page was opened from the client's portal, so its foot leads back there, not to an email. */
export function SignFrame({ firm, brand, title, reply = true, back = null, children }: { firm?: string; brand?: Brand | null; title: string; reply?: boolean; back?: string | null; children: React.ReactNode }) {
  useHeadMeta("referrer", "no-referrer");
  useHeadMeta("robots", "noindex, nofollow");
  React.useEffect(() => { document.title = title; }, [title]);
  const b = firm !== undefined && brand ? brand : null;   // BR-10: no firm, no brand
  const logo = samePath(b?.logo ?? null), banner = samePath(b?.banner ?? null);
  useFavicon(samePath(b?.favicon ?? null));
  const style = b ? brandStyle({ name: firm ?? "", colour: b.colour, tagline: b.tagline, logo: b.logo, favicon: b.favicon, banner: b.banner }) : undefined;
  return (
    <div className="flex min-h-full flex-col bg-surface" style={style} data-sign-page data-brand-colour={b?.colour}>
      {banner ? <BrandImage src={banner} alt="" className="block max-h-40 w-full object-cover" data-brand-banner /> : null}
      <header className={b ? "border-b-[3px] border-[var(--brand-rule)] bg-surface-raised py-3" : "border-b border-border bg-surface-raised py-3"} data-brand-rule={b ? "" : undefined}>
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4">
          {logo ? <BrandImage src={logo} alt={`${firm} logo`} className="h-10 w-auto max-w-40 shrink-0 object-contain" data-brand-logo /> : null}
          <div className="min-w-0">
            <p dir="auto" className="min-h-6 text-base font-semibold [overflow-wrap:anywhere]" data-firm-name>{firm ?? ""}</p>
            {b?.tagline ? <p dir="auto" className="text-sm text-text-muted [overflow-wrap:anywhere]" data-brand-tagline>{b.tagline}</p> : null}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      {back ? <footer className="mx-auto w-full max-w-2xl px-4 pb-6 text-sm" data-sign-footer="portal"><Link to={back} className="inline-flex min-h-11 items-center text-text-link underline" data-sign-footer-back>Back to your portal</Link></footer>
        : firm && reply ? <footer className="mx-auto w-full max-w-2xl px-4 pb-6 text-sm text-text-muted [overflow-wrap:anywhere]" data-sign-footer>Reply to <bdi>{firm}</bdi>&apos;s email.</footer> : null}
    </div>
  );
}
