// Fib Retracement & Market Structure Scanner (Owner Only)
// Strictly follows user's strategy: High break -> Pullback Low break -> Fib 0.382 Yellow Line Target
// Confirmed on 5m closed candles across 5m, 15m, 30m, and 1h setups.
(function fibRetracementModule() {
  const overlay = document.getElementById("cdFibRetracement");
  const results = document.getElementById("cdFibRetracementResults");
  const meta = document.getElementById("cdFibRetracementMeta");
  const refreshBtn = document.getElementById("cdFibRetracementRefresh");
  if (!overlay || !results || !meta) return;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "--";
    const digits = n >= 1000 ? 2 : n >= 1 ? 4 : n >= 0.01 ? 5 : n >= 0.0001 ? 6 : 8;
    return "$" + n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: Math.min(2, digits) });
  };
  const pct = (v, signed = false) => {
    const n = Number(v);
    return Number.isFinite(n) ? `${signed && n > 0 ? "+" : ""}${n.toFixed(2)}%` : "--";
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let filterTab = "all"; // "all" | "long" | "short"
  let currentTimeframe = "15m"; // "5m" | "15m" | "30m" | "1h"
  let data = null, error = "", scanning = false, loadedAt = 0;
  const STALE_MS = 60000;

  async function getToken() {
    const until = Date.now() + 6000;
    while (Date.now() < until) {
      try {
        const { data: s } = await window.marketDockSupabase.auth.getSession();
        if (s?.session?.access_token) return s.session.access_token;
      } catch (_) {}
      await sleep(400);
    }
    throw new Error("Please sign in with the owner account to access Fib Retracement.");
  }

  async function fetchScan(fresh) {
    const bearer = await getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const url = `/api/owner/fib-retracement?interval=${encodeURIComponent(currentTimeframe)}${fresh ? "&refresh=1" : ""}`;
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${bearer}` },
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 403) throw new Error("Unauthorized: Owner account only.");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const j = await response.json();
      if (!j.ok) throw new Error(j.detail || "Server reported scan failure");
      return j;
    } catch (e) {
      clearTimeout(timer);
      throw e;
    }
  }

  function renderCard(s) {
    const isBull = s.side === "LONG";
    const base = (s.symbol || "").replace(/USDT$/, "");
    const tf = s.interval || currentTimeframe;
    const sideClass = isBull ? "is-bull" : "is-bear";
    const sideBadge = isBull ? "🟢 BUY / LONG" : "🔴 SELL / SHORT";
    const ageText = s.age_candles === 0 ? "Just confirmed (5m)" : `${s.age_candles} candle${s.age_candles > 1 ? "s" : ""} ago (5m)`;
    const timeStr = s.trigger_time_ist || (s.trigger_time_ms ? new Date(s.trigger_time_ms).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }) + " IST" : "");

    return `
      <article class="cd-fr-card ${sideClass}">
        <div class="cd-fr-head">
          <div class="cd-fr-sym-box">
            <span class="cd-fr-sym">#${esc(base)}/USDT</span>
            <span class="cd-fr-badge cd-fr-tf">${esc(tf)} Setup</span>
          </div>
          <div class="cd-fr-badges">
            <span class="cd-fr-badge ${isBull ? 'cd-fr-badge-bull' : 'cd-fr-badge-bear'}">${sideBadge}</span>
            <span class="cd-fr-badge cd-fr-yellow-badge">🎯 Yellow Line 0.382</span>
            <span class="cd-fr-badge" style="background:rgba(59,130,246,0.18); color:#60a5fa; border:1px solid rgba(59,130,246,0.35);">⚡ 5m Trigger</span>
          </div>
          <div class="cd-fr-age" style="display:flex; flex-direction:column; align-items:flex-end; text-align:right; margin-left:auto; line-height:1.25;">
            ${timeStr ? `<span style="font-weight:700; color:var(--text-bright, #fff); font-size:11.5px; white-space:nowrap;">🕒 ${esc(timeStr)}</span>` : "" }
            <span style="color:var(--text-muted, #94a3b8); font-size:10.5px; white-space:nowrap;">${esc(ageText)}</span>
          </div>
        </div>

        <div class="cd-fr-core">
          <div class="cd-fr-strat-title">
            <strong>${isBull ? 'Bullish Structure Break & Fib Retracement' : 'Bearish Structure Break & Fib Retracement'}</strong>
            <small>${esc(s.notes)}</small>
          </div>
        </div>

        <div class="cd-fr-grid">
          <div class="cd-fr-metric">
            <span class="cd-fr-lbl">Entry Price (5m Close)</span>
            <span class="cd-fr-val cd-fr-entry">${money(s.entry)}</span>
          </div>
          <div class="cd-fr-metric cd-fr-target-metric">
            <span class="cd-fr-lbl">🎯 Target (Yellow Line 0.382)</span>
            <span class="cd-fr-val cd-fr-yellow-val">${money(s.target)} <small>(+${pct(s.potential_gain_pct)})</small></span>
          </div>
          <div class="cd-fr-metric">
            <span class="cd-fr-lbl">🛑 Stop Loss</span>
            <span class="cd-fr-val cd-fr-sl">${money(s.stop_loss)} <small>(-${pct(s.risk_pct)})</small></span>
          </div>
          <div class="cd-fr-metric">
            <span class="cd-fr-lbl">Target 50% (Fib 0.5)</span>
            <span class="cd-fr-val">${money(s.target_50)}</span>
          </div>
          <div class="cd-fr-metric">
            <span class="cd-fr-lbl">Break Level (Structure)</span>
            <span class="cd-fr-val">${money(s.break_level)}</span>
          </div>
          <div class="cd-fr-metric">
            <span class="cd-fr-lbl">R:R Ratio</span>
            <span class="cd-fr-val cd-fr-rr">1 : ${s.rr_ratio || '2.0'}</span>
          </div>
        </div>

        <div class="cd-fr-fib-levels">
          <span class="cd-fr-fib-title">📐 Key Fibonacci Geometry:</span>
          <div class="cd-fr-fib-chips">
            <span class="cd-fr-chip">Swing High: <b>${money(s.swing_high)}</b></span>
            <span class="cd-fr-chip is-yellow">Fib 0.382 Target: <b>${money(s.fib_382)}</b></span>
            <span class="cd-fr-chip">Fib 0.500: <b>${money(s.fib_500)}</b></span>
            <span class="cd-fr-chip">Swing Low: <b>${money(s.swing_low)}</b></span>
          </div>
        </div>

        <div class="cd-fr-actions" style="margin-top: 6px; display: flex; gap: 8px; justify-content: flex-end;">
          <button type="button" class="cd-pill ${isBull ? 'cd-pill-bull' : 'cd-pill-bear'}" onclick="window.cdOpenTicket && window.cdOpenTicket('${esc(base)}', '${isBull ? 'BUY' : 'SELL'}', ${s.entry})" style="padding: 6px 14px; font-weight: 700; font-size: 11px; cursor: pointer;">
            ⚡ Trade ${isBull ? 'BUY' : 'SELL'} Ticket
          </button>
        </div>
      </article>
    `;
  }

  function filterSetups(setups) {
    if (!Array.isArray(setups)) return [];
    return setups.filter((s) => {
      if (filterTab === "long") return s.side === "LONG";
      if (filterTab === "short") return s.side === "SHORT";
      return true;
    });
  }

  function render() {
    if (scanning && !data) {
      results.innerHTML = `
        <div class="cd-focus-empty">
          <svg class="cd-fr-spin" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>
          <p>Scanning 50 liquid pairs for Structure Breakouts &amp; Fib Retracement (${esc(currentTimeframe)})…</p>
        </div>
      `;
      meta.textContent = `Scanning ${currentTimeframe} structure with 5m confirmation…`;
      return;
    }

    if (error) {
      results.innerHTML = `<div class="cd-focus-empty is-err"><p>${esc(error)}</p></div>`;
      meta.textContent = "Scan unavailable";
      return;
    }

    const all = data?.setups || [];
    const list = filterSetups(all);

    meta.textContent = `${list.length} setup${list.length === 1 ? "" : "s"} found across 50 pairs (${esc(currentTimeframe)} structure · 5m trigger) · Scanned ${data?.scanned || 50} coins`;

    if (!list.length) {
      results.innerHTML = `
        <div class="cd-focus-empty">
          <p>No confirmed ${currentTimeframe} Fib structure breakouts on 5m right now. As per your rule: <em>"Jab tak low break nahi hota, tab tak wait karna hai."</em></p>
          <small style="color:var(--text-muted); display:block; margin-top:6px;">Next background scan in 60s, or tap refresh button above.</small>
        </div>
      `;
      return;
    }

    results.innerHTML = list.map(renderCard).join("");
  }

  async function runScan(fresh = false) {
    if (scanning) return;
    scanning = true;
    error = "";
    refreshBtn?.classList.add("is-spinning");
    render();

    try {
      data = await fetchScan(fresh);
      loadedAt = Date.now();
      error = "";
    } catch (e) {
      error = e.message || "Failed to load Fib Retracement data";
    } finally {
      scanning = false;
      refreshBtn?.classList.remove("is-spinning");
      render();
    }
  }

  // Setup timeframe buttons (5m, 15m, 30m, 1h)
  const tfContainer = document.getElementById("cdFibRetracementTfTabs");
  if (tfContainer) {
    tfContainer.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-fib-tf]");
      if (!btn) return;
      const tf = btn.dataset.fibTf;
      if (tf === currentTimeframe) return;
      currentTimeframe = tf;
      tfContainer.querySelectorAll("button[data-fib-tf]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      data = null;
      runScan(true);
    });
  }

  // Setup filter buttons (All, Longs, Shorts)
  const filterContainer = document.getElementById("cdFibRetracementTabs");
  if (filterContainer) {
    filterContainer.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-fib-filter]");
      if (!btn) return;
      filterTab = btn.dataset.fibFilter;
      filterContainer.querySelectorAll("button[data-fib-filter]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      render();
    });
  }

  refreshBtn?.addEventListener("click", () => runScan(true));

  const active = () => overlay.classList.contains("active") || overlay.classList.contains("is-active") || !overlay.hidden;
  function ensureLoaded() {
    if (active() && !scanning && (!data || Date.now() - loadedAt > STALE_MS)) {
      runScan(false);
    }
  }

  // Auto-refresh every 60s when tab is visible
  setInterval(() => {
    if (active() && !document.hidden && !scanning && Date.now() - loadedAt >= 60000) {
      runScan(true);
    }
  }, 5000);

  let wasActive = active();
  new MutationObserver(() => {
    const now = active();
    if (now && !wasActive) ensureLoaded();
    wasActive = now;
  }).observe(overlay, { attributes: true, attributeFilter: ["class", "hidden"] });

  window.cdOpenFibRetracement = function () {
    const tabBtn = document.querySelector('.sidebar .app-tab[data-tab="fib-retracement"]');
    if (tabBtn) {
      tabBtn.click();
    } else {
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.classList.remove("active");
        p.hidden = true;
      });
      overlay.classList.add("active");
      overlay.hidden = false;
    }
    runScan(false);
  };

  ensureLoaded();
})();
