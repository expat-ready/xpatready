// IR-13: the public Terms of Service, Privacy Notice and Data Processing Terms, at the addresses sign-up's terms tick
// links to (the url each published version records, PF-5 part 1). The version shown is the current one GET
// /api/public/plans names (the version sign-up records on its tick), never typed here, and only when that version's
// recorded url is this page and its name is the one this text was written for (break F1): otherwise the page says
// where the current version lives, or that its text is not here yet. Wording Sample; every section carries
// "Unconfirmed: no counsel".
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { PublicFooter } from "@/components/public-footer";
import { Notice } from "@/components/ui/controls";
import { call, Plans, safeUrl } from "../signup/api";
import { legalDoc, NO_COUNSEL, type LegalKind } from "./legal-text";

function Place({ label }: { label: string }) { useWhere([{ label }], null); return null; }

export function LegalPage({ kind }: { kind: LegalKind }) {
  const doc = legalDoc(kind);
  const q = useQuery({ queryKey: ["public", "plans"], retry: false, gcTime: 0, refetchOnWindowFocus: false, queryFn: async () => Plans.parse(await call("plans")) });
  React.useEffect(() => { document.title = `${doc.title} · ${APP_NAME}`; }, [doc.title]);
  const current = q.data?.terms.find((t) => t.kind === kind);
  // The recorded url compared as a path on this site (no query, no trailing slash); an https url is elsewhere.
  const here = !!current && current.url.replace(/[?#].*$/, "").replace(/(.)\/+$/, "$1").toLowerCase() === doc.path;
  const link = current ? safeUrl(current.url) : null;
  return (
    <Frame area="outside" title={doc.title}>
      <Place label={doc.title} />
      <article aria-labelledby="legal-h" className="mx-auto mt-6 max-w-3xl" data-legal={kind}>
        <h1 id="legal-h" className="text-2xl font-semibold">{doc.title}</h1>
        <p className="mt-1 text-sm text-text-muted [overflow-wrap:anywhere]" aria-live="polite" data-legal-version>
          {q.isPending ? "Reading the current version…"
            : !current ? "The current version could not be read just now."
              : !here ? <span data-legal-elsewhere>The current version, {current.version}, is published {link ? <a className="text-text-link underline" href={link}>at its own address</a> : "at another address"}. The text below is version {doc.writtenFor}.</span>
                : current.version !== doc.writtenFor ? <span data-legal-not-here>The current version is {current.version}; its text is not on this page yet. The text below is version {doc.writtenFor}.</span>
                  : <>Version <span className="font-medium text-text" data-legal-version-name>{current.version}</span>: the version you accept when you sign up.</>}
        </p>
        <Notice tone="warn" title="Sample wording" className="mt-4"><span data-legal-sample>This text was written by the product team, not by a lawyer. {NO_COUNSEL}.</span></Notice>
        <p className="mt-6 text-sm">{doc.intro} <span className="text-xs text-text-muted" data-no-counsel>({NO_COUNSEL})</span></p>
        {doc.sections.map((s, i) => (
          <section key={s.heading} aria-labelledby={`legal-s${i}`} className="mt-6" data-legal-section>
            <h2 id={`legal-s${i}`} className="text-base font-semibold">{s.heading}</h2>
            {s.paragraphs.map((p) => <p key={p} className="mt-2 text-sm">{p}</p>)}
            <p className="mt-1 text-xs text-text-muted" data-no-counsel>{NO_COUNSEL}</p>
          </section>
        ))}
      </article>
      <PublicFooter />
    </Frame>
  );
}

export const TermsPage = () => <LegalPage kind="TERMS_OF_SERVICE" />;
export const PrivacyPage = () => <LegalPage kind="PRIVACY_NOTICE" />;
export const DataProcessingPage = () => <LegalPage kind="DATA_PROCESSING" />;
