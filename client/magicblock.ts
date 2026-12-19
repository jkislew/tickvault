// TickVault client wiring (reference, not bundled in the static demo).
// Endpoints per MagicBlock docs:
//   Router:      https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/magic-router
//   Anchor guide:https://docs.magicblock.gg/pages/ephemeral-rollups-ers/how-to-guide/anchor
// Install when building the full client:
//   npm i @solana/web3.js @coral-xyz/anchor @magicblock-labs/ephemeral-rollups-sdk
import { Connection, PublicKey } from "@solana/web3.js";
// import { ConnectionMagicRouter, DELEGATION_PROGRAM_ID } from "@magicblock-labs/ephemeral-rollups-sdk";

export const DEVNET_BASE_RPC = "https://rpc.magicblock.app/devnet";
export const DEVNET_ROUTER = "https://devnet-router.magicblock.app";
export const DEVNET_ER = "https://devnet.magicblock.app"; // or fqdn from getDelegationStatus
export const DELEGATION_PROGRAM_ID = new PublicKey(
  "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
);

/** Ask the Magic Router whether an account is delegated, and to which ER. */
export async function getDelegationStatus(account: PublicKey) {
  const res = await fetch(DEVNET_ROUTER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "getDelegationStatus",
      params: [account.toBase58()],
    }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`getDelegationStatus: ${JSON.stringify(json.error)}`);
  // If isDelegated, route ER traffic to result.fqdn (region endpoint) — do not
  // hardcode a generic ER endpoint when the router returns one.
  return json.result as { isDelegated: boolean; fqdn?: string };
}

/**
 * Full flow once the Anchor program is built + deployed to devnet:
 * 1. base = new Connection(DEVNET_BASE_RPC)  -> initialize + delegate vault PDA
 * 2. router = new ConnectionMagicRouter(DEVNET_ROUTER, { wsEndpoint: "wss://devnet-router.magicblock.app" })
 *    -> allocate() taps route to the ER automatically (zero-fee)
 * 3. VRF request mid-round draws the event card
 * 4. settle() commits + undelegates; winners claim on Solana, badge minted
 */
export const baseConnection = () => new Connection(DEVNET_BASE_RPC, "confirmed");
export const erConnection = () => new Connection(DEVNET_ER, "confirmed");

/** Router identity + its ER fqdn. Verified live 2026-12-19 from the build VM:
 *  identity MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd, fqdn https://devnet-us.magicblock.app/ */
export async function getRouterIdentity() {
  const res = await fetch(DEVNET_ROUTER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getIdentity" }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`getIdentity: ${JSON.stringify(json.error)}`);
  return json.result as { identity: string; fqdn: string };
}
