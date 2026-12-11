// ClearBid engine. Pure functions, no keys, no execution. Paper only.
(function (root) {
  "use strict";
  const HOUR = 3600e3;
  const num = v => (typeof v === "number" && Number.isFinite(v)) ? v : null;
  const pos = v => { const n = num(v); return n !== null && n > 0 ? n : null; };
  function escapeHtml(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function discountPct(poolPrice, nav) {
    poolPrice = pos(poolPrice); nav = pos(nav);
    if (poolPrice === null || nav === null) return null;
    return (nav - poolPrice) / nav * 100;
  }
  function navAgeHours(updatedAt, now) {
    const t = Date.parse(updatedAt); now = num(now) ?? Date.now();
    if (!Number.isFinite(t)) return null;
    const age = (now - t) / HOUR;
    // Future timestamps beyond 5 min clock skew are untrusted, not fresh.
    return age < -5 / 60 ? null : Math.max(0, age);
  }
  function safeSize(liquidityUsd, perTradeCap) {
    liquidityUsd = pos(liquidityUsd);
    if (liquidityUsd === null) return 0;
    const cap = perTradeCap === Infinity ? Infinity : pos(perTradeCap);
    if (cap === null) return 0;
    return Math.min(cap, liquidityUsd * 0.01);
  }
  function riskLabel(t) {
    if (!pos(t.nav_price) || !pos(t.poolPrice)) return "trap";
    const age = navAgeHours(t.nav_price_updated_at, t.now || Date.now());
    if ((t.paused_features || []).length) return "trap";
    if (!pos(t.liquidityUsd) || t.liquidityUsd < 25000) return "trap";
    if (age === null || age > 72) return "trap";
    if (t.liquidityUsd < 150000 || age > 24) return "watch";
    return "safe";
  }
  function score(t) {
    // Ranking heuristic, stated openly. Not a price prediction.
    const d = discountPct(t.poolPrice, t.nav_price);
    const age = navAgeHours(t.nav_price_updated_at, t.now || Date.now());
    let s = 0; const parts = {};
    parts.discount = d === null ? 0 : Math.max(-20, Math.min(40, d * 12));
    parts.liquidity = pos(t.liquidityUsd) ? Math.min(30, Math.log10(t.liquidityUsd) * 5 - 12) : 0;
    parts.pendingAction = t.pendingAction ? 12 : 0;
    parts.supplyGrowth = num(t.supplyGrowthPct) !== null ? Math.max(0, Math.min(10, t.supplyGrowthPct * 2)) : 0;
    parts.freshness = age === null ? -15 : age <= 6 ? 8 : age <= 24 ? 3 : age <= 72 ? -5 : -20;
    for (const k in parts) s += parts[k];
    return { total: Math.round(s * 10) / 10, parts };
  }
  function whyCard(t, mandate) {
    const d = discountPct(t.poolPrice, t.nav_price);
    const age = navAgeHours(t.nav_price_updated_at, t.now || Date.now());
    const label = riskLabel(t);
    const safe = safeSize(t.liquidityUsd, mandate && mandate.perTradeCap);
    const plain = (t.name || t.symbol) + " is a token that tracks the real " +
      (t.name || t.symbol) + " share. One token is worth about " +
      (pos(t.multiplier) ? t.multiplier.toFixed(4) : "1.0000") + " shares right now. " +
      "That number moves when dividends are reinvested, so your balance stays the same while your share value grows.";
    const whyNow = [];
    if (d !== null) whyNow.push(d >= 0
      ? "Pool price $" + t.poolPrice.toFixed(2) + " is " + d.toFixed(2) + "% below the official Chainlink value $" + t.nav_price.toFixed(2) + ". You would pay less than the tracked share value."
      : "Pool price $" + t.poolPrice.toFixed(2) + " is " + Math.abs(d).toFixed(2) + "% above the official Chainlink value $" + t.nav_price.toFixed(2) + ". You would overpay today.");
    if (t.pendingAction) whyNow.push("A " + String(t.pendingAction.description || "corporate action").toLowerCase() + " is announced and not yet applied. The multiplier will move, and most agents will misprice it.");
    if (num(t.supplyGrowthPct)) whyNow.push("Token supply grew " + t.supplyGrowthPct.toFixed(2) + "% since your first visit. New tokens are minted when demand arrives.");
    if (pos(t.liquidityUsd)) whyNow.push("Pool depth is $" + Math.round(t.liquidityUsd).toLocaleString() + ", so exiting a small position is realistic.");
    const cg = t.coingecko && typeof t.coingecko === "object" ? t.coingecko : null;
    if (cg && pos(cg.price_usd)) {
      let line = "CoinGecko market check: $" + cg.price_usd.toFixed(2);
      if (num(cg.change_24h_pct) !== null) line += ", " + (cg.change_24h_pct >= 0 ? "up " : "down ") + Math.abs(cg.change_24h_pct).toFixed(2) + "% in 24 hours";
      if (pos(cg.volume_24h_usd)) line += ", $" + Math.round(cg.volume_24h_usd).toLocaleString() + " traded in 24 hours";
      if (pos(cg.market_cap_usd)) line += ", market cap $" + Math.round(cg.market_cap_usd).toLocaleString();
      whyNow.push(line + ". Source CoinGecko, fetched " + String(t.coingeckoFetchedAt || "with the reference data") + ".");
    }
    const risks = [];
    if (!cg || !pos(cg.price_usd)) risks.push("No CoinGecko market coverage for this token, so there is no independent price, volume or market cap check. Treat the pool price as unconfirmed.");
    if (label === "trap") risks.push("Risk label TRAP. " + (!t.nav_price ? "No official value feed, so cheap cannot be proven." : !pos(t.liquidityUsd) || t.liquidityUsd < 25000 ? "Pool is too thin. Selling could crash your own price." : "Official value is too old to trust."));
    if (age !== null && age > 24) risks.push("Official value is " + age.toFixed(1) + " hours old. US markets close at night and weekends, and the feed freezes at the last value.");
    if (d !== null && d < 0) risks.push("You are paying a premium over official value. The gap can close against you.");
    risks.push("Tokenised stocks are certificates over shares held in custody, not the share itself. Issuer and jurisdiction rules apply.");
    return {
      symbol: t.symbol, label, score: score(t).total, discountPct: d, navAgeHours: age,
      safeSizeUsd: Math.round(safe), plain, whyNow, risks,
      exitRule: "Sell the paper position if the discount closes to under 0.1%, the official value goes stale past 72 hours, liquidity drops under $25,000, or the kill switch is pressed. Admit the pick was wrong if pool price falls 5% below entry with no discount left.",
      terms: "NAV means the official tracked value of the share. Multiplier means how many shares one token represents. Liquidity means how much money sits in the pool for buying and selling."
    };
  }
  function oracleVerdict(query, tokens, mandate, now) {
    now = now || Date.now();
    const q = String(query || "").trim().toLowerCase();
    const byAddr = tokens.find(t => (t.contract_address || "").toLowerCase() === q);
    const bySymbol = tokens.find(t => (t.symbol || "").toLowerCase() === q);
    if (!byAddr && q.startsWith("0x")) {
      return { verdict: "BLOCK", reason: "Copycat risk. This contract is not in the official Coinbase tokenised stock list. A matching ticker proves nothing. Do not buy.", canonical: false };
    }
    const t = byAddr || bySymbol;
    if (!t) return { verdict: "BLOCK", reason: "Not found in the official Coinbase tokenised stock list.", canonical: false };
    const age = navAgeHours(t.nav_price_updated_at, now);
    const checks = [
      { name: "Canonical contract", ok: true, detail: t.contract_address },
      { name: "Paused features", ok: !(t.paused_features || []).length, detail: (t.paused_features || []).join(", ") || "none paused" },
      { name: "Multiplier", ok: pos(t.multiplier) !== null, detail: String(pos(t.multiplier) ?? "invalid") + " shares per token" },
      { name: "Official value age", ok: age !== null && age <= 72, detail: age === null ? "no NAV feed or untrusted timestamp" : age.toFixed(1) + " hours old, $" + (pos(t.nav_price) || 0).toFixed(2) },
      { name: "Safe size", ok: safeSize(t.liquidityUsd, mandate && mandate.perTradeCap) > 0, detail: "$" + Math.round(safeSize(t.liquidityUsd, mandate && mandate.perTradeCap)).toLocaleString() + " at 1% of pool depth, capped by your mandate" }
    ];
    if (!byAddr) checks.unshift({ name: "Contract verified by address", ok: false, detail: "Symbol match only. Paste the contract address; a copycat can share this ticker." });
    const blocked = checks.some(c => !c.ok) || riskLabel({ ...t, now }) === "trap";
    return { verdict: blocked ? "BLOCK" : "CLEAR", symbol: t.symbol, canonical: true, checks,
      reason: blocked ? "One or more safety checks failed. See checks." : "Canonical, live, fresh enough, and sized safely." };
  }
  function guardrail(trade, mandate, spentToday) {
    trade = trade || {}; mandate = mandate || {};
    if (!pos(trade.usd) || !pos(mandate.perTradeCap) || !pos(mandate.dailyCap) || (spentToday !== undefined && (num(spentToday) === null || spentToday < 0)))
      return { ok: false, rule: "invalid mandate", detail: "Amounts and caps must be positive numbers." };
    if (mandate.killSwitch) return { ok: false, rule: "kill switch", detail: "Kill switch is on. Nothing moves." };
    if (mandate.allowlist && mandate.allowlist.length && !mandate.allowlist.map(x => String(x).toUpperCase()).includes(String(trade.symbol || "").toUpperCase()))
      return { ok: false, rule: "allowlist", detail: trade.symbol + " is not on your allowlist." };
    if (trade.usd > mandate.perTradeCap)
      return { ok: false, rule: "per trade cap", detail: "$" + trade.usd + " exceeds your $" + mandate.perTradeCap + " cap." };
    if ((spentToday || 0) + trade.usd > mandate.dailyCap)
      return { ok: false, rule: "daily cap", detail: "Daily cap $" + mandate.dailyCap + " would be exceeded." };
    if (trade.usd > safeSize(trade.liquidityUsd, Infinity))
      return { ok: false, rule: "slippage guard", detail: "Size exceeds 1% of pool depth. You would move your own price." };
    return { ok: true, rule: "mandate", detail: "Inside allowlist, caps and slippage guard. Still needs your approval. This is an alert, not an order." };
  }
  function hashChain(prev, entry) {
    let h = 2166136261; const s = prev + JSON.stringify(entry);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, "0");
  }
  function verifyAudit(entries) {
    if (!Array.isArray(entries)) return false;
    let prev = "0";
    for (const e of entries) {
      if (!e || e.prev !== prev) return false;
      const { hash, ...rest } = e;
      if (hashChain(prev, rest) !== hash) return false;
      prev = hash;
    }
    return true;
  }
  const api = { discountPct, navAgeHours, safeSize, riskLabel, score, whyCard, oracleVerdict, guardrail, hashChain, verifyAudit, escapeHtml };
  if (typeof module !== "undefined") module.exports = api;
  root.ClearBid = api;
})(typeof window !== "undefined" ? window : globalThis);
