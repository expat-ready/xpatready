// FO-7s3a part 3 (R1.58; concept-trust.md (e) "Actions"; AG-6-59 r6, AG-6-62): the two ways money comes into trust, on a
// client's Money page under Trust: New trust request… and Record trust deposit… (before a case). Shown only while the
// firm takes new trust money (the answer is Yes; with No and money held, trust screens stay but these two go, concept (e))
// and to a holder of agent/payment:record.
import * as React from "react";
import { usePlatformStaff } from "@/modules/platform/frame";
import { Button } from "@/components/ui/controls";
import { useTrustAnswer } from "../question";
import { REQUEST_KEY } from "./contract";
import { NewTrustRequest } from "./new-request";
import { RecordDepositPanel } from "./record-deposit";

export function TrustMoneyIn({ personId, companyId, name }: { personId: string | null; companyId: string | null; name: string }) {
  const me = usePlatformStaff(), yes = useTrustAnswer().data?.answer === "YES";
  const [open, setOpen] = React.useState(false), opener = React.useRef<HTMLButtonElement>(null);
  // Break m1: an open deposit panel stays mounted if the answer turns No meanwhile, so the API's refusal is shown in it.
  if ((!yes && !open) || !me.keys.includes(REQUEST_KEY)) return null;
  return (
    <div className="flex flex-col gap-2" data-trust-money-in>
      {yes ? <div className="flex flex-wrap items-start gap-2">
        <NewTrustRequest personId={personId} companyId={companyId} name={name} />
        <div><Button ref={opener} variant="outline" className="max-sm:h-11" onClick={() => setOpen(true)} data-record-deposit>Record trust deposit…</Button></div>
      </div> : null}
      <RecordDepositPanel open={open} onOpenChange={setOpen} returnFocus={() => opener.current} party={{ personId, companyId, name }} />
    </div>
  );
}
