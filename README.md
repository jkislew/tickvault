# TickVault — Play the Market in 45 seconds

Built for **Solana Blitz v11** (MagicBlock), theme *Play the Market: Entertainment Finance*.
Deadline per official Luma page: **22 Dec 2026, 18:00 SGT (17:00 WIB)**. Prizes $500/$250/$150 + $100 Wizardio's Choice USDC.
Event: https://luma.com/9psgd8hp · Submit: https://build.magicblock.app/?stage=blitz#submit

## Play the demo (free, no wallet, no funds)
Live demo: **https://jkislew.github.io/tickvault/** (GitHub Pages)
Or locally: `python3 -m http.server 8000` then http://localhost:8000

1. Pick an asset (**SOL / JUP / BONK**, simulated feeds with different volatility), a stake
   (10/25/50/100 play chips), round length (45s, or **15s judge mode**) and a call:
   **UP / FLAT / DOWN** (FLAT = final move within ±0.35%, shaded on the chart).
2. Start the round. Five bot players join the same pool; live pool bars show each side's
   share and implied multiplier, plus what you'd collect if the round ended right now.
3. At ~55% through, an **event card** (Whale Splash, Rug Wave, Freeze Frame…) changes
   drift/volatility — and unlocks one **hedge tap**: add chips on another side. That second
   tap is the product thesis: on a normal chain it costs a fee + wallet popup; on a
   MagicBlock Ephemeral Rollup it is a zero-fee, ~10ms state transition with a session key.
4. Winners split the **entire pool** pro-rata, zero platform fee. Wins earn collectible
   Vault Badges (streak tiers); balance/badges/history persist on-device.
5. **Provably replayable demo:** the round seed's SHA-256 commitment is shown *before* the
   round and the seed is revealed at settlement — replay any round exactly via
   `?seed=<seed>&asset=SOL`. Production replaces commit-reveal with **MagicBlock VRF**.
6. **MagicBlock live check** button: read-only JSON-RPC from the browser to the devnet
   Magic Router (`getIdentity`, `getDelegationStatus`) and MagicBlock devnet base RPC
   (`getSlot`), with latency and timeouts.

Outcome balance is tuned, not guessed: over 3,000 simulated SOL rounds the split is
UP 1,111 / FLAT 951 / DOWN 938 — no side is a sucker bet (asserted in tests).

## Tests
```bash
npm test   # node --test test/app.test.js — 9 tests, no dependencies
```
Covers: ±0.35% boundary, integer-bps parity with the Anchor sketch (35 bps, truncation
toward zero), parimutuel payout + conservation (winners never exceed the pool; only floor
dust remains), hedge-position settlement, seeded determinism/replay, round shape for all
assets, outcome distribution, badge tiers.

## Why MagicBlock / Ephemeral Rollups
Prediction taps are worthless if each one costs a fee and a wallet popup. TickVault's design:
- Vault PDA created on Solana → **delegated** to a MagicBlock Ephemeral Rollup.
- Opening call + hedge tap run on the ER: **zero-fee, ~10ms** state transitions, session
  keys instead of popups. Docs: https://docs.magicblock.gg (10ms transitions, gasless txs).
- Event card drawn with **MagicBlock VRF** (provably fair mid-round shake-up).
- Settlement **commits + undelegates**: balances and badge ownership end up back on
  Solana — real ownership, game mechanics on top, exactly the brief.

### Live devnet evidence (verified 19 Dec 2026, 06:42 UTC, from the build VM)
```bash
curl -s -X POST https://devnet-router.magicblock.app -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getIdentity"}'
# {"result":{"identity":"MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd","fqdn":"https://devnet-us.magicblock.app/"}}
curl -s -X POST https://devnet-router.magicblock.app -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getDelegationStatus","params":["DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"]}'
# {"result":{"isDelegated":false}}
curl -s -X POST https://rpc.magicblock.app/devnet -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getSlot"}'
# {"result":534694607}   (slot at that moment; it advances ~every 400ms)
```

## Honest scope (what is real vs simulated)
| Piece | Status |
|---|---|
| Playable game: 3 assets, hedge tap, live odds, commit-reveal replay, badges, history, leaderboard | ✅ Working in `index.html` + `app.js`; 9 node tests pass |
| Live MagicBlock devnet read checks (router identity/fqdn, delegation status, base slot) | ✅ Implemented in-page and verified live via curl (above) |
| Price feed, bots, event-card draw, badges | ⚠️ Simulated locally (production: oracle/price-feed plugin, real players, MagicBlock VRF, Solana assets) |
| Anchor program `programs/tickvault/` | ⚠️ Uncompiled sketch following MagicBlock's Anchor ER guide; placeholder program id; hardened checks (checked math, settle-once, bps parity) but no Rust/Anchor toolchain in build env |
| Client wiring `client/magicblock.ts` | ⚠️ Reference code with official devnet endpoints + router fqdn routing; not bundled/deployed |
| Devnet delegation proof | ✅ Real devnet tx delegating a vault account to the MagicBlock devnet-us ER validator + zero-fee ER tx — see `DEVNET-PROOF.md`. Explorer: https://explorer.solana.com/tx/3YbKtFHKc4zohfVUGXfs4UmF66J8EhUE27B6TEgRUXm8EVL4GKcHiRxZJJYPt4RdQzqCS42BgLGR3qvAHHtmqiPf?cluster=devnet |
| Deployment | ⚠️ No TickVault Anchor program deployed yet (delegated account is a signer account, not a program PDA); no mainnet; no real funds anywhere. Static demo on GitHub Pages |

## Next steps to a full onchain MVP
1. Install Rust + Solana CLI + Anchor, `anchor build`, fix SDK version pins against current docs.
2. Deploy to **devnet** (free airdrop), wire wallet + router connection, delegate the vault PDA,
   route ER traffic to the `fqdn` returned by `getDelegationStatus`.
3. Replace simulated draw with MagicBlock VRF callback; replace feed with an oracle/price-feed plugin.
4. Mint badges as Solana assets on settlement; add session keys for popup-free taps.
5. Per-player position PDAs + claim instruction; unclaimed pool (nobody backed the winner) rolls over.

## License
MIT — see `LICENSE`.
