// IR-12 BR-1, BR-5: the `/` route. It decides before paint (no network wait): a signed-in person is handed over to their
// home (inside a workspace tab through useLeaveTab, so no ghost tab; else Navigate replace, so Back never returns to `/`);
// anyone else sees the landing page.
import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useLeaveTab } from "@/components/workspace";
import { FrontDoorPage } from "./front-door-page";
import { useRootTarget } from "./target";

export function RootRoute() {
  const loc = useLocation();
  const target = useRootTarget(loc.search);
  const leave = useLeaveTab();
  React.useLayoutEffect(() => { if (target && leave) leave(target); }, [target, leave]);
  if (!target) return <FrontDoorPage />;
  return leave ? null : <Navigate to={target} replace />;
}
