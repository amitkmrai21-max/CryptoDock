// Breaking news (header ⚡ button, right of the logo). Shows the biggest
// market-moving crypto headlines of the last 24h from GET /api/news/breaking,
// each with its exact time in IST and how long ago it came. On opening the
// app, and while it runs, a new big story pops up as a banner.
// Owner only: the button stays hidden unless the signed-in account is the
// owner, and the API itself checks the session server-side.
(function breakingNews() {
  const POLL_MS = 30 * 1000;   // fast feed + price alerts: check every 30s
  const OWNER_EMAIL = "amitkmrai21@gmail.com";
  const POPUP_MAX_AGE_S = 6 * 3600;   // pop up only stories from the last 6h
  const SEEN_KEY = "cdBreakingSeen";
  const POPPED_KEY = "cdBreakingPopped";
  const el = (id) => document.getElementById(id);
  const btn = el("cdBreakingBtn");
  const badge = el("cdBreakingBadge");
  if (!btn) return;

  let items = [];
  let firstLoad = true;
  let panel = null;
  let banner = null;
  let bannerTimer = null;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || "[]")); } catch (e) { return new Set(); } };
  const save = (k, set) => { try { localStorage.setItem(k, JSON.stringify([...set].slice(-200))); } catch (e) { /* storage off */ } };
  let seen = load(SEEN_KEY);
  let popped = load(POPPED_KEY);

  const istFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  const ist = (ts) => ts ? `${istFmt.format(new Date(ts * 1000))} IST` : "";
  function ago(ts) {
    if (!ts) return "";
    const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
    if (s < 60) return "abhi";
    if (s < 3600) return `${Math.floor(s / 60)} min pehle`;
    if (s < 86400) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return m ? `${h} ghante ${m} min pehle` : `${h} ghante pehle`; }
    return `${Math.floor(s / 86400)} din pehle`;
  }
  const LEVEL = { breaking: "BREAKING", high: "BIG NEWS", notable: "IMPORTANT" };
  // Bad news for prices = red, good news = green (keyword guess from the server).
  const MOOD = { bearish: "🔴 BURI KHABAR · मंदी", bullish: "🟢 ACHHI KHABAR · तेजी" };
  const moodOf = (it) => (it.mood === "bearish" || it.mood === "bullish") ? it.mood : "neutral";

  function updateBadge() {
    const n = items.filter((it) => !seen.has(it.id)).length;
    badge.textContent = n > 9 ? "9+" : String(n);
    badge.hidden = n === 0;
    btn.classList.toggle("has-new", n > 0);
    btn.setAttribute("aria-label", n ? `Breaking news, ${n} new` : "Breaking news");
  }

  function row(it) {
    const isNew = !seen.has(it.id);
    const mood = moodOf(it);
    return `<a class="cd-bn-item lvl-${esc(it.level)} mood-${mood}${isNew ? " is-new" : ""}" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">
        <div class="cd-bn-top">
          ${MOOD[mood] ? `<span class="cd-bn-mood">${esc(MOOD[mood])}</span>` : ""}
          <span class="cd-bn-level">${esc(it.kind === "price_shock" ? "🚨 PRICE ALERT" : (LEVEL[it.level] || "NEWS"))}</span>
          ${(it.coins || []).slice(0, 3).map((c) => `<span class="cd-bn-coin">${esc(c)}</span>`).join("")}
          ${isNew ? `<span class="cd-bn-newdot">NEW</span>` : ""}
        </div>
        <h4>${esc(it.title)}</h4>
        ${it.summary ? `<p>${esc(it.summary)}</p>` : ""}
        ${it.title_hi ? `<div class="cd-bn-hi" lang="hi">
          <span class="cd-bn-hi-tag">हिंदी</span>
          <h5>${esc(it.title_hi)}</h5>
          ${it.summary_hi ? `<p>${esc(it.summary_hi)}</p>` : ""}
        </div>` : `<div class="cd-bn-hi is-pending" lang="hi"><span class="cd-bn-hi-tag">हिंदी</span> अनुवाद अगले refresh में आएगा…</div>`}
        <div class="cd-bn-meta">
          <span class="cd-bn-time">🕒 ${esc(ist(it.published))}</span>
          <span class="cd-bn-ago" data-ts="${it.published}">${esc(ago(it.published))}</span>
          <span class="cd-bn-src">${esc(it.source)} ↗</span>
        </div>
      </a>`;
  }

  function buildPanel() {
    panel = document.createElement("div");
    panel.className = "cd-bn-overlay";
    panel.hidden = true;
    panel.innerHTML = `<div class="cd-bn-panel" role="dialog" aria-modal="true" aria-labelledby="cdBnTitle">
        <div class="cd-bn-head">
          <div><h3 id="cdBnTitle">⚡ Breaking News</h3><small id="cdBnUpdated"></small></div>
          <button type="button" class="cd-bn-close" aria-label="Close">✕</button>
        </div>
        <div class="cd-bn-list" id="cdBnList"></div>
        <p class="cd-bn-note">🚨 Price alert = BTC/ETH achanak gira ya uchhla (khabar se pehle bhi aa sakta hai). Wire headlines, X aur exchange notices seconds mein aate hain. Pichhle 24 ghante ki sabse badi crypto khabrein. 🔴 Red = buri khabar (girne ka dar), 🟢 Green = achhi khabar. Hindi machine translation hai. Khabar trade signal nahi hai.</p>
      </div>`;
    document.body.appendChild(panel);
    panel.addEventListener("click", (e) => { if (e.target === panel || e.target.closest(".cd-bn-close")) closePanel(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) closePanel(); });
  }

  function renderPanel() {
    if (!panel) return;
    const list = panel.querySelector("#cdBnList");
    list.innerHTML = items.length ? items.map(row).join("")
      : `<div class="cd-bn-empty">Abhi koi badi market-moving khabar nahi hai. Nayi aate hi yahan dikhegi.</div>`;
    const up = panel.querySelector("#cdBnUpdated");
    up.textContent = `Updated ${istFmt.format(new Date())} IST · har 30 sec refresh`;
  }

  function openPanel() {
    if (!panel) buildPanel();
    hideBanner();
    renderPanel();
    panel.hidden = false;
    document.body.classList.add("cd-bn-open");
    // Opening the list marks everything in it as read.
    items.forEach((it) => seen.add(it.id));
    save(SEEN_KEY, seen);
    updateBadge();
  }
  function closePanel() {
    if (!panel) return;
    panel.hidden = true;
    document.body.classList.remove("cd-bn-open");
    renderPanel();
  }

  function hideBanner() {
    if (bannerTimer) clearTimeout(bannerTimer);
    if (banner) banner.classList.remove("is-shown");
  }
  function showBanner(it) {
    if (!banner) {
      banner = document.createElement("div");
      banner.className = "cd-bn-banner";
      banner.setAttribute("role", "status");
      document.body.appendChild(banner);
      banner.addEventListener("click", (e) => {
        if (e.target.closest(".cd-bn-banner-x")) { hideBanner(); return; }
        openPanel();
      });
    }
    banner.className = `cd-bn-banner lvl-${it.level} mood-${moodOf(it)}`;
    banner.innerHTML = `<span class="cd-bn-banner-ico">${it.kind === "price_shock" ? "🚨" : "⚡"}</span>
      <div class="cd-bn-banner-body">
        <b>${esc(LEVEL[it.level] || "NEWS")} · ${esc(ist(it.published))} · ${esc(ago(it.published))}</b>
        <span>${esc(it.title)}</span>
        ${it.title_hi ? `<span class="cd-bn-banner-hi" lang="hi">${esc(it.title_hi)}</span>` : ""}
      </div>
      <button type="button" class="cd-bn-banner-x" aria-label="Dismiss">✕</button>`;
    requestAnimationFrame(() => banner.classList.add("is-shown"));
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, it.kind === "price_shock" ? 25000 : 12000);
  }

  function welcomeOpen() {
    const w = el("cdWelcome");
    return w && !w.hidden;
  }

  function maybePopup() {
    if (document.hidden || welcomeOpen() || (panel && !panel.hidden)) return;
    const now = Date.now() / 1000;
    const fresh = items.filter((it) => !popped.has(it.id) && !seen.has(it.id) && now - it.published <= POPUP_MAX_AGE_S
      && (it.level === "breaking" || it.level === "high"));
    if (!fresh.length) return;
    const top = fresh.sort((a, b) => ((b.kind === "price_shock") - (a.kind === "price_shock")) || (b.published - a.published))[0];
    fresh.forEach((it) => popped.add(it.id));
    save(POPPED_KEY, popped);
    showBanner(top);
  }

  async function refresh() {
    try {
      const session = await getSession();
      const email = String(session?.user?.email || "").toLowerCase();
      if (!session?.access_token || email !== OWNER_EMAIL) { lockOut(); return; }
      const res = await fetch("/api/news/breaking", { cache: "no-store", headers: { Authorization: `Bearer ${session.access_token}` } });
      if (res.status === 401 || res.status === 403) { lockOut(); return; }
      if (!res.ok) throw new Error(String(res.status));
      btn.hidden = false;
      const data = await res.json();
      items = Array.isArray(data.items) ? data.items : [];
      // Forget ids that dropped out of the 24h window.
      const ids = new Set(items.map((it) => it.id));
      if (firstLoad) { seen = new Set([...seen].filter((id) => ids.has(id))); save(SEEN_KEY, seen); }
      updateBadge();
      if (panel && !panel.hidden) renderPanel();
      maybePopup();
    } catch (e) {
      /* keep the last list; try again on the next poll */
    } finally {
      firstLoad = false;
    }
  }

  async function getSession() {
    const until = Date.now() + 6000;
    while (Date.now() < until) {
      try {
        const client = window.marketDockSupabase;
        if (client?.auth) { const { data } = await client.auth.getSession(); return data?.session || null; }
      } catch (e) { /* not ready yet */ }
      await new Promise((r) => setTimeout(r, 400));
    }
    return null;
  }

  // Not the owner (or signed out): hide everything and drop the list.
  function lockOut() {
    items = [];
    btn.hidden = true;
    badge.hidden = true;
    hideBanner();
    if (panel && !panel.hidden) closePanel();
  }

  btn.addEventListener("click", () => { if (!btn.hidden) openPanel(); });
  window.addEventListener("cd-user-changed", () => { lockOut(); refresh(); });
  window.addEventListener("cd-auth-state", () => refresh());
  // Keep "x min pehle" fresh while the list is open.
  setInterval(() => {
    document.querySelectorAll(".cd-bn-ago[data-ts]").forEach((n) => { n.textContent = ago(Number(n.dataset.ts)); });
  }, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setTimeout(refresh, 1500);
  setInterval(refresh, POLL_MS);
})();
