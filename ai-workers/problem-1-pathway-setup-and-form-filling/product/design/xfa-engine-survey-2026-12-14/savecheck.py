# XFA-ENGINE-SURVEY harness only (not app code). What a tool's saved copy of an IRCC form kept.
# python3 -I savecheck.py <p1 dir> <saved.pdf> <blank.pdf> [Name=VALUE ...]   prints one JSON line; exit 0 when
# both IRCC signatures verify, the blank's bytes are kept at the start, the XFA template is unchanged and every Name=VALUE is in the datasets.
import sys, json, tempfile, xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import e5_roundtrip as E
new, base = Path(sys.argv[2]).read_bytes(), Path(sys.argv[3]).read_bytes()
want = dict(a.split("=", 1) for a in sys.argv[4:])
tmp = Path(tempfile.mkdtemp())
sigs = {k: E.verify_sig(new, br, tmp) for k, br in E.signatures(new).items()}
r_new, r_base = E.open_reader(new), E.open_reader(base)
out = {"file": Path(sys.argv[2]).name, "signatures": sigs, "base_bytes_kept": new.startswith(base),
       "has_xfa": "/XFA" in r_new.trailer["/Root"].get("/AcroForm", {})}
if out["has_xfa"]:
    xs, xb = E.xfa_streams(r_new), E.xfa_streams(r_base)
    out["template_unchanged"] = xs["template"].get_object().get_data() == xb["template"].get_object().get_data()
    ds = ET.fromstring(xs["datasets"].get_object().get_data())
    vals = {}
    for p, v in E.leaves(E.data_root(ds)):
        vals.setdefault(p.split(".")[-1].split("[")[0], []).append(v)
    # a name can sit in several places (applicant and spouse): the wanted value must be in one of them
    out["values"] = {k: (v if v in vals.get(k, []) else vals.get(k)) for k, v in want.items()}
else:
    out["template_unchanged"], out["values"] = False, {}
out["poppler"] = E.poppler_check(sys.argv[2])
ok = sigs and all(v == "verified" for v in sigs.values()) and out["base_bytes_kept"] and out["template_unchanged"] \
     and all(out["values"].get(k) == v for k, v in want.items())
out["ok"] = bool(ok); print(json.dumps(out)); sys.exit(0 if ok else 1)
