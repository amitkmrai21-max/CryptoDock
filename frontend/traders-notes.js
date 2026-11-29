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

  function renderCard(s) {
    const bull = s.side === "LONG";
    const dir = bull ? "LONG" : "SHORT";
    const base = (s.symbol || "UNKNOWN").replace("USDT", "");
    const avatar = window.cdFormat?.avatar ? window.cdFormat.avatar(base) : "📖";
    const timeText = ago(s.candle_close_time || s.scanned_at);
    const vol = s.volume_surge || 1.0;
    const riskText = s.risk_pct ? ` · ${s.risk_pct}%` : "";

    return `
      <article class="cd-fr-card ${bull ? "is-bull" : "is-bear"}" data-base="${esc(base)}">
        <div class="cd-fr-head">
          <span class="cd-fr-avatar">${avatar}</span>
          <div class="cd-fr-id">
            <strong>${esc(base)}<span>/USDT</span></strong>
            <small>${esc(s.category || "Chart Pattern")} · ${esc(s.interval || currentTimeframe)}</small>
          </div>
          <div class="cd-fr-px">
            <b>${money(s.current_price || s.entry)}</b>
            <small class="${bull ? "cd-up" : "cd-down"}">${bull ? "▲ BULLISH" : "▼ BEARISH"}</small>
          </div>
        </div>

        <div class="cd-fr-tags">
          <span class="cd-fr-pill">${bull ? "🟢" : "🔴"} ${dir} · ${esc(s.setup_name || "Pattern")}</span>
          <span class="cd-fr-tag cd-tag-purple">🎯 ${esc(s.target_rule || "Measured Move H")}</span>
          <span class="cd-fr-tag cd-tag-amber">🔥 ${vol}x Vol</span>
          <span class="cd-fr-tag" style="margin-left:auto; font-weight:700; color:var(--text, #fff); background:rgba(255,255,255,0.08);">🕒 ${esc(timeText)}</span>
        </div>

        <div class="cd-fr-levels">
          <div>
            <span>Closed Entry</span>
            <b style="color:var(--text, #fff)">${money(s.entry)}</b>
            <em class="${bull ? "cd-up" : "cd-down"}">Triggered</em>
          </div>
          <div>
            <span>Stop${esc(riskText)}</span>
            <b class="cd-down">${money(s.stop_loss)}</b>
            <em class="cd-down">Invalidation</em>
          </div>
          <div>
            <span>T1 · ${esc(s.rr_1 || "1:1.6")}</span>
            <b class="cd-up">${money(s.target_1)}</b>
            <em class="cd-up">T2: ${money(s.target_2)}</em>
          </div>
          <div>
            <span>T2 · ${esc(s.rr_2 || "1:2.6")}</span>
            <b class="cd-up">${money(s.target_2)}</b>
            <em class="cd-up">Measured Move</em>
          </div>
        </div>

        <div class="cd-fr-summary">
          <p><strong>Rationale:</strong> ${esc(s.summary || "")} · <em>Formula: ${esc(s.target_rule || "")}</em></p>
        </div>

        <div class="cd-fr-actions cd-tn-actions">
          <button type="button" class="cd-tn-btn ${bull ? "is-buy-primary" : "is-buy-outline"}"
            data-tn-trade="BUY"
            data-tn-coin="${esc(base)}"
            data-tn-stop="${bull ? esc(s.stop_loss) : ""}"
            data-tn-target="${bull ? esc(s.target_1) : ""}"
            data-tn-ticket="${esc(base)}"
            data-tn-side="BUY">
            🟢 BUY ${bull ? "· LONG" : ""}
          </button>
          <button type="button" class="cd-tn-btn ${!bull ? "is-sell-primary" : "is-sell-outline"}"
            data-tn-trade="SELL"
            data-tn-coin="${esc(base)}"
            data-tn-stop="${!bull ? esc(s.stop_loss) : ""}"
            data-tn-target="${!bull ? esc(s.target_1) : ""}"
            data-tn-ticket="${esc(base)}"
            data-tn-side="SELL">
            🔴 SELL ${!bull ? "· SHORT" : ""}
          </button>
          <button type="button" class="cd-tn-btn cd-tn-chart" data-tn-coin="${esc(base)}" title="View Chart / Analysis">
            📊 Chart
          </button>
        </div>
      </article>
    `;
  }

  function render() {
    if (scanning && !data) {
      meta.textContent = `Scanning 50 liquid Binance pairs on closed ${currentTimeframe} candles…`;
      results.innerHTML = `
        <div class="cd-focus-empty">
          <div class="cd-smartmtf-spinner" style="margin: 0 auto 12px auto;"></div>
          <strong>Scanning Traders Notes Patterns (${currentTimeframe})</strong>
          <p>Analyzing 40+ classical patterns, Wolfe Waves, Harmonics, and SK Fibonacci measured move targets…</p>
        </div>
      `;
      return;
    }

    if (error) {
      meta.textContent = "Scan unavailable";
      results.innerHTML = `
        <div class="cd-focus-empty" style="border-color: rgba(239, 68, 68, 0.4);">
          <strong style="color: #ef4444;">Traders Notes Notice</strong>
          <p>${esc(error)}</p>
          <button type="button" class="cd-fr-ticket is-buy" id="cdTradersNotesRetry" style="margin-top:12px; display:inline-block; padding: 6px 14px;">↻ Retry Scan</button>
        </div>
      `;
      document.getElementById("cdTradersNotesRetry")?.addEventListener("click", () => load(true));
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
      results.innerHTML = `
        <div class="cd-focus-empty">
          <strong>No Active Formations Right Now (${tfLabel})</strong>
          <p>Traders Notes triggers strictly on closed candle breakouts and harmonic PRZ confirmation. Checking live market every 60s.</p>
        </div>
      `;
      return;
    }

    results.innerHTML = list.map((item) => renderCard(item)).join("");
  }

  async function load(fresh = false) {
    if (scanning) return;
    scanning = true;
    error = "";
    overlay.classList.add("is-loading");
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.classList.add("is-spinning");
    }

    if (!data) {
      render();
    } else {
      meta.innerHTML = `<span style="color:#38bdf8; font-weight:600;">⚡ Scanning 50 pairs for closed-candle Traders Notes patterns (${currentTimeframe})…</span>`;
    }

    try {
      const [res] = await Promise.all([
        fetchScan(fresh),
        fresh ? sleep(600) : Promise.resolve(),
      ]);
      data = res;
      error = "";
      loadedAt = Date.now();
    } catch (e) {
      const msg = e.status === 401 || e.status === 403
        ? "Owner session required (amitkmrai21@gmail.com)."
        : (e.message || "Could not load Traders Notes setups.");
      if (!data) error = msg;
    } finally {
      scanning = false;
      overlay.classList.remove("is-loading");
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove("is-spinning");
      }
      render();
    }
  }

  // Category filter tabs
  document.getElementById("cdTradersNotesTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tn-filter]");
    if (!btn) return;
    const f = btn.dataset.tnFilter || "all";
    if (f === filterTab) return;
    filterTab = f;
    document.querySelectorAll("#cdTradersNotesTabs button[data-tn-filter]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tnFilter === filterTab);
    });
    render();
  });

  // Timeframe selector (5m / 15m / 1h)
  document.getElementById("cdTradersNotesTfTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-tn-tf]");
    if (!btn) return;
    const newTf = btn.dataset.tnTf;
    if (newTf === currentTimeframe) return;
    currentTimeframe = newTf;
    document.querySelectorAll("#cdTradersNotesTfTabs button[data-tn-tf]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tnTf === currentTimeframe);
    });
    data = null;
    load(true);
  });

  refreshBtn?.addEventListener("click", () => load(true));

  tgBtn?.addEventListener("click", async () => {
    try {
      tgBtn.disabled = true;
      tgBtn.textContent = "Sending...";
      const bearer = await getToken();
      const res = await fetch("/api/owner/telegram-traders-notes/test", {
        headers: { Authorization: `Bearer ${bearer}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        tgBtn.textContent = "Sent ✅";
      } else {
        alert(json.detail || "Failed to send Telegram test. Verify bot token & chat ID.");
        tgBtn.textContent = "Failed ❌";
      }
    } catch (e) {
      alert("Error: " + (e.message || "Network issue"));
      tgBtn.textContent = "Error ❌";
    } finally {
      setTimeout(() => {
        tgBtn.textContent = "📲 Test TG";
        tgBtn.disabled = false;
      }, 2500);
    }
  });

  // Card click actions: Direct BUY / SELL order ticket or Chart
  results.addEventListener("click", (e) => {
    const tradeBtn = e.target.closest("[data-tn-trade]");
    if (tradeBtn) {
      const base = tradeBtn.dataset.tnCoin;
      const side = tradeBtn.dataset.tnTrade === "SELL" ? "SELL" : "BUY";
      const stopRaw = tradeBtn.dataset.tnStop;
      const targetRaw = tradeBtn.dataset.tnTarget;
      const stopLoss = (stopRaw && Number(stopRaw) > 0) ? Number(stopRaw) : null;
      const target = (targetRaw && Number(targetRaw) > 0) ? Number(targetRaw) : null;
      const levels = (stopLoss || target) ? { stopLoss, target } : null;

      if (typeof window.cdOpenTicket === "function") {
        window.cdOpenTicket(base, side, levels);
      } else if (typeof window.cdOpenPaperTicket === "function") {
        window.cdOpenPaperTicket({ symbol: base + "USDT", side, stopLoss: stopLoss || 0, takeProfit: target || 0 });
      } else {
        alert(`Order ticket for ${base} (${side}): Stop ${stopLoss || "--"}, Target ${target || "--"}`);
      }
      return;
    }

    const ticket = e.target.closest("[data-tn-ticket]");
    if (ticket) {
      const base = ticket.dataset.tnTicket;
      const side = ticket.dataset.tnSide === "SELL" ? "SELL" : "BUY";
      const stopLoss = Number(ticket.dataset.tnStop) || null;
      const target = Number(ticket.dataset.tnTarget) || null;
      const levels = (stopLoss || target) ? { stopLoss, target } : null;

      if (typeof window.cdOpenTicket === "function") {
        window.cdOpenTicket(base, side, levels);
      } else if (typeof window.cdOpenPaperTicket === "function") {
        window.cdOpenPaperTicket({ symbol: base + "USDT", side, stopLoss: stopLoss || 0, takeProfit: target || 0 });
      }
      return;
    }

    const chartBtn = e.target.closest("[data-tn-coin]");
    if (chartBtn) {
      const base = chartBtn.dataset.tnCoin;
      if (typeof window.cdOpenSheet === "function") {
        window.cdOpenSheet(base);
      } else if (typeof window.cdOpenAnalysisModal === "function") {
        window.cdOpenAnalysisModal(base + "USDT");
      } else {
        window.open(`https://www.tradingview.com/chart/?symbol=BINANCE:${base}USDT`, "_blank");
      }
    }
  });

  const active = () => overlay.classList.contains("active") || overlay.classList.contains("is-active");
  function ensureLoaded() {
    if (active() && !scanning && (!data || Date.now() - loadedAt > STALE_MS)) {
      load();
    }
  }

  // Auto-refresh every 60s when tab is visible
  setInterval(() => {
    if (active() && !document.hidden && !scanning && Date.now() - loadedAt >= 60000) {
      load(true);
    }
  }, 5000);

  let wasActive = active();
  new MutationObserver(() => {
    const now = active();
    if (now && !wasActive) ensureLoaded();
    wasActive = now;
  }).observe(overlay, { attributes: true, attributeFilter: ["class"] });

  window.cdOpenTradersNotes = function () {
    document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]')?.click();
    load();
  };

  ensureLoaded();
})();
