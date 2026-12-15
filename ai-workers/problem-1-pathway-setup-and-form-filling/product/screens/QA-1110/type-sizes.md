# QA-1110, QA-1123: computed type sizes at 1440 px, main against this branch

Isolated copy `screens_type` (:4481), configured checkpoint, `AI_LIVE=off`. Main's column is the same copy with
`web/src` from origin/main (e57e8e959a). Each cell is the number of visible text nodes drawn at that size.
Screenshots (1440 px, 2x): `shots/<page>-before-1440.png` (main), `shots/<page>-after-1440.png` (this branch).

| Page | As | main: off the scale | this branch: off the scale | this branch: sizes used |
|---|---|---|---|---|
| /trust | signed out | 11 px ×11 | none | 12, 14, 18, 24 |
| /platform/terms | Owner (user-R) | 11 px ×1, 20 px ×1 (h1) | none | 12, 14, 16, 24 |
| /account | Owner (user-R) | 11 px ×1, 20 px ×1 (h1) | none | 12, 14, 16, 24 |
| /content | Configuration author | 11 px ×5, 13 px ×21 | none | 12, 14, 16, 24 |
| /programs | Configuration author | 20 px ×1 (h1) | none | 12, 14, 24 |
| /cases/<SAMPLE-VV-FAMILY-1> | Case officer | 11 px ×256, 13 px ×1809 | none | 12, 14, 16, 18, 24 |

The sign page (/sign/<token>) needs a real Send to make a token; its h1 was `text-xl` in source and is now
`text-2xl`, and `tools/type-scale.mjs` finds no off-scale size left in `web/src`.
