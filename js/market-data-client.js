/**
 * market-data-client.js
 * Reusable frontend market data client.
 * Calls /api/quote and /api/quotes — never calls Alpaca directly.
 *
 * Usage:
 *   MarketData.fetchQuote("NVDA").then(q => console.log(q.price))
 *   MarketData.fetchQuotes(["NVDA","BTC","ETH"]).then(qs => ...)
 */

(function(global) {
  "use strict";

  const API_BASE = "";  // Same origin — uses /api/quote on whatever domain this runs on
  const CLIENT_CACHE = new Map();
  const CLIENT_CACHE_TTL = 15_000; // 15s client-side cache

  // ─── CACHE ─────────────────────────────────────────────────────────────────

  function cGet(k) {
    const e = CLIENT_CACHE.get(k);
    if (!e) return null;
    if (Date.now() - e.ts > CLIENT_CACHE_TTL) { CLIENT_CACHE.delete(k); return null; }
    return e.v;
  }
  function cSet(k, v) { CLIENT_CACHE.set(k, { v, ts: Date.now() }); }

  // ─── FETCH ─────────────────────────────────────────────────────────────────

  async function fetchQuote(symbol) {
    const sym = symbol.trim().toUpperCase();
    const cached = cGet(sym);
    if (cached) return cached;

    const res  = await fetch(`${API_BASE}/api/quote?symbol=${encodeURIComponent(sym)}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "Failed to fetch quote");

    cSet(sym, data);
    return data;
  }

  async function fetchQuotes(symbols) {
    const syms = symbols.map(s => s.trim().toUpperCase());

    // Check which are cached
    const results = {};
    const needed  = [];
    for (const s of syms) {
      const c = cGet(s);
      if (c) results[s] = c;
      else needed.push(s);
    }

    if (needed.length) {
      const res  = await fetch(`${API_BASE}/api/quotes?symbols=${needed.map(encodeURIComponent).join(",")}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error("Batch fetch failed");

      for (const [sym, q] of Object.entries(data.quotes || {})) {
        if (!q.error) cSet(sym, q);
        results[sym] = q;
      }
    }

    return results;
  }

  // ─── FORMAT HELPERS ────────────────────────────────────────────────────────

  function formatPrice(price, assetType) {
    if (price == null) return "—";
    const n = Number(price);
    if (assetType === "crypto" && n < 1)    return "$" + n.toFixed(6);
    if (assetType === "crypto" && n < 100)  return "$" + n.toFixed(4);
    if (n >= 10000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });
    if (n >= 1000)  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return "$" + n.toFixed(2);
  }

  function formatPercent(pct) {
    if (pct == null) return "—";
    const n = Number(pct);
    const sign = n >= 0 ? "+" : "";
    return sign + n.toFixed(2) + "%";
  }

  function formatChange(chg) {
    if (chg == null) return "—";
    const n = Number(chg);
    const sign = n >= 0 ? "+" : "";
    return sign + n.toFixed(2);
  }

  function changeClass(chg) {
    if (chg == null || chg === 0) return "neutral";
    return chg > 0 ? "positive" : "negative";
  }

  function changeArrow(chg) {
    if (chg == null || chg === 0) return "●";
    return chg > 0 ? "▲" : "▼";
  }

  // ─── RENDER HELPERS ────────────────────────────────────────────────────────

  /**
   * Renders quote cards into a container element.
   * Each card has: symbol, name, price, change, percent, market status.
   */
  function renderTickerCards(container, quotes, options = {}) {
    if (!container) return;
    const cards = [];

    for (const [sym, q] of Object.entries(quotes)) {
      if (q.error) {
        cards.push(`
          <div class="mdc-card mdc-card--error" data-symbol="${sym}">
            <div class="mdc-card-symbol">${sym}</div>
            <div class="mdc-card-unavailable">Unavailable</div>
          </div>`);
        continue;
      }

      const cc    = changeClass(q.change);
      const arrow = changeArrow(q.change);
      const badge = q.marketStatus === "open" ? "open" : q.marketStatus === "pre-market" ? "pre" : q.marketStatus === "after-hours" ? "post" : "closed";

      cards.push(`
        <div class="mdc-card mdc-card--${cc}" data-symbol="${sym}" data-type="${q.assetType}">
          <div class="mdc-card-header">
            <span class="mdc-card-symbol">${q.symbol}</span>
            <span class="mdc-card-badge mdc-badge--${badge}">${q.marketStatus || "—"}</span>
          </div>
          <div class="mdc-card-price">${formatPrice(q.price, q.assetType)}</div>
          <div class="mdc-card-change mdc-change--${cc}">
            <span class="mdc-arrow">${arrow}</span>
            <span>${formatChange(q.change)}</span>
            <span>(${formatPercent(q.changePercent)})</span>
          </div>
          <div class="mdc-card-name">${q.name || sym}</div>
          <div class="mdc-card-updated">Updated ${new Date(q.lastUpdated).toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"})}</div>
        </div>`);
    }

    container.innerHTML = cards.join("");
  }

  /**
   * Updates an existing scrolling ticker bar.
   * Expects elements with class .ticker-item and .sym child.
   */
  function updateTickerBar(quotes) {
    document.querySelectorAll(".ticker-item").forEach(item => {
      const symEl = item.querySelector(".sym");
      if (!symEl) return;
      const sym = symEl.textContent.trim().toUpperCase();
      const q   = quotes[sym];
      if (!q || q.error) return;

      const arrow = q.change >= 0 ? "▲" : "▼";
      const cls   = q.change >= 0 ? "up" : "down";
      const pct   = Math.abs(q.changePercent || 0).toFixed(2);
      const price = formatPrice(q.price, q.assetType);
      item.innerHTML = `<span class="sym">${sym}</span>${price}<span class="${cls}">${arrow}${pct}%</span>`;
    });
  }

  // ─── AUTO-REFRESH ──────────────────────────────────────────────────────────

  /**
   * Starts auto-refresh for a list of symbols.
   * Calls onData(quotes) every intervalMs.
   * Returns a stop function.
   */
  function startAutoRefresh(symbols, onData, intervalMs = 20000) {
    const ms = Math.max(15000, intervalMs);

    async function refresh() {
      try {
        const quotes = await fetchQuotes(symbols);
        onData(quotes);
      } catch (e) {
        console.warn("[MarketData] refresh error:", e.message);
      }
    }

    refresh(); // immediate first load
    const id = setInterval(refresh, ms);
    return () => clearInterval(id); // return stop function
  }

  // ─── CSS INJECTION ─────────────────────────────────────────────────────────

  function injectStyles() {
    if (document.getElementById("mdc-styles")) return;
    const style = document.createElement("style");
    style.id = "mdc-styles";
    style.textContent = `
      .mdc-card {
        background: var(--card-bg, #0b1015);
        border: 1px solid var(--border, rgba(0,245,255,0.2));
        border-radius: 8px;
        padding: 16px;
        transition: border-color 0.2s;
        font-family: var(--font, 'Space Mono', monospace);
      }
      .mdc-card--positive { border-left: 3px solid #00ffaa; }
      .mdc-card--negative { border-left: 3px solid #ff4757; }
      .mdc-card--error    { opacity: 0.5; }
      .mdc-card-header    { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
      .mdc-card-symbol    { font-size: 12px; font-weight: 700; letter-spacing: 2px; color: var(--primary, #00f5ff); }
      .mdc-card-price     { font-size: 24px; font-weight: 700; color: #fff; margin-bottom: 4px; }
      .mdc-card-change    { font-size: 12px; display: flex; gap: 4px; }
      .mdc-change--positive { color: #00ffaa; }
      .mdc-change--negative { color: #ff4757; }
      .mdc-change--neutral  { color: #888; }
      .mdc-card-name      { font-size: 10px; color: #666; margin-top: 8px; letter-spacing: 1px; }
      .mdc-card-updated   { font-size: 9px; color: #444; margin-top: 4px; }
      .mdc-card-unavailable { color: #555; font-size: 12px; }
      .mdc-card-badge     { font-size: 9px; padding: 2px 6px; border-radius: 100px; font-weight: 600; letter-spacing: 1px; }
      .mdc-badge--open    { background: rgba(0,255,170,0.1); color: #00ffaa; }
      .mdc-badge--pre     { background: rgba(255,224,51,0.1); color: #ffe033; }
      .mdc-badge--post    { background: rgba(128,128,128,0.1); color: #888; }
      .mdc-badge--closed  { background: rgba(255,71,87,0.1); color: #ff4757; }
    `;
    document.head.appendChild(style);
  }

  // ─── PUBLIC API ────────────────────────────────────────────────────────────

  global.MarketData = {
    fetchQuote,
    fetchQuotes,
    formatPrice,
    formatPercent,
    formatChange,
    changeClass,
    changeArrow,
    renderTickerCards,
    updateTickerBar,
    startAutoRefresh,
    injectStyles,
  };

})(window);
