// Phone navigation like a native app: Home, Watchlist, Position, Scanner and More — More opens a sheet
// with every other page and Settings. It drives the same sidebar buttons, so page switching and
// Pro rules stay in one place. Shown only on narrow screens (markets.css).
(function cryptoTabBar() {
  const bar = document.getElementById("cdTabBar");
  const sheet = document.getElementById("cdMoreSheet");
  const grid = document.getElementById("cdMoreGrid");

  async function unlockSmartMtfForOwner() {
    const supabase = window.marketDockSupabase;
    if (!supabase?.auth) return false;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="smartmtf"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      const response = await fetch("/api/owner/smart-mtf/access", {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store"
      });
      if (!response.ok) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="smartmtf"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      document.querySelector('.sidebar .app-tab[data-tab="smartmtf"]')?.removeAttribute("hidden");
      document.querySelector('.sidebar .app-tab[data-tab="smartmtf"]')?.removeAttribute("aria-hidden");
      return true;
    } catch (_) { return false; }
  }

  async function unlockAccuracyForOwner() {
    const supabase = window.marketDockSupabase;
    if (!supabase?.auth) return false;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="accuracy"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      const response = await fetch("/api/owner/accuracy/access", {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store"
      });
      if (!response.ok) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="accuracy"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      document.querySelector('.sidebar .app-tab[data-tab="accuracy"]')?.removeAttribute("hidden");
      document.querySelector('.sidebar .app-tab[data-tab="accuracy"]')?.removeAttribute("aria-hidden");
      return true;
    } catch (_) { return false; }
  }

  
  async function unlockTraderSetupsForOwner() {
    const supabase = window.marketDockSupabase;
    if (!supabase?.auth) return false;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="tradersetups"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      const response = await fetch("/api/owner/trader-setups/access", {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store"
      });
      if (!response.ok) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="tradersetups"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      document.querySelector('.sidebar .app-tab[data-tab="tradersetups"]')?.removeAttribute("hidden");
      document.querySelector('.sidebar .app-tab[data-tab="tradersetups"]')?.removeAttribute("aria-hidden");
      return true;
    } catch (_) { return false; }
  }

  
  async function unlockTradersNotesForOwner() {
    const supabase = window.marketDockSupabase;
    if (!supabase?.auth) return false;
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      const response = await fetch("/api/owner/traders-notes/access", {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store"
      });
      if (!response.ok) {
        const tab = document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]');
        tab?.setAttribute("hidden", ""); tab?.setAttribute("aria-hidden", "true");
        return false;
      }
      document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]')?.removeAttribute("hidden");
      document.querySelector('.sidebar .app-tab[data-tab="tradersnotes"]')?.removeAttribute("aria-hidden");
      return true;
    } catch (_) { return false; }
  }

  function checkOwnerTabs() {
    unlockSmartMtfForOwner();
    unlockAccuracyForOwner();
    unlockTraderSetupsForOwner();
    unlockTradersNotesForOwner();
  }

  // Desktop uses the sidebar; mobile uses More. The backend verifies the owner either way.
  checkOwnerTabs();
  window.marketDockSupabase?.auth?.onAuthStateChange?.(() => { setTimeout(checkOwnerTabs, 0); });
  if (!bar || !sheet || !grid) return;

  const MAIN_PAGES = ["dashboard", "watchlist", "positions", "scanner"];
  const sidebarTab = (page) => document.querySelector(`.sidebar .app-tab[data-tab="${page}"]`);
  const activePanel = () => document.querySelector(".tab-panel.active")?.dataset.panel || "dashboard";

  function go(page, after) {
    sidebarTab(page)?.click();
    if (after) setTimeout(after, 0);
    setTimeout(sync, 0);
  }

  function sync() {
    const panel = activePanel();
    const current =
      panel === "dashboard" ? "home" :
      panel === "watchlist" ? "watch" :
      panel === "scanner" ? "scanner" :
      panel === "positions" ? "portfolio" : "more"; // Orders lives under More
    bar.querySelectorAll("[data-tabbar]").forEach((b) => b.classList.toggle("is-active", b.dataset.tabbar === current));
  }

  // A sidebar button's name without its icon text (Technical's icon is a "T").
  function label(button) {
    const copy = button.cloneNode(true);
    copy.querySelector(".nav-icon")?.remove();
    return copy.textContent.trim();
  }

  // Every other sidebar page (and Settings) as a tile in the More sheet.
  async function buildMore() {
    const tiles = [...document.querySelectorAll(".sidebar .app-tab[data-tab]")]
      .filter((b) => !b.hidden && !MAIN_PAGES.includes(b.dataset.tab) && b.dataset.tab !== "smartmtf" && b.dataset.tab !== "accuracy" && b.dataset.tab !== "tradersetups" && b.dataset.tab !== "tradersnotes")
      .map((b) => `<button type="button" class="cd-more-tile" data-more="${b.dataset.tab}">
          <span class="cd-more-icon">${b.querySelector(".nav-icon")?.innerHTML || ""}</span>
          <span>${label(b)}</span>
        </button>`);
    // Upgrade: opens the CryptoDock Pro card (trial / plan days and prices).
    tiles.unshift(`<button type="button" class="cd-more-tile cd-more-upgrade" data-more-upgrade="1">
        <span class="cd-more-icon">👑</span>
        <span>Upgrade</span>
      </button>`);
    // Links that open another website (ETF Flows), straight from the sidebar's own button.
    document.querySelectorAll(".sidebar [data-ext-link]").forEach((b) => {
      tiles.push(`<button type="button" class="cd-more-tile" data-ext-link="${b.dataset.extLink}">
          <span class="cd-more-icon">${b.querySelector(".nav-icon")?.innerHTML || ""}</span>
          <span>${b.dataset.extLabel || label(b)} &#8599;</span>
        </button>`);
    });
    tiles.push(`<button type="button" class="cd-more-tile" data-more-settings="1">
        <span class="cd-more-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
        <span>Settings</span>
      </button>`);
    grid.innerHTML = tiles.join("");

    const isSmartMtfOwner = await unlockSmartMtfForOwner();
    const isAccuracyOwner = await unlockAccuracyForOwner();
    const isTraderSetupsOwner = await unlockTraderSetupsForOwner();
    const isTradersNotesOwner = await unlockTradersNotesForOwner();
    if (sheet.hidden) return;

    const settingsTile = grid.querySelector("[data-more-settings]");

    if (isSmartMtfOwner && !grid.querySelector("[data-more-smart-mtf]")) {
      const smartMtfTile = `<button type="button" class="cd-more-tile cd-more-smart-mtf" data-more-smart-mtf="1">
        <span class="cd-more-icon">🎯</span><span>Smart MTF</span></button>`;
      if (settingsTile) settingsTile.insertAdjacentHTML("beforebegin", smartMtfTile);
      else grid.insertAdjacentHTML("beforeend", smartMtfTile);
    }

    if (isAccuracyOwner && !grid.querySelector("[data-more-accuracy]")) {
      const accuracyTile = `<button type="button" class="cd-more-tile cd-more-accuracy" data-more-accuracy="1">
        <span class="cd-more-icon">📐</span><span>Accuracy</span></button>`;
      if (settingsTile) settingsTile.insertAdjacentHTML("beforebegin", accuracyTile);
      else grid.insertAdjacentHTML("beforeend", accuracyTile);
    }
    if (isTraderSetupsOwner && !grid.querySelector("[data-more-trader-setups]")) {
      const traderTile = `<button type="button" class="cd-more-tile cd-more-trader-setups" data-more-trader-setups="1">
        <span class="cd-more-icon">🏆</span><span>Trader Setups</span></button>`;
      if (settingsTile) settingsTile.insertAdjacentHTML("beforebegin", traderTile);
      else grid.insertAdjacentHTML("beforeend", traderTile);
    }
    if (isTradersNotesOwner && !grid.querySelector("[data-more-traders-notes]")) {
      const tnTile = `<button type="button" class="cd-more-tile cd-more-traders-notes" data-more-traders-notes="1">
        <span class="cd-more-icon">📖</span><span>Traders Notes</span></button>`;
      if (settingsTile) settingsTile.insertAdjacentHTML("beforebegin", tnTile);
      else grid.insertAdjacentHTML("beforeend", tnTile);
    }

  }

  const openMore = () => { sheet.hidden = false; buildMore(); };
  const closeMore = () => { sheet.hidden = true; };

  bar.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-tabbar]");
    if (!btn) return;
    const which = btn.dataset.tabbar;
    if (which === "home") go("dashboard");
    else if (which === "watch") go("watchlist");
    else if (which === "scanner") go("scanner");
    else if (which === "portfolio" || which === "position") go("positions");
    else openMore();
  });

  grid.addEventListener("click", (event) => {
    const tile = event.target.closest(".cd-more-tile");
    if (!tile) return;
    closeMore();
    if (tile.dataset.moreSmartMtf) { window.cdOpenSmartMtf?.(); }
    else if (tile.dataset.moreAccuracy) { window.cdOpenAccuracy?.(); }
    else if (tile.dataset.moreTraderSetups) { window.cdOpenTraderSetups?.(); }
    else if (tile.dataset.moreTradersNotes) { window.cdOpenTradersNotes?.(); }
    else if (tile.dataset.moreUpgrade) { if (typeof window.cdOpenProStatus === "function") window.cdOpenProStatus(); }
    else if (tile.dataset.moreSettings) document.getElementById("topSettingsMenuButton")?.click();
    else if (tile.dataset.extLink) window.open(tile.dataset.extLink, "_blank", "noopener");
    else if (tile.dataset.more) go(tile.dataset.more);
  });

  document.getElementById("cdMoreClose")?.addEventListener("click", closeMore);
  sheet.addEventListener("click", (event) => { if (event.target === sheet) closeMore(); });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !sheet.hidden) closeMore();
  });

  // Track page changes from the desktop sidebar, hash change or deep link.
  document.querySelectorAll(".sidebar .app-tab").forEach((b) => b.addEventListener("click", () => setTimeout(sync, 0)));
  window.addEventListener("hashchange", () => setTimeout(sync, 0));
  sync();
})();
