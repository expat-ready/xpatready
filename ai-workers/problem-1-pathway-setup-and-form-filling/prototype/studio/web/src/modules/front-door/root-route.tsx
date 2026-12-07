// IR-12 BR-1, BR-5: the `/` route. It decides before paint (no network wait): a signed-in person is handed over to their
// home (inside a workspace tab through useLeaveTab, so no ghost tab; else Navigate replace, so Back never returns to `/`);
// anyone else sees the landing page.
import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useLeaveTab } from "@/components/workspace";
import { getActor, personChosen, useActorId } from "@/lib/api";
import { isStudioPerson, personOf } from "@/lib/simulated-people";
import { signedInMarkHeld, staffToken } from "@/modules/platform/session";
import { systemToken } from "@/modules/system/session";
import { FrontDoorPage } from "./front-door-page";
import { rootTarget } from "./root";

/** BR-1's target for this browser now (null: the landing page). The not-found and error pages use it as "your home". */
export function useRootTarget(search = ""): string | null {
  const id = useActorId();
  return rootTarget({ staff: !!staffToken(), mark: signedInMarkHeld(), system: !!systemToken(), chosen: personChosen(), known: !!personOf(id), studio: isStudioPerson(id) }, search);
}

/** The same target, read outside React (the error page is drawn by a class boundary, with no hooks). */
export function rootTargetNow(): string | null {
  const id = getActor();
  return rootTarget({ staff: !!staffToken(), mark: signedInMarkHeld(), system: !!systemToken(), chosen: personChosen(), known: !!personOf(id), studio: isStudioPerson(id) });
}

export function RootRoute() {
  const loc = useLocation();
  const target = useRootTarget(loc.search);
  const leave = useLeaveTab();
  React.useLayoutEffect(() => { if (target && leave) leave(target); }, [target, leave]);
  if (!target) return <FrontDoorPage />;
  return leave ? null : <Navigate to={target} replace />;
}
