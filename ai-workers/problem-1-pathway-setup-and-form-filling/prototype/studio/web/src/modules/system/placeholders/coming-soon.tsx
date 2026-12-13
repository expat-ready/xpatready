// Console routes (Lead 14, 4 Dec): the page a planned console page shows until its screen PR replaces its own file. Inside
// SystemFrame, so the same staff guard holds: signed out → our sign-in card; a token /api/system/me refuses (a firm's) →
// "Not available" with the API's 403 words; one of our staff without the page's key → the no-key words (BR-1). It reads
// nothing else and changes nothing.
import { Notice } from "@/components/ui/controls";
import { SystemFrame, useSystemStaff } from "../frame";
import { COMING_SOON, NOT_YOURS, PLATFORM_SECTIONS } from "./sections";

function Body({ path }: { path: string }) {
  const me = useSystemStaff(), key = PLATFORM_SECTIONS.find((s) => s.path === path)?.key ?? null;
  return key === null || me.keys.includes(key) ? <Notice tone="info"><span data-coming-soon={path}>{COMING_SOON}</span></Notice>
    : <Notice tone="warn"><span data-not-yours={path}>{NOT_YOURS}</span></Notice>;
}

export function ComingSoon({ path }: { path: string }) {
  const label = PLATFORM_SECTIONS.find((s) => s.path === path)?.label ?? "Console";
  return (
    <SystemFrame crumbs={[{ label }]}>
      <h1 className="mb-4 text-2xl font-semibold">{label}</h1>
      <Body path={path} />
    </SystemFrame>
  );
}
