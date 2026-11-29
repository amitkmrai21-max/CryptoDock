// Traders Notes (tradersnotes.ir) Pattern Scanner (Owner Only)
// Implements 40+ Classical/Advanced Chart Patterns, Harmonics, SK System, and SMC/ICT Setups
(function tradersNotesModule() {
  const overlay = document.getElementById("cdTradersNotes");
  const results = document.getElementById("cdTradersNotesResults");
  const meta = document.getElementById("cdTradersNotesMeta");
  const refreshBtn = document.getElementById("cdTradersNotesRefresh");
  const tgBtn = document.getElementById("cdTradersNotesTgTest");
  if (!overlay || !results || !meta) return;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "--";
    const digits = n >= 1000 ? 2 : n >= 1 ? 4 : n >= 0.01 ? 5 : n >= 0.0001 ? 6 : 8;
    return "$" + n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: Math.min(2, digits) });
  };
  const ago = (ts) => {
    if (!ts) return "";
    const sec = Number(ts) > 1e11 ? Number(ts) / 1000 : Number(ts);
    const now = Date.now() / 1000;
    const diff = Math.max(0, Math.floor(now - sec));
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let filterTab = "all"; // "all" | "chart" | "harmonics" | "smc" | "long" | "short"
  let currentTimeframe = "15m"; // "5m" | "15m" | "1h"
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
    throw new Error("Please sign in with the owner account to access Traders Notes.");
  }

  async function fetchScan(fresh) {
    const bearer = await getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const q = new URLSearchParams({ refresh: fresh ? "1" : "0", interval: currentTimeframe });
      const resp = await fetch(`/api/owner/traders-notes?${q.toString()}`, {
        headers: { Authorization: `Bearer ${bearer}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (resp.status === 403) throw new Error("Unauthorized. This area is reserved for the platform owner.");
      if (!resp.ok) throw new Error(`Scanner error (HTTP ${resp.status})`);
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function render() {
    if (scanning) {
      meta.innerHTML = `<span class="cd-fr-spin-inline">⏳</span> Scanning 50 Binance pairs for Traders Notes patterns (${esc(currentTimeframe)})…`;
      results.innerHTML = `<div class="cd-focus-empty"><strong>Scanning Market…</strong><p>Calculating 40+ classical chart patterns, Wolfe Waves, Harmonics, and SK Fibonacci extensions.</p></div>`;
      return;
    }
    if (error) {
      meta.textContent = "Scanner encountered an issue.";
      results.innerHTML = `<div class="cd-focus-empty"><strong style="color:var(--red,#ef4444);">Access Error</strong><p>${esc(error)}</p></div>`;
      return;
    }
    if (!data || !Array.isArray(data.setups)) {
      meta.textContent = "No scan data loaded yet.";
      results.innerHTML = `<div class="cd-focus-empty"><strong>No Data</strong><p>Tap refresh to scan Binance pairs.</p></div>`;
      return;
    }

    const all = data.setups || [];
    const list = all.filter((it) => {
      if (filterTab === "chart") return (it.category || "").toLowerCase().includes("chart") || (it.category || "").toLowerCase().includes("pattern");
      if (filterTab === "harmonics") return (it.category || "").toLowerCase().includes("harmonic") || (it.category || "").toLowerCase().includes("sk");
      if (filterTab === "smc") return (it.category || "").toLowerCase().includes("smc") || (it.category || "").toLowerCase().includes("ict");
      if (filterTab === "long") return it.side === "LONG";
      if (filterTab === "short") return it.side === "SHORT";
      return true;
    });

    const tfLabel = currentTimeframe.toUpperCase();
    const ageStr = data.updated_at ? ` · Updated ${ago(data.updated_at)}` : "";
    meta.textContent = `${all.length} pattern setups identified across 50 coins (${tfLabel})${ageStr}.`;

    if (!list.length) {
      results.innerHTML = `<div class="cd-focus-empty">
        <strong>No Active Formations Right Now (${tfLabel})</strong>
        <p>Traders Notes triggers strictly on closed candle breakouts and harmonic PRZ confirmation. Checking live market every 60s.</p>
      </div>`;
      return;
    }

    results.innerHTML = list.map((item) => {
      const isLong = item.side === "LONG";
      const sideClass = isLong ? "is-bull" : "is-bear";
      const sideText = isLong ? "BUY" : "SELL";
      const sidePill = isLong ? "🟢 BUY" : "🔴 SELL";
      const sym = esc(item.symbol || "--");
      const base = sym.replace("USDT", "");
      const setup = esc(item.setup_name || "Pattern");
      const cat = esc(item.category || "Chart Pattern");
      const targetRule = esc(item.target_rule || "Measured Move H");
      const price = money(item.current_price);
      const entry = money(item.entry);
      const sl = money(item.stop_loss);
      const t1 = money(item.target_1);
      const t2 = money(item.target_2);
      const rr1 = esc(item.rr_1 || "1:1.6");
      const rr2 = esc(item.rr_2 || "1:2.6");
      const riskPct = item.risk_pct ? `${item.risk_pct}%` : "--";
      const vol = item.volume_surge ? `${item.volume_surge}x` : "1.0x";
      const summary = esc(item.summary || "");
      const tfBadge = esc(item.interval || currentTimeframe);
      const timeStr = ago(item.candle_close_time || item.scanned_at);

      return `
        <article class="cd-fr-card ${sideClass}" data-symbol="${sym}">
          <header class="cd-fr-head">
            <div class="cd-fr-avatar">${base.slice(0, 3)}</div>
            <div class="cd-fr-title">
              <div class="cd-fr-title-row">
                <span class="cd-fr-symbol">${base}</span>
                <span class="cd-fr-sym-sub">/USDT</span>
                <span class="cd-fr-pill ${sideClass}">${sidePill}</span>
                <span class="cd-fr-tf-badge">${tfBadge}</span>
                <span class="cd-fr-time">${timeStr}</span>
              </div>
              <div class="cd-fr-setup-desc">
                <strong>${setup}</strong> · <span style="color:var(--text-muted,#94a3b8);">${cat}</span>
              </div>
            </div>
            <div class="cd-fr-price-col">
              <span class="cd-fr-price">${price}</span>
              <span class="cd-fr-vol">Vol ${vol}</span>
            </div>
          </header>

          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:6px 10px; font-size:11px; display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="color:#f59e0b; font-weight:700;">🎯 Target Formula:</span>
            <span style="color:var(--text-muted,#cbd5e1);">${targetRule}</span>
          </div>

          <div class="cd-fr-levels">
            <div class="cd-fr-lvl">
              <small>Entry</small>
              <strong>${entry}</strong>
            </div>
            <div class="cd-fr-lvl is-sl">
              <small>Stop Loss (${riskPct})</small>
              <strong>${sl}</strong>
            </div>
            <div class="cd-fr-lvl is-tp">
              <small>Target 1 (${rr1})</small>
              <strong>${t1}</strong>
            </div>
            <div class="cd-fr-lvl is-tp">
              <small>Target 2 (${rr2})</small>
              <strong>${t2}</strong>
            </div>
          </div>

          <div class="cd-fr-details">
            <div class="cd-fr-detail-row">
              <span class="cd-fr-lbl">Execution Note</span>
              <span class="cd-fr-val">${summary}</span>
            </div>
          </div>

          <footer class="cd-fr-actions">
            <button type="button" class="cd-fr-ticket ${isLong ? "is-buy" : "is-sell"}" data-action="paper-ticket" data-side="${sideText}" data-symbol="${sym}" data-entry="${item.entry || ""}" data-sl="${item.stop_loss || ""}" data-tp="${item.target_1 || ""}">
              ${sideText === "BUY" ? "🟢 Paper BUY" : "🔴 Paper SELL"}
            </button>
            <button type="button" class="cd-fr-analysis" data-action="open-analysis" data-symbol="${sym}">
              <span>📊 Analysis</span>
            </button>
          </footer>
        </article>
      `;
    }).join("");
  }

  async function load(fresh = false) {
    if (scanning) return;
    scanning = true;
    error = "";
    refreshBtn?.classList.add("is-spinning");
    render();
    try {
      data = await fetchScan(fresh);
      loadedAt = Date.now();
    } catch (err) {
      error = err.message || "Failed to load Traders Notes setups.";
    } finally {
      scanning = false;
      refreshBtn?.classList.remove("is-spinning");
      render();
    }
  }

  function ensureLoaded() {
    const isStale = Date.now() - loadedAt > STALE_MS;
    if (!data || isStale) load(false);
    else render();
  }

  // Category filter tabs
  document.getElementById("cdTradersNotesTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tn-filter]");
    if (!btn) return;
    document.querySelectorAll("#cdTradersNotesTabs .cd-pill").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    filterTab = btn.dataset.tnFilter || "all";
    render();
  });

  // Timeframe pills
  document.getElementById("cdTradersNotesTfTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tn-tf]");
    if (!btn) return;
    const newTf = btn.dataset.tnTf;
    if (newTf === currentTimeframe) return;
    document.querySelectorAll("#cdTradersNotesTfTabs .cd-pill").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    currentTimeframe = newTf;
    load(true);
  });

  refreshBtn?.addEventListener("click", () => load(true));

  tgBtn?.addEventListener("click", async () => {
    if (tgBtn.disabled) return;
    const prev = tgBtn.textContent;
    tgBtn.disabled = true;
    tgBtn.textContent = "Sending…";
    try {
      const bearer = await getToken();
      const resp = await fetch("/api/owner/telegram-traders-notes/test", {
        headers: { Authorization: `Bearer ${bearer}` },
      });
      const j = await resp.json().catch(() => ({}));
      if (resp.ok && j.ok) {
        tgBtn.textContent = "Sent ✅";
      } else {
        alert(j.detail || "Failed to send Telegram test. Verify bot token & chat ID.");
        tgBtn.textContent = "Failed ❌";
      }
    } catch (err) {
      alert(err.message || "Network error sending test.");
      tgBtn.textContent = "Error ❌";
    } finally {
      setTimeout(() => {
        tgBtn.disabled = false;
        tgBtn.textContent = prev;
      }, 2500);
    }
  });

  results.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const symbol = btn.dataset.symbol;
    if (action === "paper-ticket") {
      const side = btn.dataset.side;
      const entry = btn.dataset.entry;
      const sl = btn.dataset.sl;
      const tp = btn.dataset.tp;
      if (typeof window.cdOpenPaperTicket === "function") {
        window.cdOpenPaperTicket({ symbol, side, entry, stopLoss: sl, takeProfit: tp });
      } else {
        alert(`Order ticket for ${symbol} (${side}): Entry ${entry}, SL ${sl}, TP ${tp}`);
      }
    } else if (action === "open-analysis") {
      if (typeof window.cdOpenAnalysisModal === "function") {
        window.cdOpenAnalysisModal(symbol);
      } else {
        window.open(`https://www.tradingview.com/chart/?symbol=BINANCE:${symbol}`, "_blank");
      }
    }
  });

  // Tab Activation Observer
  let wasActive = false;
  new MutationObserver(() => {
    const now = overlay.classList.contains("active");
    if (now && !wasActive) ensureLoaded();
    wasActive = now;
  }).observe(overlay, { attributes: true, attributeFilter: ["class"] });

  window.cdOpenTradersNotes = function () {
    document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]')?.click();
    load();
  };

  ensureLoaded();
})();
