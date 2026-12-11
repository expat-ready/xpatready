// IR-12 BR-1: BR-1's target for this browser now, read from what it holds (root.ts's pure order). Kept apart from
// root-route.tsx so workspace.tsx (the error page's "Go to your home") imports it without an import cycle (review Nit 1).
import { getActor, personChosen, useActorId } from "@/lib/api";
import { isStudioPerson, personOf } from "@/lib/simulated-people";
import { signedInMarkHeld, staffToken } from "@/modules/platform/session";
import { systemToken } from "@/modules/system/session";
import { rootTarget } from "./root";

const facts = (id: string) => ({ staff: !!staffToken(), mark: signedInMarkHeld(), system: !!systemToken(), chosen: personChosen(), known: !!personOf(id), studio: isStudioPerson(id) });

/** BR-1's target (null: the landing page). The not-found page uses it as "your home". */
export function useRootTarget(search = ""): string | null { const id = useActorId(); return rootTarget(facts(id), search); }

/** The same target, read outside React (the error page is drawn by a class boundary, with no hooks). */
export function rootTargetNow(): string | null { return rootTarget(facts(getActor())); }
