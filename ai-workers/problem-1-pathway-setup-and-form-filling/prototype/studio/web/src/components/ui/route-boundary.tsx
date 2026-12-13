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

/** A boundary inside another (the staff frame's, inside the shared Frame's) marks its outer one, so the switch fails the page in
 *  the innermost boundary only (the outer one's switch renders after its children, so it reads the mark already set). */
type Nest = { inner: boolean };
const NestCtx = React.createContext<Nest | null>(null);

function TestThrow({ nest }: { nest: Nest }) {
  const { pathname } = useLocation();
  let asked = false;
  try { asked = !nest.inner && sessionStorage.getItem(TEST_THROW_KEY) === pathname; } catch { /* no storage: never on */ }
  // No x-actor: this component is drawn on portal and public pages too (MODULE.md: the portal never sends it), so a local copy
  // answers 401 here. Off one /api/demo is a 404 (DEMO-MENU); a failing API (5xx) or no answer is not local either (IR-12 break m5).
  const local = useQuery({ queryKey: ["adopt03-test-switch"], enabled: asked, staleTime: Infinity, retry: 0,
    queryFn: async () => { const s = (await fetch("/api/demo/status")).status; return s !== 404 && s < 500; } });
  if (asked && local.data === true) throw new Error(`ADOPT-03: the test switch fails ${pathname} on purpose`);
  return null;
}

type Props = { at: string; home: { to: string; label: string } | null; nest: Nest; children: React.ReactNode };

class Boundary extends React.Component<Props, { failed: boolean; round: number; when: string }> {
  state = { failed: false, round: 0, when: "" };
  static getDerivedStateFromError() { return { failed: true, when: new Date().toISOString().slice(0, 19).replace("T", " ") }; }
  componentDidCatch(e: unknown) { console.error(e); }
  componentDidUpdate(prev: Props) { if (this.state.failed && prev.at !== this.props.at) this.setState({ failed: false }); }
  again = () => this.setState((s) => ({ failed: false, round: s.round + 1 }));
  render() {
    if (!this.state.failed) return <React.Fragment key={this.state.round}><NestCtx.Provider value={this.props.nest}>{this.props.children}</NestCtx.Provider><TestThrow nest={this.props.nest} /></React.Fragment>;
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

/** Wraps a frame's main column. `home`: the frame's own way home (its words); null when the frame has none (the site's home page). */
export function RouteBoundary({ home, children }: { home: { to: string; label: string } | null; children: React.ReactNode }) {
  const { pathname } = useLocation();
  const outer = React.useContext(NestCtx);
  if (outer) outer.inner = true;   // idempotent: only ever set, read by the outer boundary's switch
  const [nest] = React.useState<Nest>(() => ({ inner: false }));
  return <Boundary at={pathname} home={home} nest={nest}>{children}</Boundary>;
}
