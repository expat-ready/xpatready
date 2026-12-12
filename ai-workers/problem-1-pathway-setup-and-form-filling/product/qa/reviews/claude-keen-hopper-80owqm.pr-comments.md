# PR #6511 (IR-14, R1.80): lines for the Lead to post (P-911)

Reviewer: Approve 93d8bc9c95bc8f9f188ebc579e9b33e95fc3fa19

Label after the Approve (P-277): review: approved

The worse of the reviewer's verdict (Approve on a0e5200b5f, the code carried byte-identical from #5635's approved head cd5c696caf, then Approve on the records-only head 897c454cf6906d4c761200a2748a93d3d5a924bf) and the breaker's (rounds 1-2 on the identical code: no Blocker, no Major). Browser check 53/53 exit 0 on a fresh isolated copy; drop-one-release-row mutation 44/47 exit 1. Supersedes draft #5635 (close it when this merges). Questions for the tech lead 1, 2 and 4 are in the PR body. The commit adding this file and the .approve file is staging-only.

Round 4 (12 Dec): CI job fast failed on 97522d3384 ("path owners: web/src/modules/coverage/ names no area"); the two web files moved unchanged into web/src/modules/front-door/ (platform scope, no gate file). Reviewer Approve on 7c570db71b and on the records head 93d8bc9c95bc8f9f188ebc579e9b33e95fc3fa19; browser check 53/53 exit 0 on a fresh copy; scopes PASS.
