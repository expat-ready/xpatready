// Console routes (Lead 14, 4 Dec): the page a planned console page shows until its screen PR replaces its own file. Inside
// SystemFrame, so the same staff guard holds: signed out → our sign-in card; a token /api/system/me refuses (a firm's) →
// "Not available" with the API's 403 words. It reads nothing else and changes nothing.
import { Notice } from "@/components/ui/controls";
import { SystemFrame } from "../frame";
import { COMING_SOON, PLATFORM_SECTIONS } from "./sections";

export function ComingSoon({ path }: { path: string }) {
  const label = PLATFORM_SECTIONS.find((s) => s.path === path)?.label ?? "Console";
  return (
    <SystemFrame crumbs={[{ label }]}>
      <h1 className="mb-4 text-xl font-semibold">{label}</h1>
      <Notice tone="info"><span data-coming-soon={path}>{COMING_SOON}</span></Notice>
    </SystemFrame>
  );
}
