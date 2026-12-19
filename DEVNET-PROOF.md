# TickVault — MagicBlock devnet proof (19 Dec 2026)

Real devnet transactions, free airdrop funds only, no mainnet, no real money.

## 1. Delegation transaction (Solana devnet base layer)
- Explorer: https://explorer.solana.com/tx/3YbKtFHKc4zohfVUGXfs4UmF66J8EhUE27B6TEgRUXm8EVL4GKcHiRxZJJYPt4RdQzqCS42BgLGR3qvAHHtmqiPf?cluster=devnet
- Signature: `3YbKtFHKc4zohfVUGXfs4UmF66J8EhUE27B6TEgRUXm8EVL4GKcHiRxZJJYPt4RdQzqCS42BgLGR3qvAHHtmqiPf`
- Slot 534698067, finalized, err null, fee 10,000 lamports, sent via MagicBlock devnet RPC (`rpc.magicblock.app/devnet`)
- Instructions in one tx: create vault account → Memo naming TickVault/demo/repo → **delegate** instruction to the MagicBlock Delegation Program `DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh`, validator `MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd` (devnet-us)
- Vault account: `9LAdoEwu9PA5HR6cZojTrq336CpQHg7F6jonPfpvdNAP` (64 bytes, owner = Delegation Program)
  - Explorer: https://explorer.solana.com/address/9LAdoEwu9PA5HR6cZojTrq336CpQHg7F6jonPfpvdNAP?cluster=devnet
- Payer (throwaway devnet keypair, airdrop-funded): `Fe9ZfFVeYQBni8mbMPf2oK3cam6sUt2FrZihsxERNXBw`

## 2. Router confirms delegation
```bash
curl -s -X POST https://devnet-router.magicblock.app -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getDelegationStatus","params":["9LAdoEwu9PA5HR6cZojTrq336CpQHg7F6jonPfpvdNAP"]}'
# {"result":{"isDelegated":true,"fqdn":"https://devnet-us.magicblock.app/",
#  "delegationRecord":{"authority":"MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd",
#  "owner":"DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh","delegationSlot":534698067,"lamports":594400}}}
```

## 3. Ephemeral Rollup transaction (zero fee)
- ER signature: `2otJTqCksVws5k9KTSbqtC6vArykFzGukSVFA3ByhD789XFMXX6VXRVwzY4RrGJ7Mvjso8mZi2Zu6pAoDRWpBj39`
- Sent to the router-returned fqdn `https://devnet-us.magicblock.app`, finalized at ER slot 1362770868, **fee 0**, memo signed by payer + delegated vault account. Verify via `getTransaction` on that endpoint (ER txs do not appear on the Solana base-layer explorer).

## Honest scope of this proof
- ✅ Real: devnet account creation, a real MagicBlock **delegation** of the vault account to the devnet-us ER validator, router `isDelegated:true`, and a zero-fee ER transaction referencing the delegated account.
- ⚠️ The delegated account is a signer keypair account created with the Delegation Program as owner and delegated directly — it is **not** a PDA of a deployed TickVault Anchor program. The Anchor program in `programs/tickvault/` is still an uncompiled sketch (no Rust/Anchor toolchain in the build env), so game logic (allocate/settle/VRF) is not yet executing onchain.
- Next step remains: `anchor build` + devnet deploy, delegate the program's vault PDA via CPI, VRF event card, oracle feed.
