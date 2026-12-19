# Solana Blitz v11 — research notes (checked 19 Dec 2026, ~13:37 WIB)

## Verified from official sources
- **Luma (official event page)** https://luma.com/9psgd8hp
  - Runs 15–22 Dec 2026, online, "wherever you are"; General Admission 0 USD.
  - Theme: *Play the Market: Entertainment Finance* — users trade, collect, compete and win assets they actually own, fun apps, game mechanics on top.
  - "Build with anything in the MagicBlock stack, including … zero-fee transactions, VRF and privacy for fully onchain apps on Solana."
  - Prizes: 1st $500, 2nd $250, 3rd $150, Wizardio's Choice $100 (USDC). Total $1,000.
  - Kickoff livestream Tue 15 Dec 18:00 SGT (10:00 UTC).
  - Submit: https://build.magicblock.app/?stage=blitz#submit before the deadline.
  - Builder directory on build.magicblock.app; completing profile unlocks Telegram Builders group (MagicBlock engineers active all week); virtual co-working space for team finding.
  - v10 winners named as inspiration: PNL Royale (trading battle royale), Mid-Rip (card packs), ripStokx (tokenized-stock packs) → TickVault deliberately avoids copying these shapes.
  - Cross-submit allowed from CoinGecko Long Tail if theme + MagicBlock stack fit.
- **MagicBlock docs** https://docs.magicblock.gg
  - Ephemeral Rollups: 10ms state transitions, gasless/zero-fee txs, horizontal scaling, SVM-compatible.
  - Devnet ER endpoint `https://devnet.magicblock.app`; Magic Router devnet `https://devnet-router.magicblock.app`
    (docs: https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/magic-router and
    https://docs.magicblock.gg/pages/ephemeral-rollups-ers/how-to-guide/anchor).
  - Router serves a subset of RPC (getIdentity, getDelegationStatus, getAccountInfo…; not getSlot/simulateTransaction) — demo uses base RPC `https://rpc.magicblock.app/devnet` for getSlot.
  - Delegation Program ID `DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh` (docs, Private ER quickstart page).

## ⚠️ Discrepancy / blocker found
- **build.magicblock.app fetched 19 Dec 2026 ~06:37 UTC** renders: Blitz "Next edition soon" and
  Submit section **"No open events to submit to right now."** — both on `/` and on `/?stage=blitz#submit`.
- Search-index cache (~2 days old) showed "Live · V11 … Submissions close in 3d", consistent with Luma.
- Possible causes: JS/login-gated state the text fetch can't see, a site bug, or the event was closed/paused early.
  **Must be checked in a real logged-in browser before assuming submission is possible.** Do not build further
  on the assumption the form is open until this is resolved; if it stays closed, ask in the Telegram Builders
  group / on the Luma page.
- No eligibility restriction excluding Indonesia was found on the Luma page; no entry fee (0 USD). Payout
  mechanics/KYC for winners are not stated on the pages checked — confirm at submission time.

## Constraints applied
- Free only, no mainnet funds, no payment: static demo + devnet read-only checks + uncompiled program sketch.
- Build VM has node/python but no Rust/Anchor/Solana CLI (`which anchor solana cargo rustc` → none), so an
  Anchor compile/deploy was not feasible in this pass. Outbound JSON-RPC from the VM timed out, so the live
  ping is implemented for the visitor's browser and labeled unverified from the VM.
- Skill used: `solana-dev` (~/workspace/custom-skills/solana-dev/SKILL.md) — devnet default, no signing without approval.

## Update 19 Dec 2026 ~13:41–13:50 WIB (second pass, re-verified)
- Luma re-fetched: v11 2026-12-15T18:00+08:00 → 2026-12-22T18:00+08:00 (= 17:00 WIB),
  theme/prizes/submit URL unchanged, General Admission 0 USD.
- build.magicblock.app/?stage=blitz#submit re-fetched: still "No open events to submit
  to right now" / Blitz "Next edition soon" logged-out. No official API/CLI submit route
  found → logged-in browser is a user step; do not fabricate a submission.
- docs.magicblock.gg re-fetched: ER = 10ms state transitions, gasless transactions,
  horizontal scaling; VRF + price feeds named as add-ons. Endpoints unchanged.
- Live devnet RPC now reachable from VM (earlier timeout resolved): router getIdentity →
  identity MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd, fqdn https://devnet-us.magicblock.app/;
  getDelegationStatus(delegation program) → {"isDelegated":false};
  base RPC getSlot → 534694607 at 06:42 UTC. Evidence block in README.
- Game upgraded: 3 assets, hedge tap, live odds/pool bars, commit-reveal seeded replay
  (?seed=), 15s judge mode, persistent badges/history, keyboard play; outcome balance
  tuned (3,000 rounds: UP 1111 / FLAT 951 / DOWN 938); 9 node tests pass (npm test).
- Repo published: https://github.com/jkislew/tickvault · Demo: https://jkislew.github.io/tickvault/
