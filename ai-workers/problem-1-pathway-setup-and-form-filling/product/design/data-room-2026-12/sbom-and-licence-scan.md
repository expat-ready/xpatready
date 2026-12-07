# SBOM (CycloneDX) and licence scan, 8 Dec 2026

**Source:** the committed lockfiles on `main` 471857333 (`prototype/studio/package-lock.json`, last changed in 3c515cb766; `prototype/studio/deploy/cdk/package-lock.json`). **Tool:** npm's own CycloneDX export (`npm sbom`, npm 10.9.9; CycloneDX 1.5 JSON), already installed with Node: no new tool, no download (P-502; STANDARDS §1 not needed). Run 8 Dec ~04:4x IST, cloud lane, US$0.

## Files
| File | What | Components |
|---|---|---|
| `sbom/studio-production.cdx.json` | the reference app (API, web, engine): production dependencies only (`--omit dev`) | 448 |
| `sbom/infra-cdk-production.cdx.json` | the cloud estate code (AWS CDK in `deploy/cdk/`): production dependencies only | 27 |

## Commands (repeatable; the app is not changed)
`npm sbom` refuses a root package with no `version` field (`EINVALIDPURLTYPE: Invalid type "range"`), and neither `package.json` has one. So the two files are copied to a scratch folder named after the package, a placeholder version `0.0.0-dd4` is added there, and the export reads the lockfile only:

```bash
S=$(mktemp -d)/solution-1-studio-node && mkdir -p "$S" && cd prototype/studio && python3 -c "import json,sys
for f in ['package.json','package-lock.json']:
    d=json.load(open(f)); d['version']='0.0.0-dd4'
    if f=='package-lock.json': d['packages']['']['version']='0.0.0-dd4'
    json.dump(d,open(sys.argv[1]+'/'+f,'w'),indent=2)" "$S" && (cd "$S" && npm sbom --sbom-format cyclonedx --omit dev --package-lock-only) > studio-production.cdx.json
```
The same with `deploy/cdk/` and a folder named `xr-estate-cdk` gives `infra-cdk-production.cdx.json`. Dropping `--omit dev` gives the whole tree (888 components for the app), used below only for the build-time row.

**Licence scan:** read from the SBOM's own `licenses` field (the licence each package declares in the lockfile), then a second look at each package that declares none, in its installed `LICENSE` file:
```bash
python3 -c "import json,collections,sys
d=json.load(open(sys.argv[1])); c=collections.Counter()
for x in d['components']:
    L=x.get('licenses') or []
    c[' / '.join(sorted(l.get('license',{}).get('id') or l.get('license',{}).get('expression') or l.get('expression','?') for l in L)) or 'NONE']+=1
print(c.most_common())" sbom/studio-production.cdx.json
```

## Licence scan result
**Production (what ships), app, 448:** MIT 380 · Apache-2.0 41 · BSD-2-Clause 8 · ISC 8 · BSD-3-Clause 3 · CC0-1.0 1 · MIT-0 1 · (MIT AND Zlib) 1 · (MIT OR GPL-3.0) 1 · (MIT OR CC0-1.0) 1 · declared none 3.
* Declared none, read in the installed package: `busboy` 1.6.0 and `streamsearch` 1.1.0 (old-style `licenses` array: MIT; LICENSE file is the MIT text), `combine-errors` 3.0.4 (`License.md`: MIT). So all 448 are permissive.
* `pizzip` 3.3.0 is dual "(MIT OR GPL-3.0)": we take it under MIT. `pako` 2.2.0 "(MIT AND Zlib)": both permissive. `mdn-data` CC0-1.0: public domain dedication.

**Production, cloud estate code, 27:** MIT 12 · Apache-2.0 8 · ISC 3 · BlueOak-1.0.0 3 · (MIT OR GPL-3.0-or-later) 1 (taken under MIT). All permissive.

**Build-time only (dev tree, never shipped in the image), app, 888 in all:** adds MPL-2.0 (26: `lightningcss` and its platform builds, `axe-core`, `@axe-core/playwright`), EPL-2.0 (1: `elkjs`), CC-BY-4.0 (1: `caniuse-lite`, data), BlueOak-1.0.0, Unlicense, 0BSD. MPL-2.0 and EPL-2.0 are file-level copyleft: they bind only changes to those packages' own files, which we do not make, and none of them is in the production image. *Unconfirmed: no counsel.*

**Copyleft in what ships: none** (no GPL, LGPL, AGPL or SSPL taken). *Unconfirmed: no counsel* (C23 asks counsel to read licences).

## Not covered by this SBOM (named, not guessed)
* **The Python form-filling helper** (`prototype/p5/fill.py`): its packages are hash-pinned in `prototype/env/requirements-linux.lock` (`pypdf` 6.19.0, `cryptography` 49.0.0, `cffi`, `pycparser`, `zxing-cpp` …). `npm sbom` does not read it; a CycloneDX export for it needs `cyclonedx-py`, which is not installed: not taken here (the lane may not add tools).
* **The container's base image** (`node:24.21.0-bookworm-slim`, pinned by digest in `prototype/studio/Dockerfile`): its Debian packages need an image scanner (for example Syft or Trivy). That belongs with DD-3 PROD-IMAGE (the production image), not here.
* **Known vulnerabilities:** an SBOM lists parts; it does not score them. Dependabot alerts and the dependency audit are L-PIPE8's (P-946) and SEC-1's.
