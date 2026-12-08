# AG7109-0 spike only (not app code): signatures of a saved copy (our E5 reader, p1/e5_roundtrip.py) and whether it keeps the earlier file byte for byte.
# python3 -I sigcheck.py <p1 dir> <saved.pdf> <earlier.pdf>   exit 0 when every signature verifies and the earlier bytes are kept
import sys, json, tempfile, hashlib
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import e5_roundtrip as E
new = Path(sys.argv[2]).read_bytes(); base = Path(sys.argv[3]).read_bytes()
tmp = Path(tempfile.mkdtemp())
sigs = {k: E.verify_sig(new, br, tmp) for k, br in E.signatures(new).items()}
print(json.dumps({"file": sys.argv[2], "sha256": hashlib.sha256(new).hexdigest(), "signatures": sigs,
  "base_bytes_kept": new.startswith(base), "poppler": E.poppler_check(sys.argv[2])}))
sys.exit(0 if all(v == "verified" for v in sigs.values()) and new.startswith(base) else 1)
