// PL-11 (CR-355; research G8): the public accessibility statement at /accessibility. No sign-in and no route called: it
// reads only the typed lists in statement.ts. "As of" is that file's own date; its known exceptions are the ones the
// PL-11 check (tests/check_pl11_a11y.ts) lists and leaves open. Legal points: Unconfirmed: no counsel.
import * as React from "react";
import { Link } from "react-router-dom";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { PublicFooter } from "@/components/public-footer";
import { A11Y_AS_OF, CHECKED, EXCEPTIONS, HOW_TESTED, NO_COUNSEL, STANDARD } from "./statement";

function Place() { useWhere([{ label: "Accessibility" }], null); return null; }

export function AccessibilityPage() {
  React.useEffect(() => {
    document.title = `Accessibility statement · ${APP_NAME}`;
    // Breaker r1 m2: reached from a footer it opens at its top, or at the section its address names (#a11y-known).
    let at: HTMLElement | null = null;
    try { at = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null; } catch { /* a malformed address: the top */ }
    if (at) at.scrollIntoView(); else window.scrollTo(0, 0);
  }, []);
  return (
    <Frame area="outside" title="Accessibility statement">
      <Place />
      <article aria-labelledby="a11y-h" className="mx-auto mt-6 max-w-3xl" data-a11y-statement>
        <h1 id="a11y-h" className="text-2xl font-semibold">Accessibility statement</h1>
        <p className="mt-1 text-sm text-text-muted" data-a11y-asof>As of {A11Y_AS_OF}</p>
        <p className="mt-4 text-sm">{STANDARD}</p>
        <section aria-labelledby="a11y-checked" className="mt-6">
          <h2 id="a11y-checked" className="text-base font-semibold">What we checked</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {CHECKED.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </section>
        <section aria-labelledby="a11y-how" className="mt-6">
          <h2 id="a11y-how" className="text-base font-semibold">How we test</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {HOW_TESTED.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </section>
        <section aria-labelledby="a11y-known" className="mt-6">
          <h2 id="a11y-known" className="text-base font-semibold">Known exceptions</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            {EXCEPTIONS.map((e) => <li key={e.id} data-a11y-exception={e.id}><span className="font-medium">{e.where}:</span> {e.what}</li>)}
          </ul>
        </section>
        <section aria-labelledby="a11y-tell" className="mt-6">
          <h2 id="a11y-tell" className="text-base font-semibold">Tell us about a barrier</h2>
          <p className="mt-2 text-sm">If something in {APP_NAME} is hard to use with your keyboard, screen reader, zoom or another aid, tell the firm that sent you your link, or, if you work at a firm, use Ask for help in the app. A public contact address for accessibility is not published yet.</p>
          <p className="mt-2 text-sm">Our other public pages: <Link className="text-text-link underline" to="/trust">Trust</Link> and <Link className="text-text-link underline" to="/status">Status</Link>.</p>
          <p className="mt-2 text-xs text-text-muted" data-no-counsel>This statement is Sample wording from the product team. {NO_COUNSEL}.</p>
        </section>
      </article>
      <PublicFooter />
    </Frame>
  );
}
