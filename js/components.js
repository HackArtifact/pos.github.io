/* components.js — shared layout, toast, modal, and lightweight SVG charts */
window.POS = window.POS || {};

POS.ui = (function () {
  const esc = POS.utils.esc;

  // ---------- toast ----------
  let toastTimer = null;
  function toast(message, type) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      document.body.appendChild(el);
    }
    el.className = "toast show " + (type || "info");
    el.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = "toast"; }, 2600);
  }

  // ---------- modal ----------
  function modal(html, opts) {
    opts = opts || {};
    closeModal();
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "modal-overlay";
    overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("open"));
    if (!opts.persistent) {
      overlay.addEventListener("mousedown", (e) => {
        if (e.target === overlay) closeModal();
      });
    }
    document.addEventListener("keydown", escClose);
    return overlay.querySelector(".modal");
  }
  function escClose(e) { if (e.key === "Escape") closeModal(); }
  function closeModal() {
    const o = document.getElementById("modal-overlay");
    if (o) o.remove();
    document.removeEventListener("keydown", escClose);
  }

  // ---------- icons (inline SVG, currentColor) ----------
  const ICONS = {
    register: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v4H3zM5 7v14h14V7M9 11h6"/></svg>',
    reports: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 0 0 0-6M21 20c0-2.5-1.5-4.6-3.5-5.5"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8M5 9v11h14V9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4v-6h16v6h-2M8 14h8v7H8z"/></svg>',
  };
  function icon(name) { return ICONS[name] || ""; }

  // ---------- app shell with sidebar nav ----------
  function shell(activeRoute, contentHTML) {
    const u = POS.auth.current();
    const nav = [];
    nav.push(navItem("home", "Home", "#/home", activeRoute));
    if (POS.auth.can("pos")) nav.push(navItem("register", "Register", "#/pos", activeRoute, "register"));
    if (POS.auth.can("reports")) nav.push(navItem("reports", "Reports", "#/reports", activeRoute, "reports"));
    if (POS.auth.can("stock")) nav.push(navItem("stock", "Stock", "#/stock", activeRoute, "stock"));
    if (POS.auth.can("users")) nav.push(navItem("users", "Users", "#/users", activeRoute, "users"));

    return `
      <div class="shell">
        <aside class="sidebar">
          <div class="brand">
            <div class="brand-mark">◧</div>
            <div class="brand-text"><strong>Aperture</strong><span>POS</span></div>
          </div>
          <nav class="nav">${nav.join("")}</nav>
          <div class="sidebar-foot">
            <div class="user-chip">
              <div class="avatar">${esc((u && u.name ? u.name[0] : "?")).toUpperCase()}</div>
              <div class="user-meta">
                <strong>${esc(u ? u.name : "")}</strong>
                <span>${esc(u ? POS.auth.roleLabel(u.role) : "")}</span>
              </div>
            </div>
            <button class="btn-ghost logout-btn" data-action="logout">${icon("logout")}<span>Sign out</span></button>
          </div>
        </aside>
        <main class="main">${contentHTML}</main>
      </div>`;
  }

  function navItem(iconName, label, href, active, key) {
    const isActive = active === (key || iconName);
    return `<a class="nav-item ${isActive ? "active" : ""}" href="${href}">${icon(iconName)}<span>${esc(label)}</span></a>`;
  }

  // ---------- SVG bar chart ----------
  // data: [{label, value}]
  function barChart(data, opts) {
    opts = opts || {};
    const w = opts.width || 720;
    const h = opts.height || 240;
    const pad = { t: 16, r: 12, b: 36, l: 40 };
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const max = Math.max(1, ...data.map((d) => d.value));
    const n = data.length || 1;
    const gap = 0.28;
    const band = innerW / n;
    const barW = band * (1 - gap);

    let bars = "";
    let labels = "";
    data.forEach((d, i) => {
      const bh = (d.value / max) * innerH;
      const x = pad.l + i * band + (band - barW) / 2;
      const y = pad.t + innerH - bh;
      bars += `<rect class="bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, bh).toFixed(1)}" rx="4"><title>${esc(d.label)}: ${d.value}</title></rect>`;
      // Show every label if few, else thin out.
      const show = n <= 12 || i % Math.ceil(n / 12) === 0;
      if (show) {
        labels += `<text class="axis-label" x="${(x + barW / 2).toFixed(1)}" y="${h - 12}" text-anchor="middle">${esc(d.label)}</text>`;
      }
    });

    // y gridlines
    let grid = "";
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const val = (max / steps) * s;
      const y = pad.t + innerH - (val / max) * innerH;
      grid += `<line class="grid" x1="${pad.l}" y1="${y.toFixed(1)}" x2="${w - pad.r}" y2="${y.toFixed(1)}"/>`;
      grid += `<text class="axis-label" x="${pad.l - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${Math.round(val)}</text>`;
    }

    return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${grid}${bars}${labels}</svg>`;
  }

  // ---------- SVG line chart (trends) ----------
  function lineChart(data, opts) {
    opts = opts || {};
    const w = opts.width || 720;
    const h = opts.height || 240;
    const pad = { t: 16, r: 16, b: 36, l: 40 };
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const max = Math.max(1, ...data.map((d) => d.value));
    const n = data.length;
    const stepX = n > 1 ? innerW / (n - 1) : 0;

    const pts = data.map((d, i) => {
      const x = pad.l + i * stepX;
      const y = pad.t + innerH - (d.value / max) * innerH;
      return { x, y, d };
    });

    let grid = "";
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const val = (max / steps) * s;
      const y = pad.t + innerH - (val / max) * innerH;
      grid += `<line class="grid" x1="${pad.l}" y1="${y.toFixed(1)}" x2="${w - pad.r}" y2="${y.toFixed(1)}"/>`;
      grid += `<text class="axis-label" x="${pad.l - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${Math.round(val)}</text>`;
    }

    const linePath = pts.map((p, i) => (i === 0 ? "M" : "L") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
    const areaPath = linePath + ` L${(pad.l + innerW).toFixed(1)} ${(pad.t + innerH).toFixed(1)} L${pad.l} ${(pad.t + innerH).toFixed(1)} Z`;

    let dots = "";
    let labels = "";
    pts.forEach((p, i) => {
      dots += `<circle class="dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5"><title>${esc(p.d.label)}: ${p.d.value}</title></circle>`;
      const show = n <= 12 || i % Math.ceil(n / 12) === 0 || i === n - 1;
      if (show) labels += `<text class="axis-label" x="${p.x.toFixed(1)}" y="${h - 12}" text-anchor="middle">${esc(p.d.label)}</text>`;
    });

    return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">
      ${grid}
      <path class="area" d="${areaPath}"/>
      <path class="line" d="${linePath}"/>
      ${dots}${labels}
    </svg>`;
  }

  return { toast, modal, closeModal, icon, shell, barChart, lineChart };
})();
