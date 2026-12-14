"""XFA feature census of the 18 Paper editions (B170j-0, AG-7-109). Read-only analysis; not app code.

Usage (run.sh calls these in order; python3 -I):
  census.py extract <forms dir> <work dir>          the XFA packets of each edition, plus PDF-level facts (pypdf)
  census.py report  <work dir> <out json> <out md>  counts every feature (lxml), parses every FormCalc script
                                                    (formcalc.py), merges the engine probe (probe.mjs) and writes the
                                                    census JSON and the generated tables
  census.py check   <out md> <doc>                  exit 1 when the doc's generated block differs from <out md>
"""
import collections
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import formcalc  # noqa: E402

# The 18 Paper editions, in the order of the AG7109-0 spike's table (design/ag7109-spike-2026-12-08/run.sh step 6).
EDITIONS = [
    ("imm5257e", "IMM 5257"), ("imm1295e", "IMM 1295"), ("imm5645e", "IMM 5645"), ("irm0002e", "IRM 0002"),
    ("imm0008e", "IMM 0008"), ("imm0008depe", "IMM 0008 DEP"), ("imm1294e", "IMM 1294"), ("imm1344e", "IMM 1344"),
    ("imm5257_1e", "IMM 5257 SCH1"), ("imm5409e", "IMM 5409"), ("imm5475e", "IMM 5475"), ("imm5476e", "IMM 5476"),
    ("imm5532e", "IMM 5532"), ("imm5562e", "IMM 5562"), ("imm5604e", "IMM 5604"), ("imm5646e", "IMM 5646"),
    ("imm5707e", "IMM 5707"), ("imm5710e", "IMM 5710"),
]
# The spike's recorded answer per edition (design/ag7109-spike-2026-12-08.md §4): opened for editing / opened, nothing to edit / refused.
SPIKE = {
    "imm5257e": "edits", "imm1295e": "edits", "imm5645e": "opens, 0 boxes", "irm0002e": "opens, 0 boxes",
}

# The spike's first refusal per refused edition (design/ag7109-spike-2026-12-08.md §4, table). The census must find each one
# among its own findings for that edition (`spike_check`), or the run fails: a census that misses a known refusal is wrong.
SPIKE_FIRST = {
    "imm5645e": ("flow", 'layout="lr-tb"'), "irm0002e": ("flow", 'layout="lr-tb"'),
    "imm0008e": ("occur", 'min="0"'), "imm0008depe": ("es3", "#variables.LOV"),
    "imm1294e": ("picture", 'category "zero"'), "imm1344e": ("formcalc", "barcodeValues.TextField1"),
    "imm5257_1e": ("bind", "explicit bind ref"), "imm5409e": ("formcalc", "YesNoSum"),
    "imm5475e": ("picture", '"A9 9AA"'), "imm5476e": ("picture", '"A9A 9A9"'), "imm5532e": ("bind", 'match="global"'),
    "imm5562e": ("occur", 'max="-1"'), "imm5604e": ("es3", "validEntry"), "imm5646e": ("occur", 'min="2"'),
    "imm5707e": ("occur", 'max="-1"'), "imm5710e": ("picture", '"X9X9X9"'),
}

GEN_BEGIN = "<!-- census:generated:begin (census.py report; do not edit by hand) -->"
GEN_END = "<!-- census:generated:end -->"


# --------------------------------------------------------------------------------------------- extract
def extract(forms, work):
    import logging
    import pypdf
    logging.getLogger("pypdf").setLevel(logging.ERROR)  # signature strings decrypt with padding notes; not ours to fix
    for ed, _ in EDITIONS:
        path = os.path.join(forms, ed + ".pdf")
        raw = open(path, "rb").read()
        r = pypdf.PdfReader(path)
        root = r.trailer["/Root"]
        af = root["/AcroForm"].get_object()
        x = list(af["/XFA"])
        os.makedirs(os.path.join(work, ed), exist_ok=True)
        packets = []
        for i in range(0, len(x), 2):
            name = str(x[i])
            safe = re.sub(r"[^A-Za-z0-9]+", "_", name).strip("_") or "packet"
            open(os.path.join(work, ed, safe + ".xml"), "wb").write(x[i + 1].get_object().get_data())
            packets.append(name)
        perms = root.get("/Perms")
        perms = perms.get_object() if perms is not None else {}
        ur3 = {}
        if "/UR3" in perms:
            sig = perms["/UR3"].get_object()
            for ref in sig.get("/Reference", []):
                tp = ref.get_object().get("/TransformParams", {})
                for k in ("/Document", "/Form", "/Signature", "/Annots", "/EF", "/FormEx"):
                    if k in tp:
                        ur3[k.strip("/")] = [str(v).strip("/") for v in tp[k]]
        docmdp_p = None
        if "/DocMDP" in perms:
            for ref in perms["/DocMDP"].get_object().get("/Reference", []):
                tp = ref.get_object().get("/TransformParams", {})
                if "/P" in tp:
                    docmdp_p = int(tp["/P"])
        sig_fields = widgets = 0
        for f in af.get("/Fields", []) or []:
            stack = [f.get_object()]
            while stack:
                n = stack.pop()
                if "/Kids" in n:
                    stack.extend(k.get_object() for k in n["/Kids"])
                if n.get("/FT") == "/Sig":
                    sig_fields += 1
                if n.get("/Subtype") == "/Widget":
                    widgets += 1
        meta = {
            "file": ed + ".pdf", "sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw),
            "encrypted": r.is_encrypted, "pdf_pages": len(r.pages), "packets": packets,
            "dynamic": bool(root.get("/NeedsRendering")), "perms": sorted(k.strip("/") for k in perms.keys()),
            "ur3_rights": ur3, "docmdp_p": docmdp_p, "acro_sig_fields": sig_fields, "acro_widgets": widgets,
            "sigflags": int(af.get("/SigFlags", 0)),
        }
        json.dump(meta, open(os.path.join(work, ed, "meta.json"), "w"), indent=1)
        print(f"{ed}: {len(raw)} bytes, {len(packets)} packets, {'dynamic' if meta['dynamic'] else 'static'}, perms {meta['perms']}")


# --------------------------------------------------------------------------------------------- count
def local(e):
    t = e.tag
    return t.split("}", 1)[1] if isinstance(t, str) and "}" in t else t


def count_template(path):
    from lxml import etree
    tree = etree.parse(path, etree.XMLParser(huge_tree=True, resolve_entities=False, no_network=True))
    c = collections.Counter()
    sets = collections.defaultdict(collections.Counter)
    occurs = []
    for e in tree.iter():
        if not isinstance(e.tag, str):
            continue
        n = local(e)
        c["el:" + n] += 1
        par = e.getparent()
        pn = local(par) if par is not None else ""
        if n in ("subform", "exclGroup") or (n == "area"):
            sets["layout"][(e.get("layout") or "position") if n != "area" else "position(area)"] += 1
        if n == "subform":
            sets["subform_scope"][e.get("scope") or "name"] += 1
        if n == "field":
            ui = next((ch for ch in e if isinstance(ch.tag, str) and local(ch) == "ui"), None)
            w = None
            if ui is not None:
                w = next((local(ch) for ch in ui if isinstance(ch.tag, str) and local(ch) not in ("extras", "picture")), None)
            sets["widget"][w or "defaultUi(implicit)"] += 1
            sets["access"][e.get("access") or "open"] += 1
            if ui is not None:
                for wd in ui:
                    if isinstance(wd.tag, str) and any(local(g) == "comb" for g in wd if isinstance(g.tag, str)):
                        c["comb"] += 1
                    if isinstance(wd.tag, str) and local(wd) == "textEdit" and wd.get("multiLine") == "1":
                        c["multiLine"] += 1
        if n in ("field", "draw", "subform", "exclGroup"):
            pres = e.get("presence")
            if pres:
                sets["presence"][pres] += 1
            if e.get("colSpan") not in (None, "1"):
                c["colSpan"] += 1
            if e.get("locale"):
                sets["locale"][e.get("locale")] += 1
        if n == "occur":
            occurs.append({"parent": local(par), "name": par.get("name") or "", "min": e.get("min", "1"),
                           "max": e.get("max", e.get("min", "1")), "initial": e.get("initial", "1")})
        if n == "bind":
            sets["bind_match"][e.get("match") or "once"] += 1
            if e.get("ref"):
                c["bind_ref"] += 1
            if any(isinstance(ch.tag, str) and local(ch) == "picture" for ch in e):
                c["bind_picture"] += 1
        if n == "bindItems":
            c["bindItems"] += 1
        if n == "barcode":
            sets["barcode"][e.get("type") or "?"] += 1
        if n == "signature" and pn == "ui":
            c["signature_widget"] += 1
        if n in ("manifest", "signData", "setProperty", "connect", "keep", "breakBefore", "breakAfter", "overflow",
                 "bookend", "leader", "trailer", "subformSet", "proto", "submit", "certificates", "exObject",
                 "validate", "calculate", "traverse", "exData", "image", "imageEdit", "toolTip", "speak", "message",
                 "variables", "pageArea", "contentArea", "pageSet", "area", "draw", "field", "exclGroup", "subform",
                 "items", "event", "script", "barcode", "picture", "occur"):
            pass
        if n == "exData":
            sets["exData"][e.get("contentType") or "?"] += 1
        if n == "validate":
            for k in ("nullTest", "formatTest", "scriptTest"):
                if e.get(k):
                    sets["validate_" + k][e.get(k)] += 1
        if n == "event":
            sets["event_activity"][(e.get("activity") or "?") + (" @" + e.get("ref") if e.get("ref") else "")] += 1
            if any(isinstance(ch.tag, str) and local(ch) == "submit" for ch in e):
                c["event_submit"] += 1
            if any(isinstance(ch.tag, str) and local(ch) == "signData" for ch in e):
                c["event_signData"] += 1
            if any(isinstance(ch.tag, str) and local(ch) == "execute" for ch in e):
                c["event_execute"] += 1
        if n == "calculate":
            sets["calculate_override"][e.get("override") or "(absent: engine default disabled)"] += 1
        if n == "pageArea":
            pass
        if n == "breakBefore" or n == "breakAfter":
            sets[n][e.get("targetType") or "auto"] += 1
        if n == "keep":
            for k in ("intact", "next", "previous"):
                if e.get(k) and e.get(k) != "none":
                    sets["keep"][f"{k}={e.get(k)}"] += 1
        if n == "image" and pn == "value":
            c["image_in_value"] += 1
        if n == "setProperty":
            sets["setProperty"][e.get("target") or "?"] += 1
        if e.get("use"):
            c["use"] += 1
        if e.get("usehref"):
            c["usehref"] += 1
        if n == "draw":
            v = next((ch for ch in e if isinstance(ch.tag, str) and local(ch) == "value"), None)
            if v is not None:
                for ch in v:
                    if isinstance(ch.tag, str):
                        sets["draw_value"][local(ch)] += 1
    return c, {k: dict(v) for k, v in sets.items()}, occurs


# --------------------------------------------------------------------------------------------- JS classification
# From the engine's own source (packages/xfa-engine/src): runtime/services.ts (host and app members, console),
# runtime/pseudo.ts (xfa.event, xfa.layout.page/pageCount, xfa.log.message), runtime/host.ts (xfa.form/template/
# datasets/data roots), model/form/members.ts (node members: BASE, VALUE, VALIDATION, ITEMS, DEFERRED, data, lists).
ENGINE_HOST = {
    "xfa.host.name", "xfa.host.appType", "xfa.host.version", "xfa.host.variation", "xfa.host.platform",
    "xfa.host.language", "xfa.host.messageBox", "xfa.host.print", "xfa.host.setFocus",
    "app.alert", "app.response", "app.launchURL", "app.viewerType", "app.runtimeHighlight", "app.runtimeHighlightColor",
    "console.println", "console.show", "console.hide", "console.clear",
    "xfa.layout.page", "xfa.layout.pageCount", "xfa.log.message",
}
ENGINE_ROOTS = {"xfa.form", "xfa.template", "xfa.datasets", "xfa.data", "xfa.resolveNode", "xfa.resolveNodes", "xfa.event"}
ENGINE_NODE_METHODS = {
    "isPropertySpecified", "getElement", "clearItems", "addItem", "boundItem", "resolveNode", "resolveNodes",
    "execEvent", "execCalculate", "execInitialize", "execValidate", "recalculate", "remerge", "createNode",
    "saveXML", "loadXML", "item", "append", "remove",
}
# XFA object-model methods the engine does not implement (Adobe XFA 3.3 scripting reference names), and Acrobat ones.
XFA_UNSUPPORTED_METHODS = {
    "addInstance", "removeInstance", "setInstances", "moveInstance", "insertInstance", "resetData", "exportData",
    "importData", "relayout", "relayoutPageArea", "absPage", "absPageCount", "absPageCountInBatch", "absPageInBatch",
    "absPageSpan", "h", "w", "x", "y", "pageContent", "pageSpan", "sheet", "sheetCount",
    "sheetCountInBatch", "sheetInBatch", "currentPage", "numPages", "gotoURL", "beep", "openList", "pageUp",
    "pageDown", "getDisplayItem", "getSaveItem", "deleteItem", "getItemState", "setItemState", "getAttribute",
    "setAttribute", "applyXSL", "clone", "execute", "assignNode", "isCompatibleNS", "formNodes", "metadata",
    "printd", "scand", "printf", "getField", "submitForm", "mailDoc", "exportAsFDF", "importDataObject", "execMenuItem",
}
INSTANCE_SEGMENTS = {"instanceManager", "addInstance", "removeInstance", "setInstances", "moveInstance", "insertInstance"}


def classify_js(scripts, script_objects):
    """Per edition: host and API calls by support class, from the probe's chains and callees."""
    host = collections.Counter()
    unsupported = collections.Counter()
    instance = collections.Counter()
    library = collections.Counter()
    for s in scripts:
        if s.get("kind") != "javascript":
            continue
        for chain, n in s.get("chains", {}).items():
            parts = chain.split(".")
            root2 = ".".join(parts[:2])
            root3 = ".".join(parts[:3])
            if parts[0] in script_objects:
                library[parts[0]] += n
            if any(p in INSTANCE_SEGMENTS or (p.startswith("_") and len(p) > 1 and p[1:2].isalpha()) for p in parts[1:]):
                instance[next(p for p in parts[1:] if p in INSTANCE_SEGMENTS or p.startswith("_"))
                         if not any(p in INSTANCE_SEGMENTS for p in parts) else next(p for p in parts if p in INSTANCE_SEGMENTS)] += n
            if parts[0] == "xfa":
                if root3 in ENGINE_HOST or root2 in ENGINE_ROOTS:
                    host[root3 if parts[1] in ("host", "layout", "log") else root2] += n
                elif parts[1] in ("host", "layout", "log", "connectionSet", "signature", "config", "record", "dataWindow", "xfdf"):
                    unsupported[root3] += n
            elif parts[0] in ("app", "console") and parts[0] not in script_objects:
                if root2 in ENGINE_HOST:
                    host[root2] += n
                else:
                    unsupported[root2] += n
            elif parts[0] in ("event", "util", "this.doc", "AFDate") and parts[0] not in script_objects:
                unsupported[root2] += n
        # A method reached through xfa./app./util. is counted once, by its chain above; only node methods count here.
        rooted = {ch.split(".")[-1] for ch in s.get("chains", {}) if ch.split(".")[0] in ("xfa", "app", "util", "event", "console")}
        for m in s.get("callees", []):
            if m in XFA_UNSUPPORTED_METHODS and m not in INSTANCE_SEGMENTS and m not in rooted:
                unsupported["node ." + m + "()"] += 1
    return dict(host), dict(unsupported), dict(instance), dict(library)


# --------------------------------------------------------------------------------------------- report
def report(work, out_json, out_md):
    rows = []
    for ed, label in EDITIONS:
        meta = json.load(open(os.path.join(work, ed, "meta.json")))
        probe = json.load(open(os.path.join(work, ed, "probe.json")))
        c, sets, occurs = count_template(os.path.join(work, ed, "template.xml"))
        scripts = probe["scripts"]
        script_objects = {s.get("name") for s in scripts if s["host"] == "variables" and s.get("name")}
        fc = [s for s in scripts if s["kind"] == "formcalc" and s["runAt"] != "server"]
        fc_parsed = []
        for s in fc:
            p = formcalc.parse(s["text"])
            p["bare_som_engine"] = s["bareSom"]
            p["at"] = s["at"]
            p["chars"] = s["chars"]
            p["activity"] = s["activity"]
            fc_parsed.append(p)
            s.pop("text", None)
        js = [s for s in scripts if s["kind"] == "javascript"]
        host, unsup, instance, library = classify_js(scripts, script_objects)
        pics = probe["pictures"]
        pic_cat = collections.Counter()
        for p in pics:
            for cl in re.findall(r"(?:^|\|)\s*([A-Za-z]+(?:\([^)]*\))?)\s*\{", p["source"]) or ["(bare)"]:
                pic_cat[cl.split("(")[0] + ("(locale)" if "(" in cl else "")] += 1
        repeating = [o for o in occurs if not (o["min"] == "1" and o["max"] == "1" and o["initial"] == "1")]
        row = {
            "edition": ed, "label": label, "meta": meta, "namespace": probe["namespace"], "nodes": probe["nodes"],
            "counts": dict(c), "sets": sets, "occurs": occurs, "repeating": repeating,
            "gate": probe["gate"], "layout_refused": probe["layout"],
            "pictures": {"total": len(pics), "refused": [p for p in pics if not p["ok"]], "categories": dict(pic_cat),
                         "distinct": sorted({p["source"] for p in pics})},
            "scripts": {
                "total": len(scripts), "javascript": len(js), "formcalc": len(fc),
                "data": sum(1 for s in scripts if s["kind"] == "data"), "other": sum(1 for s in scripts if s["kind"] == "other"),
                "server": sum(1 for s in scripts if s["runAt"] == "server"),
                "script_objects": sorted(script_objects),
                "js_chars": sum(s["chars"] for s in js),
                "js_es3_fail": [{"at": s["at"], "error": s.get("es3Error"), "modern": s["modern"]} for s in js if not s["es3"]],
                "js_modern_fail": [{"at": s["at"], "error": s.get("modernError")} for s in js if not s["modern"]],
                "by_host": dict(collections.Counter(s["host"] for s in scripts)),
                "activities": dict(collections.Counter(s["activity"] + (" @" + s["ref"] if s["ref"] else "") for s in scripts if s["host"] == "event")),
                "host_api": host, "unsupported_api": unsup, "instance_api": instance, "library_calls": library,
                "fc": fc_parsed,
                "fc_fail": [p for p in fc_parsed if not p["ok"]],
                "fc_not_bare": [p for p in fc_parsed if not p["bare_som_engine"]],
                "fc_builtins": dict(collections.Counter(b for p in fc_parsed for b in p["builtins"])),
            },
            "spike": SPIKE.get(ed, "refused"),
        }
        row["spike_check"] = spike_check(row)
        rows.append(row)
    missed = [r["label"] for r in rows if r["spike_check"].startswith("**NO**")]
    if missed:
        print(f"census: the spike's first refusal is NOT among the findings for {', '.join(missed)}")
    json.dump(rows, open(out_json, "w"), indent=1, sort_keys=True)
    md = render(rows)
    open(out_md, "w").write(md)
    print(f"census: {len(rows)} of {len(EDITIONS)} editions; spike first refusals found {len(SPIKE_FIRST) - len(missed)} of {len(SPIKE_FIRST)}; tables in {out_md}")
    if missed:
        sys.exit(1)
    return rows


def yn(v):
    return str(v) if v else "·"


def gate_key(k):
    """The gap class of one load-gate refusal text (shared by GAPS, gap_count and findings)."""
    return "occur" if k.startswith("repeating") else "bind" if "bind" in k and not k.startswith("bindItems") else "formcalc" if k.startswith("FormCalc") else "gate_other"


GAPS = [
    # key, plain name, test on a row
    ("occur", "Repeating or optional sections (occur other than 1/1/1; instanceManager)", lambda r: bool(r["repeating"]) or bool(r["scripts"]["instance_api"])),
    ("formcalc", "FormCalc beyond a bare SOM reference (a second script language)", lambda r: bool(r["scripts"]["fc_not_bare"])),
    ("picture", "Picture clauses the engine refuses (text A/X/0, locale, other)", lambda r: bool(r["pictures"]["refused"])),
    ("bind", "Binds: explicit ref, match=global/dataRef", lambda r: any(gate_key(k) == "bind" for k in r["gate"])),
    ("es3", "JavaScript that does not parse as ES3 (the engine's parser)", lambda r: bool(r["scripts"]["js_es3_fail"])),
    ("flow", "Flowed layout lr-tb / rl-tb (and colSpan, overflow, comb, rotated containers)", lambda r: bool(r["layout_refused"])),
    ("gate_other", "Other load refusals (proto content, use/usehref, subformSet, variables child, locale picture, bindItems)", lambda r: any(gate_key(k) == "gate_other" for k in r["gate"])),
    ("host", "Soft: host / object-model calls the engine records as unsupported and skips", lambda r: bool(r["scripts"]["unsupported_api"])),
]


def render(rows):
    L = [GEN_BEGIN, ""]
    L.append("### Table A. Forms x features (counts per edition; · = none)")
    L.append("")
    hdr = ["Edition", "Kind", "XFA", "Nodes", "Fields", "Repeat occur", "Layouts (pos/tb/lr-tb/row/table)", "Bind match (once/none/global/dataRef; ref)",
           "Pictures (refused)", "JS scripts (not ES3)", "FormCalc (not bare)", "Script objects", "Events (top 3)", "Barcodes", "Sig widgets", "PDF perms", "Spike today"]
    L.append("| " + " | ".join(hdr) + " |")
    L.append("|" + "---|" * len(hdr))
    for r in rows:
        s = r["sets"]
        lay = s.get("layout", {})
        bm = s.get("bind_match", {})
        acts = collections.Counter(r["scripts"]["activities"]).most_common(3)
        L.append("| " + " | ".join([
            f"{r['label']} (`{r['meta']['file']}`)",
            "dynamic" if r["meta"]["dynamic"] else "static",
            r["namespace"].rstrip("/").rsplit("/", 1)[-1],
            str(r["nodes"]),
            str(r["counts"].get("el:field", 0)),
            yn(len(r["repeating"])),
            "/".join(str(lay.get(k, 0)) for k in ("position", "tb", "lr-tb", "row", "table")),
            "/".join(str(bm.get(k, 0)) for k in ("once", "none", "global", "dataRef")) + f"; {r['counts'].get('bind_ref', 0)}",
            f"{r['pictures']['total']} ({len(r['pictures']['refused'])})",
            f"{r['scripts']['javascript']} ({len(r['scripts']['js_es3_fail'])})",
            f"{r['scripts']['formcalc']} ({len(r['scripts']['fc_not_bare'])})",
            str(len(r["scripts"]["script_objects"])),
            ", ".join(f"{a} {n}" for a, n in acts) or "·",
            ", ".join(f"{k} {v}" for k, v in sorted(s.get("barcode", {}).items())) or "·",
            yn(r["counts"].get("signature_widget", 0)),
            "+".join(r["meta"]["perms"]) or "·",
            r["spike"],
        ]) + " |")
    L.append("")
    L.append("### Table B. What stops each edition in the engine today (every instance, not only the first)")
    L.append("")
    L.append("Hard gaps refuse the form at open, lay it out as an empty placeholder, or stop the script run that hits them. "
             "The soft gap (`host`) is recorded and the run continues: the worker runs non-strict (runtime/runtime.ts `strict ?? false`).")
    L.append("")
    L.append("| Edition | " + " | ".join(g[0] for g in GAPS) + " | Hard gaps | Spike's first refusal found here |")
    L.append("|---|" + "---|" * (len(GAPS) + 2))
    for r in rows:
        cells = [gap_count(r, key) if test(r) else "·" for key, _, test in GAPS]
        hard = hard_gaps(r)
        L.append(f"| {r['label']} | " + " | ".join(cells) + f" | {', '.join(hard) or '**none**'} | {r['spike_check']} |")
    L.append("")
    L.append("Columns: " + "; ".join(f"`{k}` = {name}" for k, name, _ in GAPS) + ".")
    L.append("")
    L.append("### Table C. Gap classes: the forms each unlocks")
    L.append("")
    L.append("| Gap class | Editions using it | Count | Editions for which it is the only hard gap |")
    L.append("|---|---|---|---|")
    for key, name, test in GAPS:
        users = [r for r in rows if test(r)]
        only = [r["label"] for r in users if hard_gaps(r) == [key]]
        L.append(f"| {name} (`{key}`) | {', '.join(r['label'] for r in users) or '·'} | {len(users)} | {', '.join(only) or '·'} |")
    L.append("")
    L.append("### Table G. Cumulative unlock: hard gap classes closed in order of size (smallest first)")
    L.append("")
    L.append("| Step | Gap class closed | Editions newly free of hard gaps | Editions free so far |")
    L.append("|---|---|---|---|")
    done = []
    free = [r["label"] for r in rows if not hard_gaps(r)]
    L.append(f"| 0 | (today) | {', '.join(free) or '·'} | {len(free)} of {len(rows)} |")
    for i, key in enumerate(UNLOCK_ORDER, 1):
        done.append(key)
        now = [r["label"] for r in rows if set(hard_gaps(r)) <= set(done)]
        new = [x for x in now if x not in free]
        free = now
        L.append(f"| {i} | `{key}` | {', '.join(new) or '·'} | {len(free)} of {len(rows)} |")
    L.append("")
    L.append("### Table D. Detail per feature family (all 18 editions together)")
    L.append("")
    agg = collections.defaultdict(collections.Counter)
    for r in rows:
        for fam in ("widget", "layout", "bind_match", "barcode", "exData", "breakBefore", "keep", "calculate_override", "validate_nullTest", "validate_formatTest", "validate_scriptTest", "presence", "access", "draw_value", "subform_scope", "locale"):
            for k, v in r["sets"].get(fam, {}).items():
                agg[fam][k] += v
        for k, v in r["pictures"]["categories"].items():
            agg["picture category"][k] += v
        for k, v in r["scripts"]["activities"].items():
            agg["event activity"][k] += v
        for k, v in r["scripts"]["host_api"].items():
            agg["host API, engine answers"][k] += v
        for k, v in r["scripts"]["unsupported_api"].items():
            agg["host/object API, engine does not"][k] += v
        for k, v in r["scripts"]["instance_api"].items():
            agg["instance manager"][k] += v
        for k, v in r["scripts"]["fc_builtins"].items():
            agg["FormCalc built-in"][k] += v
        for p in r["scripts"]["fc"]:
            for k in p["constructs"]:
                agg["FormCalc construct"][k] += 1
        for k in ("comb", "colSpan", "bindItems", "bind_ref", "bind_picture", "use", "usehref", "event_submit", "event_signData", "event_execute", "image_in_value", "multiLine"):
            if r["counts"].get(k):
                agg["other"][k] += r["counts"][k]
        for k in ("subformSet", "proto", "manifest", "signData", "setProperty", "overflow", "bookend", "leader", "trailer", "connect", "submit", "exObject", "imageEdit", "pageArea", "contentArea", "exclGroup", "variables"):
            if r["counts"].get("el:" + k):
                agg["elements"][k] += r["counts"]["el:" + k]
    L.append("| Family | Values (instances over all editions) |")
    L.append("|---|---|")
    for fam, ctr in agg.items():
        L.append(f"| {fam} | " + ", ".join(f"{k} {v}" for k, v in ctr.most_common()) + " |")
    L.append("")
    L.append("### Table E. Every refused instance, by edition")
    L.append("")
    for r in rows:
        items = [text for _, text in findings(r)]
        L.append(f"* **{r['label']}** ({len(items)}): " + (" · ".join(items) if items else "none"))
    L.append("")
    L.append("### Table F. Signatures and usage rights (PDF level)")
    L.append("")
    L.append("| Edition | Pages (PDF) | Packets | Perms | DocMDP P | UR3 rights | AcroForm sig fields | XFA signature widgets | Encrypted |")
    L.append("|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        m = r["meta"]
        ur3 = "; ".join(f"{k}: {','.join(v)}" for k, v in sorted(m["ur3_rights"].items())) or "·"
        L.append(f"| {r['label']} | {m['pdf_pages']} | {', '.join(p for p in m['packets'] if not p.startswith('<') and p not in ('preamble', 'postamble', 'xdp:xdp'))} | {'+'.join(m['perms'])} | {m['docmdp_p'] or '·'} | {ur3} | {m['acro_sig_fields']} | {r['counts'].get('signature_widget', 0)} | {'yes' if m['encrypted'] else 'no'} |")
    L.append("")
    L.append(GEN_END)
    return "\n".join(L) + "\n"


HARD = [g[0] for g in GAPS if g[0] != "host"]
# Smallest first, by the size estimates in the doc (§5); gate_other has no instance in the 18 editions.
UNLOCK_ORDER = ["es3", "picture", "formcalc", "bind", "flow", "occur", "gate_other"]


def hard_gaps(r):
    return [key for key, _, test in GAPS if key in HARD and test(r)]


def findings(r):
    """Every refused or unsupported instance of one edition, as (gap key, text)."""
    out = []
    for k, v in r["gate"].items():
        key = gate_key(k)
        out.append((key, f"gate: {k} ×{v['count']} (first `{v['first']}`)"))
    for k, v in r["layout_refused"].items():
        out.append(("flow", f"layout: {k} ×{v['count']} (first `{v['first']}`)"))
    for k, v in collections.Counter(p["error"] for p in r["pictures"]["refused"]).items():
        out.append(("picture", f"picture: {k} ×{v}"))
    for p in r["scripts"]["js_es3_fail"]:
        out.append(("es3", f"JS not ES3 at `{p['at']}`: {p['error']} (modern parse {'ok' if p['modern'] else 'fails too'})"))
    fcs = r["scripts"]["fc_not_bare"]
    if fcs:
        fails = [p for p in fcs if not p["ok"]]
        out.append(("formcalc", f"FormCalc not bare: {len(fcs)} scripts ({sum(p['chars'] for p in fcs)} chars; our parser reads {len(fcs) - len(fails)}/{len(fcs)}); built-ins "
                    + (", ".join(sorted({b for p in fcs for b in p['builtins']})) or "none") + "; constructs "
                    + (", ".join(sorted({k for p in fcs for k in p['constructs']})) or "none") + "; at " + ", ".join(f"`{p['at']}`" for p in fcs)))
        for p in fails:
            out.append(("formcalc", f"FormCalc parse fails at `{p['at']}`: {p['error']}"))
    for k, v in sorted(r["scripts"]["instance_api"].items()):
        out.append(("occur", f"instance manager: `{k}` ×{v}"))
    if r["repeating"]:
        out.append(("occur", "occur: " + "; ".join(f"{o['parent']} {o['name'] or '(unnamed)'} min {o['min']} max {o['max']} initial {o['initial']}" for o in r["repeating"])))
    for k, v in sorted(r["scripts"]["unsupported_api"].items()):
        out.append(("host", f"soft: `{k}` ×{v}"))
    return out


def spike_check(r):
    want = SPIKE_FIRST.get(r["edition"])
    if want is None:
        return "n/a (spike opened it)"
    key, needle = want
    hit = any(k == key and needle in text for k, text in findings(r))
    return f"yes ({key})" if hit else f"**NO** ({key}: {needle})"


def gap_count(r, key):
    if key == "occur":
        return f"{len(r['repeating'])} occur" + (f", {sum(r['scripts']['instance_api'].values())} IM calls" if r["scripts"]["instance_api"] else "")
    if key == "formcalc":
        return str(len(r["scripts"]["fc_not_bare"]))
    if key == "picture":
        return str(len(r["pictures"]["refused"]))
    if key == "bind":
        return str(sum(v["count"] for k, v in r["gate"].items() if gate_key(k) == "bind" and not k.startswith("bind ref SOM")))
    if key == "es3":
        return str(len(r["scripts"]["js_es3_fail"]))
    if key == "flow":
        return str(sum(v["count"] for v in r["layout_refused"].values()))
    if key == "gate_other":
        return str(sum(v["count"] for k, v in r["gate"].items() if gate_key(k) == "gate_other"))
    if key == "host":
        return str(sum(r["scripts"]["unsupported_api"].values()))
    return "?"


def check(out_md, doc):
    want = open(out_md).read().strip()
    text = open(doc).read()
    if GEN_BEGIN not in text or GEN_END not in text:
        print("check: the doc has no generated block")
        return 1
    have = text[text.index(GEN_BEGIN): text.index(GEN_END) + len(GEN_END)].strip()
    if have != want:
        print("check: the doc's generated block differs from a fresh run (re-run run.sh --write)")
        return 1
    print("check: the doc's generated block matches a fresh run")
    return 0


def write(out_md, doc):
    want = open(out_md).read().strip()
    text = open(doc).read()
    if GEN_BEGIN in text:
        text = text[: text.index(GEN_BEGIN)] + want + text[text.index(GEN_END) + len(GEN_END):]
    else:
        text = text.rstrip() + "\n\n" + want + "\n"
    open(doc, "w").write(text)
    print(f"write: generated block written into {doc}")


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "extract":
        extract(sys.argv[2], sys.argv[3])
    elif cmd == "report":
        report(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == "check":
        sys.exit(check(sys.argv[2], sys.argv[3]))
    elif cmd == "write":
        write(sys.argv[2], sys.argv[3])
    else:
        sys.exit(f"unknown command {cmd}")
