// ADOPT-03 (CR-868): a page that fails to draw fails inside its own frame. The frame (header, menus, the workspace strip)
// stays usable; the page's column shows ErrorState with "Try again" (draws the page afresh) and a way home. The shared
// Frame (staff, Content, public pages, our console) and the portal's PortalFrame each wrap their main column in it, so
// the planes never mix (portal BR-2). A failure above the frame (a page that throws before it draws its frame) still
// reaches the workspace tab's own TabBoundary (IR-12 BR-7, components/error-page.tsx). Moving to another address resets it.
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/controls";
import { ErrorState } from "@/components/ui/error-state";
import { homePageHref, referenceOf } from "@/modules/front-door/root";

/** The test-only switch (tests/check_adopt03_error_boundary_browser.ts): sessionStorage[TEST_THROW_KEY] holds the address
 *  whose page must fail. It works only on a local copy (where /api/demo is served, as IR-12's /_throw); off one it is
 *  never read as on, so a production build ignores it. */
export const TEST_THROW_KEY = "xr-test-throw";

function TestThrow() {
  const { pathname } = useLocation();
  let asked = false;
  try { asked = sessionStorage.getItem(TEST_THROW_KEY) === pathname; } catch { /* no storage: never on */ }
  // No x-actor: this component is drawn on portal and public pages too (MODULE.md: the portal never sends it), so a local copy
  // answers 401 here, and only that counts. Off one /api/demo is a 404 (DEMO-MENU); a 5xx, a proxy's 403 or 429, or no answer is not local.
  const local = useQuery({ queryKey: ["adopt03-test-switch"], enabled: asked, staleTime: Infinity, retry: 0,
    queryFn: async () => (await fetch("/api/demo/status")).status === 401 });   // break m5: exactly the local copy's answer to no actor
  if (asked && local.data === true) throw new Error(`ADOPT-03: the test switch fails ${pathname} on purpose`);
  return null;
}

type Props = { at: string; nav: string; home: { to: string; label: string } | null; probe: boolean; children: React.ReactNode };

/** ROUTE-ERROR-RESIDUALS (ADOPT-03 break m1): after Try again draws the page afresh, keyboard focus goes to the page's main
 *  heading (as the portal's PageHeading does), never left on <body>. `col` is the element the error state sat in (the
 *  page's column; the page is drawn there again), so the search stays inside this boundary. Until the heading is drawn
 *  (a page still loading, or one with none) focus waits on the main region (tabindex -1), then moves to the heading if it
 *  comes within 3 s (breaker r1 m1: never 3 s on <body>); a person who has moved focus meanwhile keeps it. */
function focusPage(col: HTMLElement | null) {
  if (!col) return;
  const until = Date.now() + 3000;
  let placed: HTMLElement | null = null;
  const put = (el: HTMLElement) => { if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); placed = el; };
  const step = () => {
    if (!col.isConnected) return;
    const a = document.activeElement;
    if (a && a !== document.body && a !== placed) return;   // the person moved it
    const h = col.querySelector<HTMLElement>("h1");
    if (h) { put(h); return; }
    if (!placed) { const m = col.closest<HTMLElement>("main") ?? col.querySelector<HTMLElement>("main"); if (m) put(m); }
    if (Date.now() <= until) requestAnimationFrame(step);   // review r1 Nit 1: never an endless loop
  };
  requestAnimationFrame(step);
}

class Boundary extends React.Component<Props, { failed: boolean; round: number; when: string }> {
  state = { failed: false, round: 0, when: "" };
  col: HTMLElement | null = null;   // set by Try again: where focus goes once the page is drawn again
  static getDerivedStateFromError() { return { failed: true, when: new Date().toISOString().slice(0, 19).replace("T", " ") }; }
  componentDidCatch(e: unknown) { console.error(e); }
  // Any move clears it, a link to the same address too (break m2: each navigation has its own key).
  componentDidUpdate(prev: Props) {
    if (this.state.failed && (prev.at !== this.props.at || prev.nav !== this.props.nav)) this.setState({ failed: false });
    if (this.col) { const col = this.col; this.col = null; if (!this.state.failed) focusPage(col); }   // failed again: the error state is drawn afresh (focus on it: a later row, review r1 P-1)
  }
  again = (e: React.MouseEvent<HTMLElement>) => {
    this.col = e.currentTarget.closest<HTMLElement>("[data-route-error]")?.parentElement ?? null;
    this.setState((s) => ({ failed: false, round: s.round + 1 }));
  };
  render() {
    if (!this.state.failed) return <React.Fragment key={this.state.round}>{this.props.probe ? <TestThrow /> : null}{this.props.children}</React.Fragment>;
    const { at } = this.props, home = this.props.home ?? { to: homePageHref(), label: "Go to the home page" };   // a frame with no home: the site's
    return (
      <ErrorState data-route-error titleLevel={1} className="mx-auto my-8 max-w-[36rem] border-border bg-surface-raised"
        title="This page could not be shown"
        description="Something went wrong on this page only. The menus still work: try again, or go to another page."
        action={<div className="flex flex-col items-center gap-3">
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" onClick={this.again} data-route-error-retry>Try again</Button>
            <Link to={home.to} className="inline-flex min-h-11 items-center justify-center px-2 text-text-link underline" data-route-error-home>{home.label}</Link>
          </div>
          <p className="text-xs text-text-muted" data-route-error-reference>Reference: {this.state.when} UTC · {referenceOf(at)} (quote this to support)</p>
        </div>} />
    );
  }
}

/** Wraps a frame's main column. `home`: the frame's own way home (its words); null when the frame has none (the site's home page).
 *  `probe`: this boundary holds the test switch; false where a page boundary sits inside it (the staff frame's, inside the shared
 *  Frame), so the switch fails the page in the inner one, whenever that one is drawn (review I1: never a race on the status call). */
export function RouteBoundary({ home, probe = true, children }: { home: { to: string; label: string } | null; probe?: boolean; children: React.ReactNode }) {
  const { pathname, search, key } = useLocation();
  return <Boundary at={pathname + search} nav={key} home={home} probe={probe}>{children}</Boundary>;   // review N3: any move, query included, clears it
}
