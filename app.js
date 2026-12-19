"use strict";
/* TickVault demo logic. Pure helpers exported for node tests (test/app.test.js).
   Demo honesty: price path, bots and the event draw are simulated locally from a
   seeded RNG. The seed's SHA-256 commitment is shown BEFORE the round and the seed
   is revealed after settlement, so any round can be replayed/audited (?seed=...).
   Production replaces that commit-reveal with MagicBlock VRF + an oracle feed. */
const FLAT_BAND = 0.0035; // ±0.35%
const FLAT_BAND_BPS = 35; // same constant as programs/tickvault (FLAT_BAND_BPS)
const SIDES = ["UP", "FLAT", "DOWN"];

function outcomeOf(start, end) {
  const m = (end - start) / start;
  return Math.abs(m) <= FLAT_BAND ? "FLAT" : m > 0 ? "UP" : "DOWN";
}
/* Integer bps, truncating toward zero — mirrors the Anchor sketch exactly:
   ((end - start) * 10_000 / start) as i64. Prices are scaled integers onchain. */
function moveBps(start, end) {
  return Math.trunc(((end - start) * 10000) / start);
}
function outcomeBps(start, end) {
  const b = moveBps(start, end);
  return Math.abs(b) <= FLAT_BAND_BPS ? "FLAT" : b > 0 ? "UP" : "DOWN";
}
const poolTotal = (pools) => pools.UP + pools.FLAT + pools.DOWN;
/* Parimutuel: winners split the whole pool pro-rata, zero fee (floor = dust stays). */
function payout(stake, pools, winner, side) {
  if (side !== winner || pools[winner] <= 0 || stake <= 0) return 0;
  return Math.floor((stake / pools[winner]) * poolTotal(pools));
}
/* A player may hold several positions (opening call + one hedge tap). */
function payoutPositions(positions, pools, winner) {
  return positions.reduce((sum, p) => sum + payout(p.amt, pools, winner, p.side), 0);
}
function impliedMultiplier(pools, side) {
  return pools[side] > 0 ? poolTotal(pools) / pools[side] : null;
}
function badgeForStreak(streak) {
  return streak >= 3 ? "👑 Vault Legend" : streak === 2 ? "🔥 Hot Streak" : streak === 1 ? "🎖 Vault Winner" : null;
}

const ASSETS = [
  { id: "SOL", label: "SOL / USD", base: 172, vol: 1 },
  { id: "JUP", label: "JUP / USD", base: 0.82, vol: 1.35 },
  { id: "BONK", label: "BONK / USD", base: 0.000021, vol: 1.9 },
];
const EVENTS = [
  { name: "🐋 Whale Splash", drift: 0.00012, vol: 2.2, desc: "A whale market-buys. Drift turns sharply up." },
  { name: "🌊 Rug Wave", drift: -0.00012, vol: 2.2, desc: "Liquidity pulls. Drift turns sharply down." },
  { name: "🌙 Moon Tide", drift: 0.00007, vol: 1.4, desc: "Momentum builds upward." },
  { name: "🧊 Freeze Frame", drift: 0, vol: 0.25, desc: "The book freezes. FLAT suddenly looks smart." },
  { name: "⚡ Volatility Storm", drift: 0, vol: 3.2, desc: "No direction, pure chaos. Hold on." },
];

/* Deterministic RNG so a revealed seed replays the exact round. */
function hashSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function mulberry32(seedInt) {
  let a = seedInt >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* One full simulated round, fully determined by (seed, assetId, ticks).
   Event card lands at ~55% of the round (≈20s left in a 45s round). */
function simulateRound(seed, assetId, ticks) {
  const asset = ASSETS.find((a) => a.id === assetId) || ASSETS[0];
  const rng = mulberry32(hashSeed(seed));
  const botPicks = ["ReefWhale", "SnipeQueen", "DegenOtter", "PaperHands", "MoonMole"].map((name) => ({
    name, side: SIDES[Math.floor(rng() * 3)], amt: [10, 25, 50][Math.floor(rng() * 3)],
  }));
  const startPrice = asset.base * (0.94 + rng() * 0.12);
  let price = startPrice, drift = (rng() - 0.5) * 0.00016, vol = asset.vol;
  const eventTick = Math.floor(ticks * 0.55);
  const event = EVENTS[Math.floor(rng() * EVENTS.length)];
  const series = [price];
  for (let t = 1; t <= ticks; t++) {
    if (t === eventTick) { drift += event.drift; vol = asset.vol * event.vol; }
    price *= 1 + drift + (rng() - 0.5) * 0.0011 * vol;
    series.push(price);
  }
  return { asset, botPicks, startPrice, endPrice: price, series, event, eventTick,
           outcome: outcomeOf(startPrice, price) };
}

if (typeof module !== "undefined") {
  module.exports = { FLAT_BAND, FLAT_BAND_BPS, SIDES, ASSETS, EVENTS, outcomeOf, moveBps,
    outcomeBps, poolTotal, payout, payoutPositions, impliedMultiplier, badgeForStreak,
    hashSeed, mulberry32, simulateRound };
}

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem("tickvault:" + k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("tickvault:" + k, JSON.stringify(v)); } catch {} },
  };
  let balance = store.get("balance", 1000), badges = store.get("badges", []),
      streak = store.get("streak", 0), history = store.get("history", []);
  let stake = 25, call = "UP", assetId = "SOL", seconds = 45, running = false;
  let pools = { UP: 0, FLAT: 0, DOWN: 0 }, positions = [], hedged = false, sim = null, tickMs = 400;
  const bots = ["ReefWhale", "SnipeQueen", "DegenOtter", "PaperHands", "MoonMole"]
    .map((name) => ({ name, score: 1000 }));
  let myScore = 1000;
  /* Commit-reveal: seed fixed + hash shown before the round; revealed at settle. */
  let nextSeed = params.get("seed") || Math.random().toString(36).slice(2, 10);
  if (params.get("asset")) assetId = params.get("asset");

  async function sha256Hex(s) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  async function armCommitment() {
    $("commit").textContent = "Seed commitment (SHA-256, shown before the round): " +
      (await sha256Hex(nextSeed)).slice(0, 24) + "…  ·  seed revealed at settlement for replay";
  }
  const fmt = (p) => "$" + (p < 0.01 ? p.toFixed(8) : p < 10 ? p.toFixed(4) : p.toFixed(2));

  function pickRow(el, values, current, onPick, label) {
    el.innerHTML = "";
    values.forEach((v) => {
      const b = document.createElement("button");
      b.textContent = label ? label(v) : v;
      if (v === current) b.className = "sel";
      b.onclick = () => { if (!running) { onPick(v); pickRow(el, values, v, onPick, label); } };
      el.appendChild(b);
    });
  }
  pickRow($("stakes"), [10, 25, 50, 100], stake, (v) => (stake = v));
  pickRow($("assets"), ASSETS.map((a) => a.id), assetId, (v) => { assetId = v; $("asset").textContent = ASSETS.find((a) => a.id === v).label + " (simulated feed)"; });
  pickRow($("durations"), [45, 15], seconds, (v) => (seconds = v), (v) => v + "s" + (v === 15 ? " judge mode" : ""));
  $("asset").textContent = (ASSETS.find((a) => a.id === assetId) || ASSETS[0]).label + " (simulated feed)";
  document.querySelectorAll(".call").forEach((b) => b.onclick = () => {
    call = b.dataset.call;
    document.querySelectorAll(".call").forEach((c) => c.classList.toggle("sel", c === b));
  });
  document.querySelector('[data-call="UP"]').classList.add("sel");
  document.addEventListener("keydown", (e) => {
    const map = { 1: "UP", 2: "FLAT", 3: "DOWN" };
    if (map[e.key]) document.querySelector(`[data-call="${map[e.key]}"]`).click();
    if (e.code === "Space" && !running) { e.preventDefault(); $("start").click(); }
  });

  function log(m) { $("log").textContent = m; }
  function renderBoard() {
    const rows = [...bots, { name: "You", score: myScore }].sort((a, b) => b.score - a.score);
    $("board").innerHTML = "<tr><th>#</th><th>Player</th><th>Chips</th></tr>" +
      rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.name}</td><td>${r.score}</td></tr>`).join("");
  }
  function renderPools(livePrice) {
    $("bal").textContent = balance;
    const total = poolTotal(pools);
    SIDES.forEach((k) => {
      $("pool" + k).textContent = pools[k];
      const mult = impliedMultiplier(pools, k);
      $("odds" + k).textContent = total && mult ? `${Math.round((pools[k] / total) * 100)}% · ${mult.toFixed(2)}×` : "—";
      $("bar" + k).style.width = total ? (pools[k] / total) * 100 + "%" : "0%";
    });
    if (sim && livePrice) {
      const nowWin = outcomeOf(sim.startPrice, livePrice);
      $("potential").textContent = `If it ended now: ${nowWin} wins → you collect ${payoutPositions(positions, pools, nowWin)} chips.`;
    }
  }
  function renderBadges() {
    $("badges").innerHTML = badges.length
      ? badges.map((b) => `<span class="badge">${b}</span>`).join("")
      : '<span class="mut">Win a round to mint your first badge (demo: local; production: Solana asset).</span>';
  }
  function renderHistory() {
    $("history").innerHTML = history.length
      ? "<tr><th>Asset</th><th>Move</th><th>Winner</th><th>You</th><th>Replay</th></tr>" + history.slice(0, 6).map((h) =>
          `<tr><td>${h.asset}</td><td>${h.move}%</td><td>${h.winner}</td><td>${h.net >= 0 ? "+" : ""}${h.net}</td>` +
          `<td><a href="?seed=${encodeURIComponent(h.seed)}&asset=${h.asset}">seed</a></td></tr>`).join("")
      : '<tr><td class="mut">No rounds yet this device.</td></tr>';
  }
  function draw(upto) {
    const c = $("chart"), x = c.getContext("2d"), series = sim.series.slice(0, upto + 1);
    x.clearRect(0, 0, c.width, c.height);
    if (series.length < 2) return;
    const lo = Math.min(...series, sim.startPrice * 0.996), hi = Math.max(...series, sim.startPrice * 1.004);
    const pad = (hi - lo) * 0.12 + 1e-12;
    const Y = (p) => c.height - ((p - lo + pad) / (hi - lo + 2 * pad)) * c.height;
    x.fillStyle = "rgba(255,179,71,.10)"; // FLAT band ±0.35%
    x.fillRect(0, Y(sim.startPrice * (1 + FLAT_BAND)), c.width, Y(sim.startPrice * (1 - FLAT_BAND)) - Y(sim.startPrice * (1 + FLAT_BAND)));
    x.strokeStyle = "#ffb347"; x.setLineDash([5, 5]); x.beginPath();
    x.moveTo(0, Y(sim.startPrice)); x.lineTo(c.width, Y(sim.startPrice)); x.stroke(); x.setLineDash([]);
    x.strokeStyle = series[series.length - 1] >= sim.startPrice ? "#37e0a0" : "#ff6b7a";
    x.lineWidth = 2.5; x.beginPath();
    series.forEach((p, i) => { const px = (i / (sim.series.length - 1)) * c.width; i ? x.lineTo(px, Y(p)) : x.moveTo(px, Y(p)); });
    x.stroke();
  }

  $("start").onclick = () => {
    if (running) return;
    if (stake > balance) { log("Not enough chips — lower your stake or reset the demo balance."); return; }
    running = true; hedged = false; $("start").disabled = true; $("hedge").style.display = "none";
    const ticks = Math.round((seconds * 1000) / tickMs);
    sim = simulateRound(nextSeed, assetId, ticks);
    balance -= stake; positions = [{ side: call, amt: stake }];
    pools = { UP: 0, FLAT: 0, DOWN: 0 }; pools[call] += stake;
    sim.botPicks.forEach((b) => (pools[b.side] += b.amt));
    $("event").textContent = "Event card incoming…";
    $("result").textContent = "";
    log(`Round live on ${sim.asset.label}. You: ${stake} on ${call}. Bots: ` +
        sim.botPicks.map((b) => `${b.name} ${b.amt} ${b.side}`).join(" · ") +
        ". On the ER each of these taps is a zero-fee, ~10ms state transition.");
    renderPools(sim.startPrice);
    let tick = 0;
    const iv = setInterval(() => {
      tick++;
      const price = sim.series[tick];
      $("price").textContent = fmt(price);
      const m = (price - sim.startPrice) / sim.startPrice;
      $("move").textContent = (m >= 0 ? "+" : "") + (m * 100).toFixed(2) + "% · " + moveBps(sim.startPrice, price) + " bps";
      $("move").className = "pill " + (m >= 0 ? "up" : "down");
      $("timer").textContent = Math.max(0, Math.ceil(seconds - (tick * tickMs) / 1000));
      $("progress").style.width = (tick / ticks) * 100 + "%";
      if (tick === sim.eventTick) {
        $("event").textContent = sim.event.name + " (VRF draw in production)";
        log(`Event card: ${sim.event.name} — ${sim.event.desc} One hedge tap unlocked: add chips on another side. ` +
            "This second tap is exactly what gasless ER execution + session keys make free of fees and popups.");
        showHedge();
      }
      draw(tick); renderPools(price);
      if (tick >= ticks) { clearInterval(iv); settle(); }
    }, tickMs);
  };

  function showHedge() {
    const amt = Math.ceil(stake / 2), box = $("hedge");
    box.style.display = "block";
    box.innerHTML = `<p class="mut">Hedge tap (once, +${amt} chips):</p>`;
    SIDES.filter((s) => s !== call).forEach((s) => {
      const b = document.createElement("button");
      b.textContent = `+${amt} ${s}`;
      b.onclick = () => {
        if (hedged || amt > balance) { log(hedged ? "Hedge already used." : "Not enough chips to hedge."); return; }
        hedged = true; balance -= amt; positions.push({ side: s, amt }); pools[s] += amt;
        box.style.display = "none";
        log(`Hedge placed: +${amt} on ${s}. Two taps, zero fees — the Ephemeral Rollup pitch in one button.`);
        renderPools(sim.series[Math.min(sim.series.length - 1, sim.eventTick + 1)]);
      };
      box.appendChild(b);
    });
  }

  function settle() {
    running = false; $("start").disabled = false; $("hedge").style.display = "none";
    const win = sim.outcome, mine = payoutPositions(positions, pools, win);
    const staked = positions.reduce((a, p) => a + p.amt, 0);
    balance += mine; myScore += mine - staked;
    sim.botPicks.forEach((bp) => { const bot = bots.find((b) => b.name === bp.name); bot.score += payout(bp.amt, pools, win, bp.side) - bp.amt; });
    streak = mine > 0 ? streak + 1 : 0;
    const badge = badgeForStreak(streak);
    if (badge) badges.push(badge);
    const move = ((sim.endPrice - sim.startPrice) / sim.startPrice * 100).toFixed(2);
    history.unshift({ asset: assetId, move, winner: win, net: mine - staked, seed: nextSeed });
    store.set("balance", balance); store.set("badges", badges); store.set("streak", streak); store.set("history", history.slice(0, 20));
    $("result").innerHTML = `Final move <b>${move}%</b> (${moveBps(sim.startPrice, sim.endPrice)} bps) → <b>${win}</b> wins. ` +
      (mine > 0 ? `You collect <b>${mine}</b> chips (staked ${staked}, zero fee)${badge ? " and mint " + badge : ""}.`
                : `Your ${staked} chips go to the ${win} side.`) + ` Balance: <b>${balance}</b>`;
    log(`Seed revealed: ${nextSeed} — replay this exact round via ?seed=${nextSeed}&asset=${assetId}. ` +
        "Settlement point onchain: commit vault state from the ER and undelegate; balances + badge land on Solana.");
    nextSeed = Math.random().toString(36).slice(2, 10); armCommitment();
    renderPools(); renderBoard(); renderBadges(); renderHistory();
  }

  $("reset").onclick = () => {
    if (running) return;
    balance = 1000; badges = []; streak = 0; history = []; myScore = 1000;
    bots.forEach((b) => (b.score = 1000));
    ["balance", "badges", "streak", "history"].forEach((k) => store.set(k, k === "balance" ? 1000 : k === "streak" ? 0 : []));
    renderPools(); renderBoard(); renderBadges(); renderHistory(); log("Demo reset: 1000 play chips.");
  };

  async function rpc(url, method, params) {
    const t0 = performance.now(), ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" },
        signal: ctrl.signal, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params || [] }) });
      const j = await r.json();
      return { ms: Math.round(performance.now() - t0), result: j.result, error: j.error };
    } finally { clearTimeout(to); }
  }
  $("ping").onclick = async () => {
    $("pingout").textContent = "Pinging…";
    const lines = [];
    try {
      const id = await rpc("https://devnet-router.magicblock.app", "getIdentity");
      lines.push(id.error ? `Magic Router getIdentity error: ${JSON.stringify(id.error)}`
        : `✅ Magic Router (devnet) identity <b>${id.result.identity}</b> · ER fqdn ${id.result.fqdn} · ${id.ms}ms`);
    } catch (e) { lines.push("Magic Router unreachable from this browser/network: " + e.message); }
    try {
      const d = await rpc("https://devnet-router.magicblock.app", "getDelegationStatus",
        ["DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"]);
      lines.push(`✅ Router getDelegationStatus(delegation program): ${JSON.stringify(d.result ?? d.error)} · ${d.ms}ms`);
    } catch (e) { lines.push("Delegation check failed: " + e.message); }
    try {
      const s = await rpc("https://rpc.magicblock.app/devnet", "getSlot");
      lines.push(`✅ MagicBlock devnet base RPC getSlot: <b>${s.result ?? JSON.stringify(s.error)}</b> · ${s.ms}ms`);
    } catch (e) { lines.push("Base RPC unreachable: " + e.message); }
    $("pingout").innerHTML = lines.join("<br>");
  };

  renderBoard(); renderPools(); renderBadges(); renderHistory(); armCommitment();
  if (params.get("seed")) log(`Replay mode: seed ${nextSeed} loaded — press Start to re-run that exact round (bots, path, event card).`);
}
