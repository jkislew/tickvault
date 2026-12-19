// TickVault — Anchor program SKETCH for Solana Blitz v11.
// STATUS: uncompiled. The build environment had no Rust/Anchor/Solana toolchain,
// the program id below is a placeholder, and nothing is deployed anywhere.
// Patterns follow MagicBlock docs (Ephemeral Rollups with Anchor):
//   initialize on Solana -> delegate PDA -> zero-fee play on ER -> commit/undelegate.
// Docs: https://docs.magicblock.gg/pages/ephemeral-rollups-ers/how-to-guide/anchor
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit_accounts, delegate_account, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegationProgram;

declare_id!("TickVau1t1111111111111111111111111111111111"); // placeholder, replace after `anchor keys sync`

pub const FLAT_BAND_BPS: i64 = 35; // ±0.35%

#[ephemeral]
#[program]
pub mod tickvault {
    use super::*;

    /// Base layer: create the vault PDA for one 45s round.
    pub fn initialize(ctx: Context<Initialize>, round_id: u64, start_price: u64) -> Result<()> {
        let v = &mut ctx.accounts.vault;
        require!(start_price > 0, TickError::BadPrice);
        v.authority = ctx.accounts.payer.key();
        v.round_id = round_id;
        v.start_price = start_price;
        v.pool_up = 0; v.pool_flat = 0; v.pool_down = 0;
        v.winner = 255; v.end_price = 0; v.event_drift_bps = 0;
        v.settled = false; v.bump = ctx.bumps.vault;
        Ok(())
    }

    /// Base layer: hand the vault PDA to the Delegation Program so the ER
    /// validator (devnet Asia/EU/US) can execute allocations gaslessly.
    pub fn delegate(ctx: Context<Delegate>) -> Result<()> {
        delegate_account(
            &ctx.accounts.payer, &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.delegation_program, &ctx.accounts.delegation_record,
            &ctx.accounts.delegation_metadata, &ctx.accounts.buffer,
            &[b"vault", &ctx.accounts.vault.round_id.to_le_bytes(), &[ctx.accounts.vault.bump]],
            ephemeral_rollups_sdk::cpi::DelegateConfig::default(),
        )?;
        Ok(())
    }

    /// Ephemeral Rollup: zero-fee allocation tap. side: 0=UP 1=FLAT 2=DOWN.
    /// Production adds: session-key signer check, per-player position PDA,
    /// and a MagicBlock VRF callback that sets `event_drift_bps` mid-round.
    pub fn allocate(ctx: Context<Allocate>, side: u8, amount: u64) -> Result<()> {
        let v = &mut ctx.accounts.vault;
        require!(!v.settled, TickError::Settled);
        require!(amount > 0, TickError::BadAmount);
        // Opening call and the one hedge tap are both plain allocate() calls:
        // on the ER each is zero-fee, which is the whole point of delegating.
        match side {
            0 => v.pool_up = v.pool_up.checked_add(amount).ok_or(TickError::Overflow)?,
            1 => v.pool_flat = v.pool_flat.checked_add(amount).ok_or(TickError::Overflow)?,
            2 => v.pool_down = v.pool_down.checked_add(amount).ok_or(TickError::Overflow)?,
            _ => return err!(TickError::BadSide),
        }
        Ok(())
    }

    /// Ephemeral Rollup: settle with the final price, then commit state back
    /// to Solana (commit_and_undelegate in the full version).
    pub fn settle(ctx: Context<Settle>, end_price: u64) -> Result<()> {
        let v = &mut ctx.accounts.vault;
        require!(!v.settled, TickError::Settled);
        require!(end_price > 0, TickError::BadPrice);
        v.end_price = end_price;
        let move_bps = ((end_price as i128 - v.start_price as i128) * 10_000
            / v.start_price as i128) as i64;
        v.winner = if move_bps.abs() <= FLAT_BAND_BPS { 1 }
                   else if move_bps > 0 { 0 } else { 2 };
        v.settled = true;
        commit_accounts(&ctx.accounts.payer, vec![&v.to_account_info()],
                        &ctx.accounts.magic_context, &ctx.accounts.magic_program)?;
        Ok(())
    }
}

#[account]
pub struct Vault {
    pub authority: Pubkey,
    pub round_id: u64,
    pub start_price: u64,
    pub pool_up: u64,
    pub pool_flat: u64,
    pub pool_down: u64,
    pub end_price: u64,
    pub event_drift_bps: i64, // set by the MagicBlock VRF callback in production
    pub winner: u8, // 0=UP 1=FLAT 2=DOWN, 255=unsettled
    pub settled: bool,
    pub bump: u8,
}

#[derive(Accounts)]
#[instruction(round_id: u64)]
pub struct Initialize<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + 32 + 8 * 7 + 3,
              seeds = [b"vault", &round_id.to_le_bytes()], bump)]
    pub vault: Account<'info, Vault>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Delegate<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    /// CHECK: PDA being delegated; validated by the delegation CPI.
    #[account(mut)] pub vault: Account<'info, Vault>,
    /// CHECK: delegation record PDA, checked by the Delegation Program.
    #[account(mut)] pub delegation_record: UncheckedAccount<'info>,
    /// CHECK: delegation metadata PDA, checked by the Delegation Program.
    #[account(mut)] pub delegation_metadata: UncheckedAccount<'info>,
    /// CHECK: buffer PDA, checked by the Delegation Program.
    #[account(mut)] pub buffer: UncheckedAccount<'info>,
    pub delegation_program: Program<'info, DelegationProgram>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Allocate<'info> {
    pub player: Signer<'info>,
    #[account(mut)] pub vault: Account<'info, Vault>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    #[account(mut)] pub vault: Account<'info, Vault>,
    /// CHECK: MagicBlock context account, checked by the SDK CPI.
    #[account(mut)] pub magic_context: UncheckedAccount<'info>,
    /// CHECK: MagicBlock program, checked by the SDK CPI.
    pub magic_program: UncheckedAccount<'info>,
}

#[error_code]
pub enum TickError {
    #[msg("vault already settled")] Settled,
    #[msg("side must be 0,1,2")] BadSide,
    #[msg("amount must be > 0")] BadAmount,
    #[msg("price must be > 0")] BadPrice,
    #[msg("pool overflow")] Overflow,
}
