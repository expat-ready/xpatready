# XFA-ENGINE-SURVEY harness only (not app code). Aspose.PDF for Python, evaluation mode (no licence key), on blank IMM 5257.
# <venv>/bin/python -I aspose-probe.py <imm5257e.pdf> <out dir>   prints one JSON line; Sample values only (made-up, never submit)
import sys, json, time
import aspose.pdf as ap
src, out = sys.argv[1], sys.argv[2]
r = {"aspose_version": getattr(ap, "__version__", None) or str(ap.BuildVersionInfo.ASSEMBLY_VERSION) if hasattr(ap, "BuildVersionInfo") else None}
t = time.time()
try:
    doc = ap.Document(src)
    r["pages"] = len(doc.pages); r["form_type"] = str(doc.form.type); r["has_xfa"] = doc.form.has_xfa
    names = list(doc.form.xfa.field_names) if doc.form.has_xfa else []
    r["xfa_fields"] = len(names)
    want = {n: v for n, v in [(n, "SAMPLE") for n in names if n.endswith("FamilyName[0]")][:1]}
    for n, v in want.items(): doc.form.xfa[n] = v
    r["set"] = list(want)
    doc.save(f"{out}/aspose-5257-filled.pdf"); r["saved_filled"] = True
except Exception as e:
    r["error_fill"] = str(e)[:300]
try:
    doc2 = ap.Document(src)
    doc2.form.type = ap.forms.FormType.STANDARD
    doc2.save(f"{out}/aspose-5257-acroform.pdf"); r["saved_converted"] = True
except Exception as e:
    r["error_convert"] = str(e)[:300]
r["seconds"] = round(time.time() - t, 1)
print(json.dumps(r))
