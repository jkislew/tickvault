"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { outcomeOf, moveBps, outcomeBps, payout, payoutPositions, poolTotal,
        impliedMultiplier, badgeForStreak, simulateRound, EVENTS, ASSETS } = require("../app.js");

test("outcome boundaries: exactly ±0.35% is FLAT, beyond is UP/DOWN", () => {
  assert.equal(outcomeOf(10000, 10035), "FLAT");
  assert.equal(outcomeOf(10000, 9965), "FLAT");
  assert.equal(outcomeOf(10000, 10036), "UP");
  assert.equal(outcomeOf(10000, 9964), "DOWN");
  assert.equal(outcomeOf(100, 100), "FLAT");
});

test("bps parity with Anchor sketch (truncation toward zero, 35 bps band)", () => {
  assert.equal(moveBps(10000, 10035), 35);
  assert.equal(moveBps(10000, 9965), -35);
  assert.equal(moveBps(300, 299), -33); // -33.33 truncates toward zero, like Rust i64 division
  assert.equal(outcomeBps(10000, 10035), "FLAT");
  assert.equal(outcomeBps(10000, 10040), "UP");
  assert.equal(outcomeBps(10000, 9950), "DOWN");
  // float and bps paths agree on representative scaled prices
  for (const end of [9900, 9964, 9965, 10000, 10035, 10036, 10100])
    assert.equal(outcomeOf(10000, end), outcomeBps(10000, end), `end=${end}`);
});

test("parimutuel payout: pro-rata, zero fee, losers and empty pools get 0", () => {
  const pools = { UP: 100, FLAT: 50, DOWN: 50 }; // total 200
  assert.equal(payout(25, pools, "UP", "UP"), 50);
  assert.equal(payout(25, pools, "UP", "DOWN"), 0);
  assert.equal(payout(0, pools, "UP", "UP"), 0);
  assert.equal(payout(10, { UP: 0, FLAT: 0, DOWN: 0 }, "UP", "UP"), 0);
  assert.equal(impliedMultiplier(pools, "UP"), 2);
  assert.equal(impliedMultiplier(pools, "FLAT"), 4);
  assert.equal(impliedMultiplier({ UP: 0, FLAT: 1, DOWN: 1 }, "UP"), null);
});

test("payout conservation: winners never receive more than the pool (floor dust only)", () => {
  for (let seed = 0; seed < 200; seed++) {
    const sim = simulateRound("cons-" + seed, "SOL", 112);
    const pools = { UP: 25, FLAT: 0, DOWN: 0 };
    sim.botPicks.forEach((b) => (pools[b.side] += b.amt));
    const winners = [{ amt: 25, side: "UP" }, ...sim.botPicks];
    const paid = winners.reduce((s, p) => s + payout(p.amt, pools, sim.outcome, p.side), 0);
    assert.ok(paid <= poolTotal(pools), `seed ${seed}: paid ${paid} > pool ${poolTotal(pools)}`);
    if (pools[sim.outcome] > 0)
      assert.ok(poolTotal(pools) - paid < winners.length, "only floor dust may remain");
    else assert.equal(paid, 0); // nobody backed the winner: pool rolls over in production
  }
});

test("hedge positions: opening call + hedge tap settle together", () => {
  const pools = { UP: 75, FLAT: 13, DOWN: 50 }; // you: 25 UP + 13 FLAT hedge
  const mine = [{ side: "UP", amt: 25 }, { side: "FLAT", amt: 13 }];
  assert.equal(payoutPositions(mine, pools, "FLAT"), 138); // sole FLAT holder takes all
  assert.equal(payoutPositions(mine, pools, "UP"), 46);    // floor(25/75*138)
  assert.equal(payoutPositions(mine, pools, "DOWN"), 0);
});

test("simulateRound is deterministic per seed (commit-reveal replay) and varies by seed", () => {
  const a = simulateRound("replay-me", "SOL", 112);
  const b = simulateRound("replay-me", "SOL", 112);
  assert.deepEqual(a.series, b.series);
  assert.equal(a.outcome, b.outcome);
  assert.equal(a.event.name, b.event.name);
  assert.deepEqual(a.botPicks, b.botPicks);
  const c = simulateRound("another-seed", "SOL", 112);
  assert.notDeepEqual(a.series, c.series);
});

test("simulateRound shape: series length, event timing, valid outcome/event/asset", () => {
  for (const asset of ASSETS) {
    const sim = simulateRound("shape", asset.id, 38); // 15s judge mode
    assert.equal(sim.series.length, 39);
    assert.equal(sim.eventTick, Math.floor(38 * 0.55));
    assert.ok(["UP", "FLAT", "DOWN"].includes(sim.outcome));
    assert.ok(EVENTS.some((e) => e.name === sim.event.name));
    assert.ok(sim.series.every((p) => p > 0 && Number.isFinite(p)));
    assert.equal(sim.outcome, outcomeOf(sim.startPrice, sim.endPrice));
  }
});

test("outcome distribution is sane over many seeds (all three sides occur)", () => {
  const counts = { UP: 0, FLAT: 0, DOWN: 0 };
  for (let i = 0; i < 600; i++) counts[simulateRound("dist-" + i, "SOL", 112).outcome]++;
  for (const side of ["UP", "FLAT", "DOWN"])
    assert.ok(counts[side] > 40, `${side} occurred only ${counts[side]}/600`);
});

test("badges by streak", () => {
  assert.equal(badgeForStreak(0), null);
  assert.match(badgeForStreak(1), /Vault Winner/);
  assert.match(badgeForStreak(2), /Hot Streak/);
  assert.match(badgeForStreak(5), /Vault Legend/);
});
