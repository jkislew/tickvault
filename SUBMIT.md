# Solana Blitz v11 — ready-to-paste submission (TickVault)
Deadline: **22 Dec 2026 18:00 SGT / 17:00 WIB** · Submit: https://build.magicblock.app/?stage=blitz#submit
⚠️ BLOCKER (re-verified 19 Dec 2026 ~13:41 WIB): the submit page renders
"No open events to submit to right now" and Blitz "Next edition soon" in a logged-out fetch,
while Luma says v11 runs 15–22 Dec. No official non-browser API/CLI submission route was found,
so submission needs a logged-in browser check (user step below). If the form is still closed
after login, ask in the Telegram Builders group (unlock via builder-directory profile).

## Project name
TickVault

## Tagline (one line)
A 45-second prediction vault: call UP, FLAT or DOWN, survive the VRF event card, hedge with a second gasless tap, split the whole pool — zero fee, powered by MagicBlock Ephemeral Rollups.

## Description (paste)
TickVault turns a market call into a 45-second game. Each round opens a vault on a live asset (SOL/JUP/BONK in the demo): players allocate chips UP, DOWN, or FLAT (final move within ±0.35%), rivals fill the same parimutuel pool with live implied odds, and midway an event card — Whale Splash, Rug Wave, Freeze Frame — shakes drift and volatility and unlocks one hedge tap on another side. When the timer ends, the winning side splits the entire pool pro-rata with zero platform fee, and wins earn collectible Vault Badges tracked on a leaderboard. Trade, compete, collect, win: real ownership with game mechanics on top, exactly the Play the Market brief.

Why MagicBlock: a tap-per-allocation game dies on fees and wallet popups — especially the hedge tap, the most exciting decision in the round. TickVault delegates the vault PDA to an Ephemeral Rollup so both taps execute zero-fee at ~10ms with session keys, the event card is drawn with MagicBlock VRF for provably fair chaos, and settlement commits back to Solana so balances and badges are assets players actually own.

Demo status, honestly: the playable game loop (3 assets, hedge tap, live odds, badges, history, 15s judge mode) runs today as a static demo, with a seeded commit-reveal round system — the seed hash is shown before the round, revealed after, and any round replays exactly via ?seed= — plus live read-only checks against the MagicBlock devnet Magic Router (getIdentity, getDelegationStatus) and devnet base RPC from the page, verified live on 19 Dec. Logic is covered by 9 dependency-free node tests, including bps parity with the onchain sketch and payout conservation; outcome balance is tuned over 3,000 simulated rounds (UP 37% / FLAT 32% / DOWN 31%). Price feed, bots, event draw and badges are simulated locally in the demo; the Anchor program (initialize → delegate → allocate → settle/commit) is included as a sketch following MagicBlock's ER Anchor guide, not yet compiled/deployed. Next step is a devnet deploy with VRF callback and oracle feed. No mainnet, no real funds.

## How MagicBlock is used (short field, if asked)
Ephemeral Rollups for zero-fee ~10ms allocations (opening call + hedge tap) on a delegated vault PDA via the Magic Router (devnet-router.magicblock.app, ER fqdn from getDelegationStatus); VRF for the mid-round event card; commit/undelegate to settle ownership back on Solana. Demo includes live devnet router/delegation read checks.

## Links
- Demo URL: https://jkislew.github.io/tickvault/
- Repo URL: https://github.com/jkislew/tickvault
- Devnet proof (delegation tx, explorer): https://explorer.solana.com/tx/3YbKtFHKc4zohfVUGXfs4UmF66J8EhUE27B6TEgRUXm8EVL4GKcHiRxZJJYPt4RdQzqCS42BgLGR3qvAHHtmqiPf?cluster=devnet — vault `9LAdoEwu9PA5HR6cZojTrq336CpQHg7F6jonPfpvdNAP` delegated to devnet-us ER validator, router `isDelegated:true`, zero-fee ER tx `2otJTqCksVws5k9KTSbqtC6vArykFzGukSVFA3ByhD789XFMXX6VXRVwzY4RrGJ7Mvjso8mZi2Zu6pAoDRWpBj39`. Honest scope in repo `DEVNET-PROOF.md`: delegated signer account, Anchor program not yet deployed.
- Video (optional, 60–90s screen record of one 15s judge-mode round + MagicBlock ping): ______

## User submit checklist (only steps left — everything else is done)
1. [ ] Open https://build.magicblock.app/?stage=blitz#submit in Chrome, log in (builder profile / Telegram).
       Confirm the Blitz v11 form is OPEN (blocker above). If it still says "No open events",
       ask in the Telegram Builders group and screenshot the reply — do not assume it opens later.
2. [ ] Register on Luma if not yet: https://luma.com/9psgd8hp (free, 0 USD).
3. [ ] (Optional, boosts score) Record a 60–90s video: one 15s judge-mode round incl. hedge tap
       + the MagicBlock ping button; paste the link above.
4. [ ] Paste name/tagline/description + demo/repo links, submit before 22 Dec 17:00 WIB.
5. [ ] Screenshot the submission confirmation; note payout wallet/KYC asks if the form requests
       them (only give a Solana address you control; never a seed/private key).
