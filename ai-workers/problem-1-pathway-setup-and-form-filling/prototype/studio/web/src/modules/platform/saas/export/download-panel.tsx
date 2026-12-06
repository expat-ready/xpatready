// PF-11s (concept screens/PF-11s/concept.md C4; SA-2-38): the "Download your data" panel on Plan and billing while the firm
// is on payment hold or set to cancel. ExpatReady's own facts only: the deletion date from GET /api/platform/billing
// (hold.deletionDate) and how to download; never a legal duty, a regulator or a number of years. The Owner's link opens
// Security & your data › Export (PF-11's routes are open on hold); anyone else is told in words who can.
import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/controls";
import { usePlatformStaff } from "../../frame";
import { EXPORT_KEY, panelLine, PATHS, WORDS } from "./contract";

export function DownloadYourData({ deletionDate }: { deletionDate: string | null }) {
  const me = usePlatformStaff();
  return (
    <section aria-labelledby="pf11s-panel" className="mt-6 rounded-xl border border-border bg-surface-raised p-5 shadow-sm" data-download-your-data>
      <h2 id="pf11s-panel" className="text-base font-semibold">{WORDS.panelTitle}</h2>
      <p className="mt-1 text-sm" data-download-line>{panelLine(deletionDate)}</p>
      {me.keys.includes(EXPORT_KEY.request)
        ? <Link to={PATHS.export} className={`${buttonVariants({ variant: "default" })} mt-3`} data-download-link>{WORDS.panelTitle}</Link>
        : <p className="mt-3 text-sm text-text-muted" data-download-owner-only>{WORDS.ownerOnly}</p>}
    </section>
  );
}
