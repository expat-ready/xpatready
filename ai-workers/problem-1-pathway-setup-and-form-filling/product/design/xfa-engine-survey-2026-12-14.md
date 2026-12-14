# XFA engine survey: which tool can show and edit all 18 IRCC Paper editions in the app (AG-7-109)

**Row:** XFA-ENGINE-SURVEY (evidence lane). Brief from the tech lead (Lead 9) through Founder desk 6, 14 Dec 2026; the founder's ask, word for word: "first let's start finding the tool... extensive tool research: PDF APIs, Adobe APIs, other tools, open-source tools... detailed analysis to find the best-in-class engine... analyse all the PDFs together and come up with one holistic rule engine, non-duplicative, canonical, which can render all of those forms. And let's scope that in." Scope: AG-7-109 (edit a filled form in the app) for all 18 Paper editions; this widens P-470 by the founder's word. Scope change (Lead 9, 14 Dec): this lane writes **part 1, the tool survey**; **part 2, the feature census**, is lane B170j-0 XFA-FEATURE-CENSUS (`design/xfa-feature-census-2026-12-14.md`); **part 3, build vs buy vs extend**, is written here against that census (§5).

**Starts from, not redone:** `design/ag7109-spike-2026-12-08.md` (our engine: 2 of 18 editions open for editing; six gap classes; the IMM 5257 browser round trip with Validate, 5 of 5 barcodes and both IRCC signatures kept), `design/xfa-reuse-analysis-2026-11-11.md` (our engine adopted part by part, P-464..P-470), `design/xfa-writer-trial-2026-11-13.md` (our writer and the engine write the same data on all 18 editions). Flattening (iText pdfXFA and the like) stays ruled out: it turns the form into a plain picture of itself, so IRCC's own Validate button and the 2D barcode it builds are gone.

**Cost:** US$0. No account, key, trial sign-up or paid tier was used. Sample values only (made-up, never submitted). Harness: `design/xfa-engine-survey-2026-12-14/` (spike code, not app code; PDFs and outputs stay out of git).

## 1. In one paragraph

**No tool on the market, paid or free, is shown by its own documentation to do all four things AG-7-109 needs on IRCC's forms: lay out a dynamic XFA form in the browser, let a person type into it, run the form's own scripts (the Validate button and the barcode it builds), and save it so IRCC's two signatures still verify.** Adobe's own cloud and browser products refuse dynamic XFA outright (PDF Services API: "Dynamic XFA format is not supported and will result in an error"; PDF Embed API lists "XFA forms" as unsupported). Adobe's AEM Forms draws XFA in the browser as HTML5 but needs the form's design file (XDP), not the PDF, shows barcodes as "a non-interactive area", and is an enterprise contract. Apryse, Nutrient, Aspose, Syncfusion, Qoppa, GdPicture and PDFlib do not render dynamic XFA. **One commercial tool claims the whole browser half: Foxit PDF SDK for Web** ("Support for Rendering Dynamic XFA forms", v9.2; "Dynamic XFA form-fill functionality" with scripting, v10.0). It is untested here: its trial needs a sign-up, which goes to the founder. Foxit says nothing official on keeping Adobe's usage rights after a save. **Two engines were measured on our forms today, both free:** our own engine (the spike: 2 of 18 editable, with Validate and barcodes) and **Mozilla pdf.js 6.5.438**, which this survey ran: it lays out **all 13 dynamic Paper editions** and shows the 5 static ones through their plain form fields (18 of 18 with boxes to type into), and its save of typed values into blank IMM 5257 kept **both IRCC signatures verified and the original bytes intact**; but pdf.js **does not run the form's scripts at all**, so no Validate and no barcode. **Open source has the two halves in two places:** pdf.js lays out in the browser but its contributors have "no plan to implement JS"; PDFium built with XFA holds scripts, FormCalc and a PDF417 writer but runs only on a server (Chrome ships it switched off), and running it here was refused by the session's safety check. The Adobe Reader re-open of any browser-saved copy is still unmeasured (it needs the Mac, as in the spike). **Recommendation (part 3, against the census): extend our engine** to the census's canonical set, about 44.5 lane-days in all (41.5-47.5, estimated), with one 2-day check of Foxit's trial if the founder signs up. **28 Feb 2027 holds for all 18 Paper editions on two or three lanes in parallel from 15 Dec** (three recommended: it leaves February for Adobe checks), on four conditions (§5.3); on one lane it does not; IMM 5257 and IMM 1295 hold either way.

## 2. What the tools must do (the scoring lines)

| # | Line | Why |
|---|---|---|
| L1 | **Renders and edits dynamic XFA in the browser** | AG-7-109: the person sees the real IRCC form and types into it |
| L2 | **Keeps the form's own Validate button and the 2D barcode working after save** | IRCC's Paper route needs the barcode page the form's own Validate builds (P-171) |
| L3 | **Adobe Reader opens the saved file with no changed-document warning** | the copy must still be IRCC's Reader-extended form (the UR3 usage-rights signature and DocMDP certification verify) |
| L4 | **Server or client, and data residency (Canada)** | client facts must not leave Canada on a service we do not control |
| L5 | **Licence and cost at our scale** | US$0 unless the founder approves |
| L6 | **Upkeep and vendor risk** | XFA was deprecated in PDF 2.0; a vendor may drop it |

Marks: **Yes**, **Partly**, **No**, **Not stated** (no official page says either way). **T** = tested here or in our earlier reports on our own forms; **U** = untested, the vendor's own words only.

## 3. The tools, scored

### 3.1 Summary table

| Tool | L1 render + edit in browser | L2 Validate + barcode after save | L3 no Reader warning | L4 where it runs, Canada | L5 licence, cost | L6 upkeep, vendor risk | Sources |
|---|---|---|---|---|---|---|---|
| **Our engine** (`packages/xfa-engine`, ours since P-470) | **Partly (T)**: 2 of 18 editions editable (IMM 5257, IMM 1295); 2 open with nothing to edit; 14 refused, six gap classes | **Yes (T)** on IMM 5257: the form's own Validate ran, 5 of 5 barcodes decoded, 186 of 186 positions agree | **Not measured**: both IRCC signatures verify after save (T), Adobe re-open needs the Mac | client (Web Worker in the browser) or our server; data stays in our stack | ours, US$0 | ours to keep; every gap is our patch (P-470: "a long list is the warning that we have started rebuilding") | S1, S2 |
| **Mozilla pdf.js** 6.5.438 (`enableXfa`) | **Partly (T)**: lays out all 13 dynamic Paper editions, 35 to 341 boxes each, and the 5 static ones as plain form fields; typed values save | **No (T)**: does not run XFA scripts (the form's `<script>` is read, never executed; only a button's URL is turned into a link) | **Not measured**: both IRCC signatures verify after save, original bytes kept (T on IMM 5257) | client (browser); nothing leaves the device | Apache-2.0, US$0 | Mozilla, monthly releases; XFA kept for Firefox | §4.1, O1-O4 |
| **Foxit PDF SDK for Web** | **Yes (U)**: "Support for Rendering Dynamic XFA forms" (v9.2), "Dynamic XFA form-fill functionality" with "dynamic scripting capabilities" (v10.0) | **Not stated** (scripts run, U; PDF417 barcode page not stated) | **Not stated** for the SDK; Foxit's own knowledge base says no non-Adobe product can keep or change usage rights | client (browser, WebAssembly); self-host | quote only; trial needs a sign-up (founder) | active: XFA fixes in every release 9.2 to 11.1 | F1-F7 |
| **Adobe PDF Services API** (Acrobat Services) | **No (U)**: import and export of form data: "Dynamic XFA format is not supported and will result in an error" | No | n/a | Adobe cloud, regions US and Europe only: **no Canada** | 500 free transactions a month; paid by written agreement | Adobe | A1-A4 |
| **Adobe PDF Embed API** | **No (U)**: unsupported form fields include "XFA forms", "barcode fields", "fields with JavaScript" | No | n/a | client, Adobe-hosted script | free | Adobe | A5 |
| **Adobe AEM Forms** (6.5 on-premise; as a Cloud Service) | **Partly (U)**: HTML5 Forms draws an XFA design in the browser, but "a form design that is saved as a PDF file cannot be rendered as HTML" (needs the XDP); scripts run with limits | **No (U)**: "barcodes and signatures fields … appear as a non-interactive area"; data import "does not support form calculations, validation, or scripting" | **Partly (U)**: its Reader Extensions service can apply usage rights (it "overwrites existing usage rights"); re-extending IRCC's certified form is a legal question. **Unconfirmed: no counsel.** | server; 6.5 self-hosted (Canada possible); Cloud lists region "can2 - Canada", subject to entitlement | enterprise contract, by form submissions and renditions; no published price | **6.5 core support ends 28 Feb 2027**; HTML5 Forms on Cloud Service is Early Access or new (pages disagree) | A6-A14 |
| **Adobe Acrobat / Reader** (desktop) | No in our app (desktop only) | **Yes**: the reference: IRCC's forms are built for it | Yes | the person's computer | free Reader | the reference, not an engine | A15-A17 |
| **iText Core + pdfXFA** (Apryse group) | **No (U)**: Core fills XFA data only (`fillXfaForm`); pdfXFA flattens to a static PDF | **No**: pdfXFA "can execute JavaScript inside XFA forms when flattening", but the output is a flat PDF (ruled out: no Validate, no live barcode) | Core: **Yes (U)** in append mode ("Reader enabling will be preserved"), the same shape as our own writer | server (Java, .NET) | AGPL or commercial by yearly PDF volume; no published price | owned by Apryse since 2022, still sold | I1-I7 |
| **Apryse** (WebViewer, Server SDK) | **No (U)**: "very limited support for XFA"; dynamic XFA listed as unsupported | No | No (support answer: rights "removed whenever you re-save") | client or server, self-host | quote, from US$1,500 | — | P1-P4 |
| **Aspose.PDF** | **No (U)**: staff: "no plans for dynamic XFA engine support"; converting to AcroForm removes the XFA | No (forum: scripts not executed) | Not stated (has an option that removes the usage-rights dictionary) | server SDK; Aspose Cloud | published: US$1,199 to US$16,786 perpetual; metered from US$1,999 a month | — | AS1-AS5; trial §4.2 |
| **IDRsolutions FormVu** | **Partly (U)**: converts XFA to HTML5 on a server; "Display Dynamic XFA - Supported"; JavaScript emulated in part | No PDF comes out, so no barcode page; PDF417 not stated | n/a (no PDF) | server converts, browser shows; self-host | published: US$20,000 a year self-hosted; cloud US$1,800 a month | — | D1-D4 |
| **Datalogics APDFL + Forms Extension** (Adobe PDF Library) | No: server flatten or convert only | No (flattens) | Not stated | server | add-on from US$1,999 a year | — | D5-D7 |
| **Nutrient** (PSPDFKit), **GdPicture** | **No (U)**: "XFA forms aren't supported; convert them to AcroForms first" | No | n/a | — | quote | — | N1-N2 |
| **Syncfusion, Qoppa, PDFlib, Accusoft ImageGear, LEADTOOLS, ComPDFKit** | **No (U)** for dynamic XFA in the browser (each in its own words, §3.3) | No | Syncfusion: No ("we removed this permission") | — | — | — | X1-X6 |
| **PDFium built with XFA** (Google, open source; prebuilt `pdfium-v8` binaries) | **Partly (U)**: a full XFA engine is in its tree (layout, "the XFA feature requires JavaScript"); not in any browser: Chrome compiles it but ships it off, and no WebAssembly build has XFA | **Not stated (U)**: its tree has an XFA script engine, FormCalc and a PDF417 writer; whether IRCC's Validate runs is untested | **Not stated (U)**: it can save incrementally (`FPDF_INCREMENTAL`) and writes the form's data back | **server only** (our own machine, so Canada is ours to choose); a native library with V8 | BSD-3, US$0 | Google; its XFA interfaces are "experimental"; prebuilt binaries weekly | O5-O9 |
| **Other open source** (PDFBox, poppler, Okular, Evince, LibreOffice, qpdf, MuPDF, Ghostscript, npm `@quorbe/xfa.js`, npm `@patrickdk77/xfa-flatten`) | **No** for dynamic XFA with editing (each in its own words, §3.4) | No | qpdf, `xfa.js`: likely No (full rewrite) | — | Apache, MIT, GPL, AGPL | — | O10-O15 |

### 3.2 Notes per tool (what decides each row)

* **Our engine.** The only tool that has run IRCC's own Validate and produced the barcode page in a browser, measured (spike §3). Its reach is the problem: 2 of 18. The six gap classes (repeating sections, FormCalc, picture patterns, binds, script parse, flowed layout) are the census's input.
* **pdf.js.** Measured here (§4.1). Its layout reaches every dynamic Paper edition, which is exactly where our engine is weakest; its missing piece, scripts, is exactly where our engine is strong. It saves the data the right way for IRCC's signatures: an incremental update, template untouched, both signatures verified. It does not run any script, so it never builds the barcode page and never answers Validate.
* **Foxit PDF SDK for Web.** The only paid tool whose own pages claim rendering and filling dynamic XFA with scripts in the browser. Everything that matters to us is untested: whether IRCC's scripts run in it, whether the barcode page builds, whether its save keeps UR3 and DocMDP. Foxit's own knowledge-base page says the opposite on usage rights for non-Adobe products in general (F6). A hands-on trial is the only way to know; it needs a sign-up (Question for the tech lead, §7).
* **Adobe AEM Forms.** Adobe's own engine, on a server. It starts from the XDP design, not the PDF, and the IRCC files are encrypted; pulling the XDP out is a step no Adobe page describes for them. Its HTML5 forms show barcodes as non-interactive, so the barcode page would have to come from a second render to PDF and Reader Extensions, which also raises the legal point of re-extending a government form. **Unconfirmed: no counsel.** On-premise 6.5's core support ends on our own date, 28 Feb 2027 (A13).
* **PDFium built with XFA.** The open-source engine closest to Adobe's: its tree holds an XFA layout engine, a script engine, FormCalc and a PDF417 writer, and it saves incrementally. It runs only as a native library (server side, or the person's desktop), never in the browser, and its XFA interfaces are marked experimental. Untested on our forms (§4.3).
* **iText Core** in append mode does what our own writer (`prototype/p5/fill.py`) already does and is proven in Adobe (writer trial: 0 differences over 2,693 values, signatures 25 of 25). It brings nothing new for AG-7-109.

### 3.3 Sources

**How these were read (say it plainly):** this cloud session's network refuses the vendors' own hosts (adobe.com, experienceleague.adobe.com, developer.adobe.com, helpx.adobe.com, apryse.com, foxit.com, itextpdf.com, aspose.com, nutrient.io, syncfusion.com were refused by the network proxy or did not resolve). Every quote below marked **(excerpt)** is the text the web search returned **from that official page**, read 14 Dec 2026; the page itself was not opened, and no page date was visible unless one is given. They are very likely verbatim, but a person on the Mac should open each before it is quoted in a decision (Question for the tech lead, §7). pdf.js lines marked **(read)** were read in the package's own source here.

| ID | Claim | Official page (heading) | Quote | Date |
|---|---|---|---|---|
| S1 | Our engine: 2 of 18 editable, Validate and barcodes on IMM 5257 | `design/ag7109-spike-2026-12-08.md` §3, §4 | "2 of 18 open for editing; 2 more open but show nothing to edit; 14 are refused" | 8 Dec 2026 (T) |
| S2 | Our writer and the engine keep both IRCC signatures | `design/xfa-writer-trial-2026-11-13.md` | "Both signatures stay intact on every copy (25 of 25 on each side)" | 13 Nov 2026 (T) |
| O1 | pdf.js does not execute XFA scripts | `pdfjs-dist@6.5.438` `legacy/build/pdf.worker.mjs`, class `template_Script` (line 54394) and button click handling (line 51683-51686) | scripts are parsed as `StringObject`; a click script is only read by `recoverJsURL(event.script[$content])` **(read)** | 6.5.438 (T) |
| O2 | pdf.js `enableXfa` is off by default, exposed in npm | github.com/mozilla/pdf.js `src/display/api.js`; `pdfjs-dist@6.5.438` `types/src/display/api.d.ts` | "Render Xfa forms if any." / "The default value is `false`." **(read)** | v6.5.438, published 1 Nov 2026 |
| O3 | pdf.js: no plan for XFA scripts; IRCC forms an open issue | github.com/mozilla/pdf.js/issues/13611 (contributor, 21 Jul 2021); issues/15946 "Canadian immigration forms" (open since 20 Jan 2023, labels form-xfa, form-xfa-js; lists IMM 0008, 1294, 1295, 1344, 5257, 5257 SCH1, 5669, 5710) | "For now: there are no plan to implement JS stuff but it's something we likely consider in the future." **(read)** | 2021, 2023 |
| O4 | pdf.js: dynamic XFA requests closed as duplicates; save bug open | github.com/mozilla/pdf.js/issues/22737 (11 Dec 2026, closed as duplicate of #15256 "Plus button does not add a table row"); issues/19133 "XFA Fields not Saving Data Properly" (open, 29 Nov 2024) | "Currently XFA is mostly a read-only function in Firefox." **(read)** | Dec 2026 |
| O5 | PDFium XFA needs JavaScript | github.com/chromium/pdfium `README.md` ("Selecting build configuration"), the official mirror | "Also note that the XFA feature requires JavaScript." **(read)** | main, 14 Dec 2026 |
| O6 | PDFium XFA interfaces | github.com/chromium/pdfium `public/fpdf_formfill.h` | "All the XFA related interfaces are experimental." **(read)** | main |
| O7 | PDFium's tree holds XFA scripts, FormCalc, PDF417 | github.com/chromium/pdfium `fxjs/xfa/cfxjse_engine.h`, `xfa/fxfa/formcalc/cxfa_fmparser.h`, `fxbarcode/pdf417/BC_PDF417Writer.h` | files present **(read)** | main |
| O8 | Chrome ships XFA off | github.com/chromium/chromium `pdf/pdf_features.cc` | `BASE_FEATURE(kPdfXfaSupport, base::FEATURE_DISABLED_BY_DEFAULT);` **(read)** | main |
| O16 | pdf.js subform layout incomplete | github.com/mozilla/pdf.js `src/core/xfa/template.js` at tag v6.5.438, class `Subform` | "// TODO: incomplete." **(read)** | v6.5.438 |
| O9 | prebuilt PDFium with XFA, no WebAssembly XFA | github.com/bblanchon/pdfium-binaries `steps/05-configure.sh`, `README.md`; the downloaded `pdfium-v8-linux-x64` `args.gn` | `pdf_enable_xfa = $ENABLE_V8`; WebAssembly V8 "not supported"; `args.gn`: `pdf_enable_xfa = true` **(read)** | release 161.0.8206.0, 9 Dec 2026 |
| F1 | Foxit Web renders dynamic XFA | developers.foxit.com/products/changelog/9.2 ("Foxit PDF SDK Changelog v9.2") | "Web: Support for Rendering Dynamic XFA forms" **(excerpt)** | v9.2 |
| F2 | Foxit Web fills dynamic XFA | developers.foxit.com/products/changelog/10.0 | "Introduced Dynamic XFA form-fill functionality" **(excerpt)** | v10.0 |
| F3 | with scripts | foxit.com/company/press/9219.html (launch of PDF SDK for Web 10.0) | XFA forms can "fully utilize dynamic scripting capabilities" **(excerpt)** | v10.0 |
| F4 | product page | developers.foxit.com/pdf-sdk/web | "capture, present, move, process, output, update and print information associated with static and dynamic XFA forms" **(excerpt)** | not shown |
| F5 | XML export and re-import fixed | developers.foxit.com/products/changelog/11.1 | "Fixed dynamic XFA form export to XML then re-import preventing field values from writing back." **(excerpt)** | v11.1 |
| F6 | usage rights, non-Adobe products | developers.foxit.com/developer-hub/document/adobe-reader-extensions-usage-rights (Quick PDF Library knowledge base, a retired product) | "not possible for … any other non-Adobe owned product, to either create PDFs with extended usage rights or modify the extended usage rights" **(excerpt)** | not shown |
| F7 | price | no official Foxit page with a price was found; the product page (F4) offers a trial | price: **not found** (quote only, U) | — |
| A1 | PDF Services: import rejects dynamic XFA | developer.adobe.com/document-services/docs/overview/pdf-services-api/howtos/import-pdf-form-data ("Import PDF Form Data") | "Only Static XFA files are supported. Dynamic XFA format is not supported and will result in an error." **(excerpt)** | not shown |
| A2 | PDF Services: export the same | …/howtos/export-pdf-form-data ("Export PDF Form Data") | the same sentence **(excerpt)** | not shown |
| A3 | PDF Services regions | …/howtos/service-region-configuration-for-apis ("Region Configuration") | regions "ue1" (United States) and "ew1" (Europe); "All documents will be processed in the specified region." **(excerpt)** | not shown |
| A4 | PDF Services free tier | developer.adobe.com/document-services/pricing/pdf-services-api/ | "500 free Document Transactions per month … No credit card or commitment required" **(excerpt)** | not shown |
| A5 | PDF Embed API unsupported fields | developer.adobe.com/document-services/docs/overview/pdf-embed-api/howtos ("How Tos") | unsupported: "XFA forms", "digital signature fields", "barcode fields", "fields with JavaScript or calculation/validation" **(excerpt)** | not shown |
| A6 | AEM 6.5 HTML5 needs XDP | experienceleague.adobe.com/en/docs/experience-manager-65/content/forms/developer-reference/programming-aem-forms-jee/performing-service-operations-using-apis/rendering-forms-html ("Rendering Forms as HTML") | "A form design that is saved as a PDF file cannot be rendered as HTML." **(excerpt)** | not shown |
| A7 | AEM HTML5: barcodes not interactive | …/experience-manager-65/content/forms/html5-forms/faq ("FAQ for HTML5 forms") | "barcodes and signatures fields are not relevant in HTML or mobile scenarios. These fields appear as a non-interactive area." **(excerpt)** | not shown |
| A8 | AEM data import: no scripts | …/performing-service-operations-using-apis/importing-exporting-data ("Importing and Exporting Data") | "does not support form calculations, validation, or scripting" **(excerpt)** | not shown |
| A9 | AEM usage rights overwrite | …/performing-service-operations-using-apis/assigning-usage-rights ("Assigning Usage Rights") | "overwrites existing usage rights with the ones you specify" **(excerpt)** | not shown |
| A10 | AEM Barcoded Forms service | …/experience-manager-65/content/forms/use-document-services/using-barcoded-forms-service | "Dynamic forms are not supported. Interactive forms are not decoded correctly, unless they are flattened." **(excerpt)** | not shown |
| A11 | AEM Cloud HTML5 Forms status | …/experience-manager-cloud-service/content/forms/html5-forms/faqhtml5 | "The HTML5 Forms capability is offered as part of Early Access Program." **(excerpt)**; release notes 2026.6.0 list "render your existing XFA-based form templates in HTML5" as new | release 2026.6.0 |
| A12 | AEM Cloud Canada region | developer.adobe.com/experience-cloud/cloud-manager/guides/api-usage/creating-programs-and-environments | "can2 - Canada"; "the set of available regions will vary based on capacity and entitlements" **(excerpt)** | not shown |
| A13 | AEM 6.5 support end | experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-42541 ("AEM 6.5 On-premise support timelines and service pack policy") | core support ends 28 Feb 2027, extended to 28 Feb 2028; "SP26 is the last planned service pack" **(excerpt)** | not shown |
| A14 | AEM licence | helpx.adobe.com/legal/product-descriptions/aem-cloud-service.html | sized by "Form Submissions per year" and "Document Renditions per year" **(excerpt)** | not shown |
| A15 | Acrobat cannot edit XFA design | helpx.adobe.com/acrobat/desktop/troubleshoot/pdf-viewing-editing-issues/cannot-edit-xfa-forms.html | Acrobat Pro "does not support direct editing" **(excerpt)** | not shown |
| A16 | Dynamic XFA needs Reader | helpx.adobe.com/experience-manager/using/pdf_forms_and_documents.html | dynamic XFA PDFs "render on the client in Adobe Reader" **(excerpt)** | not shown |
| A17 | Acrobat Sign | helpx.adobe.com/sign/web/kb/does-adobe-sign-support-xfa-pdf-adobe-sign.html | "supports Static XFA PDF but does not support Dynamic XFA PDF" **(excerpt)** | not shown |
| I1 | iText Core fills XFA data | kb.itextpdf.com/itext/how-to-fill-out-a-pdf-file-programmatically-dynami | "Using fillXfaForm() with just the data is sufficient" **(excerpt)** | not shown |
| I2 | iText keeps rights in append mode | kb.itextpdf.com/itext/how-to-fill-xfa-form-using-itext-without-breaking- | "Fill out the form in append mode. This will result in a bigger file size, but Reader enabling will be preserved." **(excerpt)** | not shown |
| I3 | iText cannot create Reader rights | kb.itextpdf.com/itext/can-i-create-a-reader-enabled-pdf-using-itext | "iText, nor any other non-Adobe software, doesn't have access to Adobe's private key" **(excerpt)** | not shown |
| I4 | pdfXFA flattens | itextpdf.com/products/flatten-pdf-pdfxfa | "allows you to flatten dynamic XFA forms to static PDF" **(excerpt)** | not shown |
| I5 | pdfXFA runs scripts when flattening | kb.itextpdf.com/itext/flatten-xfa-using-pdfxfa | "pdfXFA can execute JavaScript inside XFA forms when flattening" **(excerpt)** | latest release 5.0.8 |
| I6 | iText licence | itextpdf.com/how-buy/legal/copyright-intellectual-property | "Apryse Group NV makes the iText product available under … the Affero General Public License (AGPL) or through a Commercial License" **(excerpt)** | not shown |
| I7 | iText pricing | itextpdf.com/how-buy/commercial/volume-based-license | "pricing for this license is based on the specific volume of PDFs that your company processes" **(excerpt)** | not shown |
| P1 | Apryse XFA | docs.apryse.com/core/faq/xfa-lifecycle-support/ ("Does the Apryse SDK support XFA/LifeCycle PDF forms?") | "PDFNet SDK currently offers very limited support for XFA (i.e. Adobe LiveCycle) forms." **(excerpt)** | not shown |
| P2 | Apryse dynamic XFA | support.apryse.com/…/35000251570-unsupported-livecycle-dynamic-xfa-forms | title: "Unsupported: LiveCycle Dynamic XFA forms" **(excerpt)** | not shown |
| P3 | Apryse rights on re-save | community.apryse.com/t/remove-usage-rights-in-reader-with-pdfnet/685 (staff answer, forum) | "'enable rights' will be removed whenever you re-save a 'rights-enabled' file using PDFNet SDK or any other third party PDF" **(excerpt)** | not shown |
| P4 | Apryse price | apryse.com/pricing | packages from "$1,500" **(excerpt)** | not shown |
| AS1 | Aspose dynamic XFA | forum.aspose.com/t/plans-to-support-flattening-dynamic-xfa-pdfs/330315 (staff answer, forum) | "currently there's no plans for dynamic XFA engine support" **(excerpt)** | not shown |
| AS2 | Aspose XFA to AcroForm | docs.aspose.com/pdf/net/xfa-forms/ ("Working with XFA Forms") | `document.Form.Type = FormType.Standard` **(excerpt)** | not shown |
| AS3 | Aspose scripts | forum.aspose.com/t/xfa-initialize-javascript-events-do-not-fire-after-save/314822 (forum) | title: "XFA initialize JavaScript events do not fire after Save" **(excerpt)** | not shown |
| AS4 | Aspose price | purchase.aspose.com/pricing/pdf/net/ | Developer Small Business US$1,199 … Site OEM US$16,786 **(excerpt)** | not shown |
| AS5 | Aspose evaluation | docs.aspose.com/pdf/cpp/licensing/ | watermark "Evaluation Only. Created with Aspose.PDF." **(excerpt)** | not shown |
| D1 | FormVu converts XFA to HTML5 | idrsolutions.com/docs/formvu/faqs/which-pdf-files-does-formvu-support | "allows the conversion of PDF files containing AcroForm or XFA forms to HTML5" **(excerpt)** | not shown |
| D2 | FormVu dynamic XFA | idrsolutions.com/docs/faq/what-pdf-features-are-supported | "Display Dynamic XFA - Supported (FormVu only)" **(excerpt)** | not shown |
| D3 | FormVu JavaScript partial | idrsolutions.com/docs/formvu/tutorials/enabling-pdf-javascript | "not able to emulate all methods" **(excerpt)** | not shown |
| D4 | FormVu price | idrsolutions.com/formvu/pricing | Cloud API $1,800/month; Self-Hosted Server $20,000/year **(excerpt)** | not shown |
| D5 | APDFL needs Forms Extension | kb.datalogics.com/article/…-138.html | "to process dynamic XFA documents with APDFL, you will need the optional PDF Forms Extension add-on" **(excerpt)** | not shown |
| D6 | Forms Extension flattens | datalogics.com/pdf-form-functions | "Flattening a dynamic XFA form correctly requires the SDK to first run the full XFA rendering pass" **(excerpt)** | not shown |
| D7 | price | same page | from $1,999 a year with APDFL **(excerpt)** | not shown |
| N1 | Nutrient | nutrient.io/guides/web/forms/ | "XFA forms aren't supported; convert them to AcroForms first" **(excerpt)** | not shown |
| N2 | GdPicture | gdpicture.com/guides/gdpicture/GdPicture.NET.14~GdPicture14.GdPicturePDF~RemoveXFAFormFieldsData.html | "For purely XFA files, this method will lead to loss of the document contents" **(excerpt)** | GdPicture.NET 14 |
| X1 | Syncfusion viewer | help.syncfusion.com/document-processing/pdf/pdf-viewer/maui/form-filling-overview | "PDF documents that contain an XFA form cannot be loaded in the PDF Viewer" **(excerpt)** | not shown |
| X2 | Syncfusion rights | syncfusion.com/forums/174709 (staff answer, forum) | "not preserving Adobe Usage rights (UR3) during the XFA form filling process instead we removed this permission" **(excerpt)** | not shown |
| X3 | Qoppa | kbdeveloper.qoppa.com/tag/xfa/ | "Dynamic LiveCycle Forms can not be rendered in any of Qoppa's libraries and components" **(excerpt)** | not shown |
| X4 | PDFlib | pdflib.com PLOP 5.5 manual | "You cannot process dynamic XFA forms since these are not genuine PDF documents" **(excerpt)** | v5.5 |
| X5 | Accusoft | help.accusoft.com/ImageGear/v26.6/xfa-support.html | "does not support rendering of dynamic XFA content" **(excerpt)** | v26.6 |
| X6 | ComPDFKit, LEADTOOLS | their Web SDK docs | dynamic XFA in a browser: not found | — |

### 3.4 Open-source report

Read 14 Dec 2026 on the projects' official GitHub repositories and the npm registry (their own sites were refused by the network; items read only as a search excerpt say so).

| ID | Project | What it does with dynamic XFA | Source, quote |
|---|---|---|---|
| O10 | Apache PDFBox | raw XML only; no rendering | `PDAcroForm.java` (github.com/apache/pdfbox): "for dynamic XFA forms there is no flatten as this would mean to do a rendering from the XFA content into a static PDF" **(read)** |
| O11 | poppler, Okular, Evince | not supported | Okular `part/part.cpp`: "This document has XFA forms, which are currently <b>unsupported</b>." **(read)**; poppler issue 1481, Canadian federal forms stuck at "Please wait..." **(excerpt)** |
| O12 | LibreOffice | its bundled PDFium is built without XFA | `external/pdfium/Library_pdfium.mk`: "javascript, build with pdf_enable_v8 disabled." **(read)** |
| O13 | qpdf 12.4.3, MuPDF, Ghostscript | carry XFA through or read it for signature locks; no layout, no scripts | qpdf manual: no XFA mention; MuPDF `source/pdf/pdf-form.c` reads XFA only for locked fields **(read)** |
| O14 | npm `@quorbe/xfa.js` 0.4.1 (MIT, Jun 2026) | its own renderer; scripts "Planned"; writes data through `pdf-lib` with `ignoreEncryption`, a full rewrite (would very likely break IRCC's signatures; not tested) | npm `dist/scripting/index.d.ts`: "Scripting module (Phase 3 — planned)." **(read)** |
| O15 | npm `@patrickdk77/xfa-flatten` 0.2.0 (MIT, Nov 2026) | flattens, built on pdf.js | README: "Scripts never run." **(read)** (flattening is ruled out) |

**What the open-source picture says:** pdf.js is the only open-source engine that lays out dynamic XFA **in a browser**, and it will not run scripts (its own contributors, O3). PDFium is the only open-source engine with **scripts, FormCalc and PDF417** in its tree, and it runs **only on a server**. No open-source tool does both in one place.

## 4. Hands-on (free tiers only, blank IMM 5257, Sample values)

### 4.1 pdf.js 6.5.438 (Apache-2.0, npm `pdfjs-dist`), measured 14 Dec 2026

Re-run: `node design/xfa-engine-survey-2026-12-14/pdfjs-probe.mjs <pdfjs-dist dir> <forms dir> <out dir>` and `pdfjs-roundtrip.mjs`, then `python3 -I savecheck.py <p1 dir> <saved> <blank> Name=VALUE …` (exit codes below). Node 22.23.5, cloud lane, no browser (the layout tree pdf.js hands its viewer, counted).

**Reach on the 18 Paper editions** (the spike's list; four more files in the folder, IMM 0008 Schedule 4, IMM 5406, IMM 5669, IMM 5782, also open: 13, 98, 320 and 67 boxes):

| # | Edition | Kind (pdf.js) | Pages | Boxes laid out | of which buttons | Our engine (spike §4) |
|---|---|---|---|---|---|---|
| 1 | IMM 5257 | dynamic | 5 | 263 | 5 | editable |
| 2 | IMM 1295 | dynamic | 5 | 257 | 5 | editable |
| 3 | IMM 5645 | static | 2 | 145 | 6 | opens, nothing to edit |
| 4 | IRM 0002 | static | 1 | 23 | 3 | opens, nothing to edit |
| 5 | IMM 0008 | dynamic | 6 | 245 | 7 | refused (repeating section) |
| 6 | IMM 0008 DEP | dynamic | 3 | 81 | 1 | refused (script parse) |
| 7 | IMM 1294 | dynamic | 5 | 266 | 5 | refused (picture "zero") |
| 8 | IMM 1344 | dynamic | 7 | 276 | 4 | refused (FormCalc) |
| 9 | IMM 5257 SCH1 | dynamic | 3 | 203 | 27 | refused (explicit bind) |
| 10 | IMM 5409 | static | 1 | 49 | 9 | refused (FormCalc) |
| 11 | IMM 5475 | dynamic | 2 | 35 | 7 | refused (picture "A") |
| 12 | IMM 5476 | static | 4 | 76 | 13 | refused (picture "A") |
| 13 | IMM 5532 | dynamic | 8 | 341 | 0 | refused (global bind) |
| 14 | IMM 5562 | dynamic | 3 | 79 | 16 | refused (repeating section) |
| 15 | IMM 5604 | static | 1 | 29 | 10 | refused (script parse) |
| 16 | IMM 5646 | dynamic | 3 | 184 | 14 | refused (repeating section) |
| 17 | IMM 5707 | dynamic | 3 | 98 | 16 | refused (repeating section) |
| 18 | IMM 5710 | dynamic | 5 | 259 | 5 | refused (picture "X") |

**18 of 18 open with boxes to type into**: 13 dynamic through pdf.js's own XFA layout, 5 static through their plain form fields (pdf.js then shows the PDF's page drawing, not XFA). Probe exit 0 (since the follow-up, the probe exits 1 when any form fails to open or shows no box, so exit 0 proves the reach). **Not measured:** whether the layout matches Adobe's page for page, and how it looks in a real browser. pdf.js counts more boxes on IMM 5257 than our engine (263 against 194); the two count differently, and the reason was not traced.

**Edit and save, IMM 5257** (`pdfjs-roundtrip.mjs`, exit 0; `savecheck.py`, exit 0): three boxes typed (FamilyName SAMPLE, GivenName TESTER, UCI 0000000000), saved in 1.1-1.2 s (1,365,471 → 1,452,954 bytes), re-opened with the three values. Outside pdf.js: **DocMDP verified, UR3 verified**, the blank's bytes kept at the start (an incremental update), the XFA template unchanged, the three values in the form's data, poppler 0 errors.

**What it cannot do (read in its source, O1):** run the form's scripts. So: no Validate button, no barcode page, no form message boxes, no calculated boxes, no "add a row" in repeating sections, no show-hide of sections by answers (IRCC's forms hide and show whole sections on answers). It shows the form as first laid out.

### 4.2 Aspose.PDF for Python 26.11.0, evaluation mode (no key)

**Not run: blocked after 3 tries.** The package installs from PyPI, but its bundled .NET runtime cannot start here: first "Couldn't find a valid ICU package installed on the system", then with `CLR_ICU_VERSION_OVERRIDE=74` "No usable version of libssl was found", then with `CLR_OPENSSL_VERSION_OVERRIDE=3` "Cannot get required symbol ERR_put_error from libssl" (it needs OpenSSL 1.1; this machine has 3). Its Node package is not on npm (404). Aspose states no dynamic XFA engine (AS1), so the trial would only have measured whether its save keeps IRCC's signatures; the script is kept (`aspose-probe.py`) for a machine with OpenSSL 1.1.

### 4.3 PDFium built with XFA (`pdfium-v8-linux-x64`, release 161.0.8206.0)

**Not run.** The prebuilt binary downloaded from its official GitHub release (its `args.gn` reads `pdf_enable_xfa = true`), but running a downloaded native library was refused by this session's safety check. It is not worked around. It is a server-side candidate: a run on the Mac or with the tech lead's approval would load the 18 editions, press IMM 5257's Validate and check the saved copy with `savecheck.py` (§7, question 4).

### 4.4 Not tried, and why

* **Foxit PDF SDK for Web, Apryse, iText pdfXFA, Nutrient, FormVu:** a trial needs a sign-up or a key: the founder's call (§7).
* **Adobe PDF Services API:** free tier needs an Adobe developer account; its own docs refuse dynamic XFA (A1), so there is nothing to trial.
* **AEM Forms:** enterprise contract; no free tier.

## 5. Part 3: build, buy or extend our engine

Written against the census of lane B170j-0 at `claude/cool-ptolemy-0u00w3` head `ab924e69ac`, re-checked at head `503339d959` (its review round 1: the total stays about 31.5 lane-days, its range narrows to 28.5-34.5 by the per-class ranges; the binds fix also covers the `$.` shortcut, still 3 lane-days; nothing here changes but option A's range, now 41.5-47.5) (`design/xfa-feature-census-2026-12-14.md`, draft PR expat-ready/xpatready#7034; its fresh review still pending). If the census changes before it merges, this section is re-checked against it. Its yardstick (census §6): a candidate must cover canonical rows 4 (flowed layout), 6 (repeating sections), 9 (binds), 10 (pictures), 14 (JavaScript) and 15 (FormCalc) on the 18 editions, keep row 17 (signatures and rights), and work in the browser.

### 5.1 Each candidate against the census

| Canonical row (census §4) | Editions | Our engine today | pdf.js 6.5.438 | Foxit PDF SDK for Web | PDFium with XFA | AEM Forms |
|---|---|---|---|---|---|---|
| 4 Flowed layout (`lr-tb`, colSpan, overflow) | 15 | **no** | partly (T): the 10 dynamic flowed editions open with boxes; the 5 static ones show plain form fields, not XFA layout; parity with Adobe not checked | claimed (U) | claimed in tree (U) | yes, from the XDP (U) |
| 6 Repeating sections, instance manager | 6 | **no** | initial count only; no add or remove row (needs scripts, O4) | claimed: scripting (U) | in tree (U) | yes (U) |
| 9 Binds (dataRef, global) | 2 | **no** | not tested | not stated | in tree (U) | yes (U) |
| 10 Pictures (A, X, literals, YYYY-MM, zero) | 6 | **no** | not tested (no scripts, so no validation of patterns) | not stated | in tree (U) | yes (U) |
| 14 JavaScript (4,951 viewer scripts) | 18 | yes but 9 scripts | **no** (O1) | claimed (U) | yes, V8 (U) | yes with limits (A6) |
| 15 FormCalc (`sum`, `if`) | 2 | **no** for 6 scripts | **no** (parse only) | not stated | yes (U) | yes (U) |
| 17 Signatures and rights kept after save | 18 | **yes** (T, IMM 5257) | **yes** (T, IMM 5257) | **doubtful**: Foxit's own KB (F6) | not stated | re-applies rights (A9); legal point, Unconfirmed: no counsel |
| Barcode page (row 7 view gap; IRCC Paper route) | 6 with PDF417 | payload yes (T), drawing a placeholder | **no** | not stated | PDF417 writer in tree (U) | **no** in HTML5 (A7) |
| In the browser | — | yes (Web Worker) | yes | yes | **no** (server only, O8, O9) | as HTML5 from a server |
| Canada | — | ours | device | device | ours | 6.5 self-hosted; Cloud "can2" by entitlement |
| Cost | — | US$0 | US$0 | quote (unknown) | US$0 | enterprise contract |

Only our engine has proven rows 14 and 17 and the barcode payload **on our forms**. Every other "yes" for the hard rows is a vendor's or a source tree's word.

### 5.2 The options, sized

Lane-days as in the spike (one builder lane's working day, with tests, reviewer and verify). **All estimated, not measured.** The app rows (view, edit, check form, approve and download, edit record) are the spike's 13 lane-days (spike §5); they are needed whatever the engine, and grow a little for 18 editions (the Add row and Remove row controls are in the census's `occur` size already).

| Option | What it is | Covers the census? | Lane-days | Cost | Main risks | 28 Feb 2027 |
|---|---|---|---|---|---|---|
| **A. Extend our engine** (recommended) | close the census's 6 hard classes and 3 soft or view gaps in `packages/xfa-engine`, in its order (census §5, Table G); the app rows on top | yes by construction: §4 is its gap list; every fix fail-closed | **about 44.5** (41.5-47.5): census 31.5 (28.5-34.5) + app rows 13 | US$0 | flowed layout and repeating sections are two thirds of it and are estimates; layout parity with Adobe needs the Mac per family; UR3 after added instances, Unconfirmed: no counsel | **holds for 18 of 18 on two or three lanes in parallel from 15 Dec** (§5.3); holds for IMM 5257 and IMM 1295 on one lane (spike §6) |
| **B. Buy Foxit PDF SDK for Web** | Foxit's browser engine draws and edits; our engine stays for the server-side check and barcode payload, or is retired | unknown: every hard row is a claim (U); row 17 doubtful | trial 2 + integration about 8 + app rows about 9 (op log, approve, audit do not change) = **about 19, only if the trial passes every row** | unknown (quote); founder's money | the trial needs a sign-up (§7 q1); Foxit's own KB says non-Adobe saves cannot keep usage rights (F6); a second engine beside ours is the duplication the founder asked to avoid; vendor lock | **unknown until the trial**; procurement time unknown |
| **C. Buy AEM Forms** | Adobe's server renders HTML5 from each form's XDP; Reader Extensions re-applies rights | partly: no barcode in HTML5 (A7); needs the XDP out of IRCC's encrypted PDF, which no Adobe page describes | not sized (an enterprise integration, months) | enterprise contract | on-premise 6.5 core support ends 28 Feb 2027 (A13); re-extending a government form, Unconfirmed: no counsel | **does not hold** |
| **D. Build a new engine** | a fresh engine (or one on PDFium) | would have to re-do rows 1-3, 5, 7, 8, 11-14, 16, 17 that ours already passes | far more than A | US$0 or server costs | the reuse rule; PDFium is server-only, so no in-browser edit | **does not hold** |
| **E. Extend ours with pdf.js's layout** | port pdf.js's `lr-tb` layout code into our engine for row 4 | row 4 only | perhaps 1-2 lane-days off A's 9 for flow, not measured; adds code under Apache-2.0 (a STANDARDS §1 gate entry, attribution) | US$0 | pdf.js's own layout is marked "// TODO: incomplete" for subforms (O16); two layout styles in one engine | same as A |

### 5.3 Recommendation: A, extend our engine, with one time-boxed check of B

**Extend our engine** (`packages/xfa-engine`) to the census's canonical set, in its order. It is the only option proven on our forms on the rows that matter most to IRCC (the form's own Validate, the barcode payload, both signatures kept); it needs no new tool, account, contract or data leaving our stack, so **no STANDARDS §1 gate entry is needed**; and it gives the founder's "one holistic, non-duplicative, canonical" engine, since census §6 shows the 18 editions are two families that one engine covers. Use pdf.js's layout (Apache-2.0) **as a reading reference** for flowed layout, not as code we copy (copying would need its own §1 entry; option E).

**Plan and the 28 Feb verdict** (from 15 Dec: 75 calendar days):
* Lane 1, the app rows (spike §5): view 3, edit 5, check form 1.5, approve and download 2, edit record 1.5 = 13.
* Lane 2, the engine's small classes then flowed layout: ES3 1.5, pictures 2, FormCalc 2.5, binds 3, then flow 9 = 18.
* Lane 3, repeating sections 10 (after binds for IMM 5257 SCH1 and IMM 5532), then soft host calls 1.5 and view gaps 2 = 13.5.
* **Three lanes:** the longest lane is 18 lane-days; with review rounds, qa and one slip (about +40%) about 25 working days, so from 15 Dec done by **mid to late January**, leaving February for the per-family Adobe check and its fixes.
* **Two lanes** also fit (the census says "two or three"): lane 1 the small classes, flowed layout, soft host calls and view gaps (1.5 + 2 + 2.5 + 3 + 9 + 1.5 + 2 = 21.5); lane 2 the app rows then repeating sections (13 + 10 = 23). 23 × 1.4 is about 32 working days, so from 15 Dec done by **the end of January or early February** (counting weekdays), with about 4 weeks for the Adobe checks and anything they find. **Three lanes are recommended** for that margin; two are the minimum.
* **Verdict: 28 Feb 2027 holds for all 18 Paper editions on two or three lanes in parallel starting 15 Dec, if** (1) the Mac line passes on the browser-edited copy (spike §3.3; L3 for every option); (2) Adobe's own rendering of one form per family (census §6) is put side by side with ours before the flow and occur rows are called done; (3) UR3 after added instances is checked on the Mac (census §7), **Unconfirmed: no counsel** whether such a copy may be filed; (4) B170h (in-app Validate counting for filing) stays out unless the founder rules with counsel, **Unconfirmed: no counsel**. A later start moves the end by the same number of working days: starting in early January, three lanes end about early February and two about mid-February. **On one lane it does not hold** (about 44.5 lane-days in series). Either way, **IMM 5257 and IMM 1295 hold** (spike §6).

**The time-boxed check of B:** if the founder signs up for Foxit's free trial (§7 q1), this lane runs it for at most 2 lane-days against census §4 and Table E, on blank forms with Sample values, by 31 Dec. Only if Foxit passes rows 4, 6, 14 and 17 (signatures still verified after its save), and builds IRCC's barcode page, does B come back to the tech lead, then with this gate entry for STANDARDS §1:

> **Gate entry (draft, only if the Foxit trial passes):** *Problem:* AG-7-109 needs IRCC's dynamic XFA forms drawn and edited in the browser on all 18 Paper editions; our engine covers 2 today. *Options:* extend our engine (about 31.5 lane-days, census §5), Foxit PDF SDK for Web, AEM Forms, pdf.js, PDFium (this survey). *Integration and upkeep:* a WebAssembly viewer in the web app, its licence key handling, an adapter beside `engine/xfa/index.ts`; upgrades with Foxit's releases. *Data and licence:* runs in the person's browser (no data leaves the device); commercial licence by quote. *Reconsider when:* the trial or a later release fails a census row, or the price changes.

Not recommended: C (no barcode, ends on our date, legal point), D (rebuilds what works).

## 6. The Mac line, step by step (for the founder; tech lead's answer to question 3, 14 Dec)

The one number every option needs (line L3): does Adobe Reader accept a copy saved in a browser? About 10 minutes on the Mac, Sample values only, nothing sent anywhere.

1. On the Mac, in the main copy at `main` after this page merges: `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/design/xfa-engine-survey-2026-12-14/run.sh ~/xfa-survey`. Every line should end `exit 0`. It writes `~/xfa-survey/out/pdfjs-5257.pdf` (blank IMM 5257 with three Sample values typed by pdf.js).
2. `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/design/ag7109-spike-2026-12-08/run.sh ~/ag7109` (the spike's harness; needs the Mac's Node, Playwright and the `.tools` Python as `python3`). It writes `~/ag7109/out/rt-edited.pdf` (IMM 5257 filled by our writer and edited by our engine in a browser).
3. Open each file in Adobe Acrobat Reader (version 10 or higher). For each, note:
   * any yellow bar or message saying the document "enabled extended features" and "has been changed" (expected: none);
   * the values: `pdfjs-5257.pdf` shows family name SAMPLE, given name TESTER, UCI 0000000000; `rt-edited.pdf` shows place of birth MUMBAI, spouse given name FATHERB, spouse passport Z7654322;
   * press the form's own **Validate** button once. Expected: `rt-edited.pdf` says "Validation completed successfully"; `pdfjs-5257.pdf` (mostly blank) lists the missing required boxes, which is the right answer for a blank form: what matters is that Validate runs.
4. Close without saving (or save as a new file kept on the Mac). Post one line per file on the PR, for example: "Mac line, Reader <version>: pdfjs-5257.pdf warning none|shown, values yes|no, Validate ran yes|no; rt-edited.pdf warning none|shown, values yes|no, Validate passed yes|no".

What it decides: **warning none** on both means a browser save keeps IRCC's form fileable by Adobe (L3 Yes for our engine and pdf.js). **Warning shown** means a browser-saved copy cannot be the filed copy; the spike's fallback then applies (re-fill from the edited values with our own writer, proven in Adobe, about +2 lane-days).

## 7. Questions for the tech lead

**Answered by the tech lead (Lead 10), 14 Dec 10:2x IST, on #7038:** Q5 (below) handles are allowed inside a cited source URL, never in prose; Q3 first, to the founder with the steps in §6; Q2 the founder's call (P-387), recommended yes for this lane only; Q4 the founder's call (P-892), on the Mac; Q1 the founder's (P-551), decided after Q3. Questions 1-4 go to the founder through the desk.


1. **Foxit trial (founder):** Foxit PDF SDK for Web is the one paid tool that claims dynamic XFA with scripts in the browser. A 30-day trial needs a sign-up and gives a licence key. Recommendation: the founder signs up; this lane runs the trial on blank IMM 5257 and IMM 0008 with Sample values (the IMM 5257 round trip of the spike, and the 18-edition reach table), US$0.
2. **Verified quotes:** vendor hosts are refused by this session's network. Recommendation: either allow adobe.com, experienceleague.adobe.com, developer.adobe.com, helpx.adobe.com, foxit.com, developers.foxit.com, itextpdf.com and kb.itextpdf.com for this lane, or a person on the Mac opens the pages for the rows the decision rests on (A1, A5, A6, A7, A13, F1-F6, I2).
3. **The Mac line** (as in the spike): Adobe Reader 10+ re-opening a browser-saved IMM 5257 (ours and pdf.js's). It is the one number L3 needs for every row.
4. **PDFium with XFA, hands-on:** running the prebuilt open-source library (BSD-3, US$0) was refused by this session's safety check. Recommendation: allow it for this lane (or run it on the Mac); it is the only free engine whose tree holds IRCC's three hard parts (scripts, FormCalc, PDF417), on a server.
