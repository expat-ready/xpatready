<!-- qa capability R1.5 (Q-5), branch claude/determined-cori-dzp2l9: lines for Lead 50 (or the Founder desk) to act on; a lane's workflow dispatch is refused by hook P-911. -->

1. Please dispatch on main (735c64b6d or main's head then):
   gh workflow run walks.yml --ref main -f journeys="j_5"
   gh workflow run nightly.yml --ref main -f capabilities="R1.5" -f data=six -f request="qa capability R1.5 (Q-5)"
   and reply with the run ids; qa then writes them into R1.5's evidence (c1, c2, c4, c5 on GitHub's runners). c3 stays not either way.
2. Question: PF-4bp part 3 (the page: "Sign in with a passkey" on the sign-in card, My account › Profile › Passkeys, browser suite with a virtual authenticator; concept screens/PF-4bp/concept.md §8) has no PR. Shape a /next runtime (or screens) brief? It is the last missing part of R1.5 before the staging real-pool proof.
3. Records only: a fresh reviewer's `Reviewer: Approve <full sha>` line for this PR's head, then label as usual.
