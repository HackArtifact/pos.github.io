/* reports.js — sales analytics: daily/weekly/monthly per product + weekly trend */
window.POS = window.POS || {};

POS.reports = (function () {
  const esc = POS.utils.esc;
  const money = POS.utils.money;
  const U = POS.utils;

  let period = "daily";   // daily | weekly | monthly
  let trendProduct = "ALL";

  function periodKey(date) {
    const d = new Date(date);
    if (period === "daily") return U.ymd(d);
    if (period === "weekly") return U.isoWeekKey(d);
    return U.ym(d);
  }

  // Aggregate sales in the most recent period bucket, broken down per product.
  function currentPeriodBreakdown() {
    const sales = POS.store.getSales();
    if (!sales.length) return { key: "—", rows: [], total: 0, count: 0 };
    // Find the latest bucket present in the data.
    const latestKey = sales
      .map((s) => periodKey(s.datetime))
      .sort()
      .pop();

    const byProduct = {};
    let total = 0;
    let txCount = 0;
    sales.forEach((s) => {
      if (periodKey(s.datetime) !== latestKey) return;
      txCount++;
      s.items.forEach((it) => {
        const row = byProduct[it.productId] || (byProduct[it.productId] = { name: it.name, qty: 0, revenue: 0 });
        row.qty += it.qty;
        row.revenue += it.price * it.qty;
        total += it.price * it.qty;
      });
    });
    const rows = Object.values(byProduct).sort((a, b) => b.revenue - a.revenue);
    return { key: latestKey, rows, total, count: txCount };
  }

  // Revenue per recent bucket — used for the headline bar chart.
  function revenueByBucket(limit) {
    const sales = POS.store.getSales();
    const map = {};
    sales.forEach((s) => {
      const k = periodKey(s.datetime);
      map[k] = (map[k] || 0) + s.total;
    });
    const keys = Object.keys(map).sort();
    const sliced = keys.slice(-limit);
    return sliced.map((k) => ({ label: shortLabel(k), value: Math.round(map[k]) }));
  }

  function shortLabel(key) {
    if (period === "weekly") return key.split("-W")[1] ? "W" + key.split("-W")[1] : key;
    if (period === "monthly") {
      const [y, m] = key.split("-");
      const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return names[(parseInt(m, 10) || 1) - 1];
    }
    // daily -> MM/DD
    const [, m, d] = key.split("-");
    return `${m}/${d}`;
  }

  // Weekly units-sold trend for a product (or all products).
  function weeklyTrend(productId, weeks) {
    const sales = POS.store.getSales();
    const map = {};
    sales.forEach((s) => {
      const wk = U.isoWeekKey(new Date(s.datetime));
      s.items.forEach((it) => {
        if (productId !== "ALL" && it.productId !== productId) return;
        map[wk] = (map[wk] || 0) + it.qty;
      });
    });
    const keys = Object.keys(map).sort().slice(-weeks);
    return keys.map((k) => ({ label: "W" + (k.split("-W")[1] || ""), value: map[k] }));
  }

  function kpis() {
    const sales = POS.store.getSales();
    const todayKey = U.ymd(new Date());
    let todayRev = 0, todayTx = 0, todayUnits = 0;
    sales.forEach((s) => {
      if (U.ymd(s.datetime) === todayKey) {
        todayRev += s.total; todayTx++;
        s.items.forEach((it) => (todayUnits += it.qty));
      }
    });
    const allRev = sales.reduce((a, s) => a + s.total, 0);
    return { todayRev, todayTx, todayUnits, allRev, allTx: sales.length };
  }

  function render() {
    const k = kpis();
    const breakdown = currentPeriodBreakdown();
    const revData = revenueByBucket(period === "daily" ? 14 : period === "weekly" ? 10 : 12);
    const products = POS.store.getProducts();
    const trend = weeklyTrend(trendProduct, 10);

    const periodTabs = ["daily", "weekly", "monthly"].map((p) =>
      `<button class="seg ${p === period ? "active" : ""}" data-period="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`
    ).join("");

    const breakdownRows = breakdown.rows.length
      ? breakdown.rows.map((r) => `
          <tr>
            <td>${esc(r.name)}</td>
            <td class="num">${r.qty}</td>
            <td class="num">${money(r.revenue)}</td>
            <td class="num">${breakdown.total ? Math.round((r.revenue / breakdown.total) * 100) : 0}%</td>
          </tr>`).join("")
      : `<tr><td colspan="4" class="empty">No sales recorded yet.</td></tr>`;

    const content = `
      <div class="page">
        <div class="page-head">
          <h1>Reports</h1>
          <div class="segmented">${periodTabs}</div>
        </div>

        <div class="kpi-row">
          ${kpiCard("Today's revenue", money(k.todayRev))}
          ${kpiCard("Today's sales", k.todayTx)}
          ${kpiCard("Units today", k.todayUnits)}
          ${kpiCard("All-time revenue", money(k.allRev))}
        </div>

        <div class="card">
          <div class="card-head">
            <h2>${period[0].toUpperCase() + period.slice(1)} revenue</h2>
            <span class="muted">last ${revData.length} ${period === "monthly" ? "months" : period === "weekly" ? "weeks" : "days"}</span>
          </div>
          ${revData.length ? POS.ui.barChart(revData) : `<div class="empty">No data.</div>`}
        </div>

        <div class="report-cols">
          <div class="card">
            <div class="card-head">
              <h2>Sales per product</h2>
              <span class="muted">${esc(prettyBucket(breakdown.key))}</span>
            </div>
            <table class="data-table">
              <thead><tr><th>Product</th><th class="num">Units</th><th class="num">Revenue</th><th class="num">Share</th></tr></thead>
              <tbody>${breakdownRows}</tbody>
            </table>
          </div>

          <div class="card">
            <div class="card-head">
              <h2>Weekly units sold</h2>
              <select id="trend-product" class="select">
                <option value="ALL" ${trendProduct === "ALL" ? "selected" : ""}>All products</option>
                ${products.map((p) => `<option value="${esc(p.id)}" ${trendProduct === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
              </select>
            </div>
            ${trend.length ? POS.ui.lineChart(trend) : `<div class="empty">No data.</div>`}
          </div>
        </div>
      </div>`;

    POS.app.setContent("reports", content);
    wire();
  }

  function prettyBucket(key) {
    if (key === "—") return "—";
    if (period === "daily") return new Date(key).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    if (period === "weekly") return "Week " + (key.split("-W")[1] || "") + ", " + key.split("-W")[0];
    const [y, m] = key.split("-");
    return new Date(parseInt(y), parseInt(m) - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function kpiCard(label, value) {
    return `<div class="kpi"><span class="kpi-label">${esc(label)}</span><strong class="kpi-value">${value}</strong></div>`;
  }

  function wire() {
    const main = document.querySelector(".main");
    main.querySelectorAll("[data-period]").forEach((b) => {
      b.addEventListener("click", () => { period = b.dataset.period; render(); });
    });
    const sel = document.getElementById("trend-product");
    if (sel) sel.addEventListener("change", (e) => { trendProduct = e.target.value; render(); });
  }

  function enter() { render(); }

  return { enter };
})();
