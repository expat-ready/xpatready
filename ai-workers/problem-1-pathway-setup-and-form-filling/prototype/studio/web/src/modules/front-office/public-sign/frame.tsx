// FO-6cs (concept §4): the signing page's own small frame, no Studio shell and no staff session. It names the firm the
// door gave (never on the not-found page, BR-7). While it is open the page sends no Referer anywhere and asks not to be
// indexed (BR-8: the link's token is in the address; FO-6 note rule 10, 4a review m6).
import * as React from "react";

function useHeadMeta(name: string, content: string) {
  React.useEffect(() => {
    const m = document.createElement("meta");
    m.name = name; m.content = content; m.dataset.fo6cs = "";
    document.head.prepend(m);   // first in <head>, so it applies before any other referrer setting
    return () => m.remove();
  }, [name, content]);
}

export function SignFrame({ firm, title, children }: { firm?: string; title: string; children: React.ReactNode }) {
  useHeadMeta("referrer", "no-referrer");
  useHeadMeta("robots", "noindex, nofollow");
  React.useEffect(() => { document.title = title; }, [title]);
  return (
    <div className="min-h-full bg-surface" data-sign-page>
      <header className="border-b border-border bg-surface-raised py-3">
        <div className="mx-auto w-full max-w-2xl px-4">
          <p dir="auto" className="min-h-6 text-base font-semibold [overflow-wrap:anywhere]" data-firm-name>{firm ?? ""}</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
