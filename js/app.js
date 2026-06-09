/* app.js — router, login, home, and bootstrap. Loaded last. */
window.POS = window.POS || {};

POS.app = (function () {
  const esc = POS.utils.esc;
  const root = () => document.getElementById("app");

  // Routes that require login, with the permission key each one needs.
  const GUARDED = {
    "/home": null,
    "/pos": "pos",
    "/reports": "reports",
    "/stock": "stock",
    "/users": "users",
  };

  // Render a view inside the app shell (sidebar + main). Used by feature modules.
  function setContent(activeRoute, html) {
    root().innerHTML = POS.ui.shell(activeRoute, html);
    wireShell();
  }

  function wireShell() {
    const btn = document.querySelector('[data-action="logout"]');
    if (btn) btn.addEventListener("click", () => {
      POS.auth.logout();
      location.hash = "#/login";
    });
  }

  // ---------------- login ----------------
  function renderLogin(error) {
    document.body.classList.add("auth-bg");
    root().innerHTML = `
      <div class="login-wrap">
        <div class="login-card">
          <div class="login-brand">
            <div class="brand-mark big">◧</div>
            <h1>Aperture <span>POS</span></h1>
            <p>Sign in to continue</p>
          </div>
          <form id="login-form" class="login-form" autocomplete="off">
            <label class="field">
              <span>Username</span>
              <input id="login-user" type="text" placeholder="admin" autofocus>
            </label>
            <label class="field">
              <span>PIN</span>
              <input id="login-pin" type="password" inputmode="numeric" placeholder="••••">
            </label>
            ${error ? `<div class="form-error">${esc(error)}</div>` : ""}
            <button type="submit" class="btn-primary big full">Sign in</button>
          </form>
          <div class="login-hint">
            <span>Demo accounts</span>
            <div class="hint-grid">
              <button class="hint" data-u="admin" data-p="1234"><strong>Admin</strong>admin · 1234</button>
              <button class="hint" data-u="manager" data-p="2345"><strong>Manager</strong>manager · 2345</button>
              <button class="hint" data-u="cashier" data-p="3456"><strong>Cashier</strong>cashier · 3456</button>
            </div>
          </div>
        </div>
      </div>`;

    const form = document.getElementById("login-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const u = document.getElementById("login-user").value.trim();
      const p = document.getElementById("login-pin").value.trim();
      const res = POS.auth.login(u, p);
      if (!res.ok) { renderLogin(res.error); return; }
      document.body.classList.remove("auth-bg");
      location.hash = "#/home";
    });
    root().querySelectorAll(".hint").forEach((h) => {
      h.addEventListener("click", () => {
        document.getElementById("login-user").value = h.dataset.u;
        document.getElementById("login-pin").value = h.dataset.p;
        document.getElementById("login-pin").focus();
      });
    });
  }

  // ---------------- home (choose side) ----------------
  function renderHome() {
    const u = POS.auth.current();
    const cards = [];
    if (POS.auth.can("pos")) {
      cards.push(homeCard("register", "Register", "Sell products, scan barcodes, take payment and print receipts.", "#/pos"));
    }
    if (POS.auth.can("reports")) {
      cards.push(homeCard("reports", "Reporting", "Daily, weekly and monthly sales, product trends and insights.", "#/reports"));
    }
    if (POS.auth.can("stock")) {
      cards.push(homeCard("stock", "Stock Control", "Manage on-hand quantities, low-stock alerts and broken stock.", "#/stock"));
    }
    if (POS.auth.can("users")) {
      cards.push(homeCard("users", "Users & Roles", "Create staff accounts and control what each role can access.", "#/users"));
    }

    const content = `
      <div class="page home-page">
        <div class="welcome">
          <h1>Welcome back, ${esc((u.name || "").split(" ")[0])}</h1>
          <p>Signed in as <strong>${esc(POS.auth.roleLabel(u.role))}</strong>. Choose where you'd like to go.</p>
        </div>
        <div class="home-grid">${cards.join("")}</div>
      </div>`;
    setContent("home", content);
  }

  function homeCard(iconName, title, desc, href) {
    return `
      <a class="home-card" href="${href}">
        <div class="hc-icon">${POS.ui.icon(iconName)}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(desc)}</p>
        <span class="hc-go">Open →</span>
      </a>`;
  }

  function renderForbidden() {
    setContent("home", `
      <div class="page">
        <div class="forbidden">
          <h1>No access</h1>
          <p>Your role doesn't have permission to view this page.</p>
          <a class="btn-primary" href="#/home">Back to home</a>
        </div>
      </div>`);
  }

  // ---------------- router ----------------
  function route() {
    const hash = location.hash.replace(/^#/, "") || "/login";
    const path = hash.split("?")[0];
    const user = POS.auth.current();

    if (path === "/login") {
      if (user) { location.hash = "#/home"; return; }
      renderLogin();
      return;
    }

    // All other routes require auth.
    if (!user) { location.hash = "#/login"; return; }
    document.body.classList.remove("auth-bg");

    if (!(path in GUARDED)) { location.hash = "#/home"; return; }
    const needed = GUARDED[path];
    if (needed && !POS.auth.can(needed)) { renderForbidden(); return; }

    switch (path) {
      case "/home": renderHome(); break;
      case "/pos": POS.pos.enter(); break;
      case "/reports": POS.reports.enter(); break;
      case "/stock": POS.stock.enter(); break;
      case "/users": POS.users.enter(); break;
      default: location.hash = "#/home";
    }
    // Scroll main back to top on navigation.
    const main = document.querySelector(".main");
    if (main) main.scrollTop = 0;
  }

  function init() {
    POS.store.seed();
    window.addEventListener("hashchange", route);
    route();
  }

  return { init, setContent, renderHome };
})();

document.addEventListener("DOMContentLoaded", POS.app.init);
