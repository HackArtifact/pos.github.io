/* pos.js — the register / client-facing checkout view */
window.POS = window.POS || {};

POS.pos = (function () {
  const esc = POS.utils.esc;
  const money = POS.utils.money;

  // Cart lives in module state for the duration of the view.
  let cart = []; // [{productId, name, price, qty}]
  let activeCategory = "All";
  let search = "";

  function render() {
    const products = POS.store.getProducts();
    const categories = ["All", ...Array.from(new Set(products.map((p) => p.category)))];

    const content = `
      <div class="page pos-page">
        <div class="pos-grid">
          <section class="pos-products card">
            <div class="pos-toolbar">
              <div class="search-box">
                ${POS.ui.icon("search")}
                <input id="pos-search" type="text" placeholder="Search products…" value="${esc(search)}" autocomplete="off">
              </div>
              <form id="scan-form" class="scan-box">
                <input id="scan-input" type="text" placeholder="⌫ Scan or type barcode + Enter" autocomplete="off" inputmode="numeric">
              </form>
            </div>
            <div class="chips" id="category-chips">
              ${categories.map((c) => `<button class="chip ${c === activeCategory ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
            </div>
            <div class="product-grid" id="product-grid">
              ${renderProductCards(products)}
            </div>
          </section>

          <aside class="pos-cart card">
            <div class="cart-head">
              <h2>Current Sale</h2>
              <button class="btn-ghost danger small" data-action="clear-cart" ${cart.length ? "" : "disabled"}>Clear</button>
            </div>
            <div class="cart-items" id="cart-items">${renderCart()}</div>
            <div class="cart-summary">
              ${renderSummary()}
            </div>
            <button class="btn-primary big" id="pay-btn" ${cart.length ? "" : "disabled"}>
              Charge ${money(cartTotal().total)}
            </button>
          </aside>
        </div>
      </div>`;

    POS.app.setContent("register", content);
    wire();
  }

  function renderProductCards(products) {
    const term = search.trim().toLowerCase();
    const filtered = products.filter((p) => {
      const inCat = activeCategory === "All" || p.category === activeCategory;
      const inSearch = !term || p.name.toLowerCase().includes(term) || String(p.barcode).includes(term);
      return inCat && inSearch;
    });
    if (!filtered.length) {
      return `<div class="empty">No products match.</div>`;
    }
    return filtered.map((p) => {
      const out = (Number(p.stock) || 0) <= 0;
      return `
        <button class="product-card ${out ? "out" : ""}" data-add="${esc(p.id)}" ${out ? "disabled" : ""}>
          <div class="pc-cat">${esc(p.category)}</div>
          <div class="pc-name">${esc(p.name)}</div>
          <div class="pc-foot">
            <span class="pc-price">${money(p.price)}</span>
            <span class="pc-stock ${out ? "zero" : ""}">${out ? "Out" : p.stock + " left"}</span>
          </div>
        </button>`;
    }).join("");
  }

  function renderCart() {
    if (!cart.length) {
      return `<div class="empty cart-empty">Cart is empty.<br><small>Tap a product or scan a barcode.</small></div>`;
    }
    return cart.map((it) => `
      <div class="cart-row" data-row="${esc(it.productId)}">
        <div class="cr-info">
          <strong>${esc(it.name)}</strong>
          <span>${money(it.price)} each</span>
        </div>
        <div class="qty">
          <button class="qty-btn" data-dec="${esc(it.productId)}">−</button>
          <span class="qty-val">${it.qty}</span>
          <button class="qty-btn" data-inc="${esc(it.productId)}">+</button>
        </div>
        <div class="cr-total">${money(it.price * it.qty)}</div>
        <button class="cr-remove" data-remove="${esc(it.productId)}" title="Remove">${POS.ui.icon("trash")}</button>
      </div>`).join("");
  }

  function cartTotal() {
    const subtotal = cart.reduce((s, it) => s + it.price * it.qty, 0);
    const taxRate = 0; // kept simple; adjust here if tax is needed
    const tax = subtotal * taxRate;
    return { subtotal, tax, total: subtotal + tax, count: cart.reduce((s, it) => s + it.qty, 0) };
  }

  function renderSummary() {
    const t = cartTotal();
    return `
      <div class="sum-row"><span>Items</span><span>${t.count}</span></div>
      <div class="sum-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      <div class="sum-row total"><span>Total</span><span>${money(t.total)}</span></div>`;
  }

  // ---- cart mutations ----
  function addToCart(productId) {
    const p = POS.store.getProduct(productId);
    if (!p) return;
    if ((Number(p.stock) || 0) <= 0) { POS.ui.toast(p.name + " is out of stock.", "error"); return; }
    const row = cart.find((c) => c.productId === productId);
    const inCart = row ? row.qty : 0;
    if (inCart >= p.stock) { POS.ui.toast("Only " + p.stock + " in stock.", "error"); return; }
    if (row) row.qty += 1;
    else cart.push({ productId: p.id, name: p.name, price: p.price, qty: 1 });
    refresh();
  }

  function changeQty(productId, delta) {
    const row = cart.find((c) => c.productId === productId);
    if (!row) return;
    const p = POS.store.getProduct(productId);
    const next = row.qty + delta;
    if (next <= 0) { cart = cart.filter((c) => c.productId !== productId); }
    else if (p && next > p.stock) { POS.ui.toast("Only " + p.stock + " in stock.", "error"); return; }
    else { row.qty = next; }
    refresh();
  }

  function removeRow(productId) {
    cart = cart.filter((c) => c.productId !== productId);
    refresh();
  }

  // Re-render only the dynamic regions to keep scan focus snappy.
  function refresh() {
    const grid = document.getElementById("product-grid");
    if (grid) grid.innerHTML = renderProductCards(POS.store.getProducts());
    const items = document.getElementById("cart-items");
    if (items) items.innerHTML = renderCart();
    const summary = document.querySelector(".cart-summary");
    if (summary) summary.innerHTML = renderSummary();
    const pay = document.getElementById("pay-btn");
    if (pay) {
      pay.disabled = cart.length === 0;
      pay.textContent = "Charge " + money(cartTotal().total);
    }
    const clear = document.querySelector('[data-action="clear-cart"]');
    if (clear) clear.disabled = cart.length === 0;
  }

  // ---- payment ----
  function openPayment() {
    if (!cart.length) return;
    const t = cartTotal();
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>Payment</h2></div>
      <div class="pay-body">
        <div class="pay-due">
          <span>Amount due</span>
          <strong>${money(t.total)}</strong>
        </div>
        <div class="pay-methods">
          <button class="pay-method active" data-method="cash">Cash</button>
          <button class="pay-method" data-method="card">Card</button>
        </div>
        <div id="cash-area">
          <label class="field">
            <span>Cash received</span>
            <input id="cash-given" type="number" min="0" step="0.01" placeholder="0.00" autofocus>
          </label>
          <div class="quick-cash">
            ${quickCashButtons(t.total)}
          </div>
          <div class="change-line">Change due <strong id="change-amt">${money(0)}</strong></div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel-pay">Cancel</button>
        <button class="btn-primary" id="complete-sale">Complete sale</button>
      </div>
    `, { persistent: true });

    let method = "cash";
    const cashArea = m.querySelector("#cash-area");
    const cashInput = m.querySelector("#cash-given");
    const changeEl = m.querySelector("#change-amt");

    function recalcChange() {
      const given = parseFloat(cashInput.value) || 0;
      const change = given - t.total;
      changeEl.textContent = money(change > 0 ? change : 0);
      changeEl.classList.toggle("short", given > 0 && change < 0);
    }

    m.querySelectorAll(".pay-method").forEach((b) => {
      b.addEventListener("click", () => {
        m.querySelectorAll(".pay-method").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        method = b.dataset.method;
        cashArea.style.display = method === "cash" ? "" : "none";
      });
    });
    m.querySelectorAll(".quick-cash button").forEach((b) => {
      b.addEventListener("click", () => { cashInput.value = b.dataset.amt; recalcChange(); cashInput.focus(); });
    });
    cashInput.addEventListener("input", recalcChange);
    m.querySelector('[data-action="cancel-pay"]').addEventListener("click", POS.ui.closeModal);
    m.querySelector("#complete-sale").addEventListener("click", () => {
      const given = parseFloat(cashInput.value) || 0;
      if (method === "cash" && given < t.total) {
        POS.ui.toast("Cash received is less than total.", "error");
        return;
      }
      completeSale(method, method === "cash" ? given : t.total);
    });
    setTimeout(() => cashInput && cashInput.focus(), 50);
  }

  function quickCashButtons(total) {
    const denoms = [];
    const exact = Math.ceil(total);
    const set = new Set([exact, exact + (5 - (exact % 5 || 5)), Math.ceil(total / 10) * 10, Math.ceil(total / 20) * 20, Math.ceil(total / 50) * 50]);
    Array.from(set).filter((v) => v >= total).sort((a, b) => a - b).slice(0, 4).forEach((v) => denoms.push(v));
    return denoms.map((v) => `<button data-amt="${v}">${money(v)}</button>`).join("");
  }

  function completeSale(method, cashGiven) {
    const t = cartTotal();
    const user = POS.auth.current();
    const sale = {
      id: POS.utils.uid("s"),
      datetime: new Date().toISOString(),
      items: cart.map((c) => ({ productId: c.productId, name: c.name, price: c.price, qty: c.qty })),
      total: Math.round(t.total * 100) / 100,
      payment: method,
      cashGiven: cashGiven,
      change: method === "cash" ? Math.round((cashGiven - t.total) * 100) / 100 : 0,
      cashier: user ? user.id : null,
      cashierName: user ? user.name : "",
    };
    POS.store.recordSale(sale);
    POS.store.applyStockForSale(sale.items);
    const saved = cart.slice();
    cart = [];
    POS.ui.closeModal();
    showReceipt(sale, saved);
  }

  function showReceipt(sale) {
    const lines = sale.items.map((it) => `
      <div class="rc-line"><span>${it.qty} × ${esc(it.name)}</span><span>${money(it.price * it.qty)}</span></div>`).join("");
    POS.ui.modal(`
      <div class="receipt" id="receipt">
        <div class="rc-head">
          <strong>Aperture POS</strong>
          <div class="rc-sub">123 Market Street · Tel 555-0100</div>
        </div>
        <div class="rc-meta">
          <span>${POS.utils.prettyDateTime(sale.datetime)}</span>
          <span>Receipt ${esc(sale.id.slice(-6).toUpperCase())}</span>
          <span>Served by ${esc(sale.cashierName || "—")}</span>
        </div>
        <div class="rc-lines">${lines}</div>
        <div class="rc-tot"><span>TOTAL</span><span>${money(sale.total)}</span></div>
        <div class="rc-pay">
          <div><span>Paid (${esc(sale.payment)})</span><span>${money(sale.payment === "cash" ? sale.cashGiven : sale.total)}</span></div>
          ${sale.payment === "cash" ? `<div><span>Change</span><span>${money(sale.change)}</span></div>` : ""}
        </div>
        <div class="rc-foot">Thank you! · Items: ${sale.items.reduce((s, i) => s + i.qty, 0)}</div>
      </div>
      <div class="modal-actions no-print">
        <button class="btn-ghost" data-action="new-sale">New sale</button>
        <button class="btn-primary" data-action="print-receipt">${POS.ui.icon("print")} Print receipt</button>
      </div>
    `, { persistent: true });

    document.querySelector('[data-action="print-receipt"]').addEventListener("click", () => {
      document.body.classList.add("printing");
      window.print();
      setTimeout(() => document.body.classList.remove("printing"), 300);
    });
    document.querySelector('[data-action="new-sale"]').addEventListener("click", () => {
      POS.ui.closeModal();
      render();
    });
  }

  // ---- event wiring ----
  function wire() {
    const main = document.querySelector(".main");
    if (!main) return;

    main.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add]");
      if (addBtn) { addToCart(addBtn.dataset.add); return; }
      const inc = e.target.closest("[data-inc]");
      if (inc) { changeQty(inc.dataset.inc, +1); return; }
      const dec = e.target.closest("[data-dec]");
      if (dec) { changeQty(dec.dataset.dec, -1); return; }
      const rm = e.target.closest("[data-remove]");
      if (rm) { removeRow(rm.dataset.remove); return; }
      const chip = e.target.closest(".chip[data-cat]");
      if (chip) {
        activeCategory = chip.dataset.cat;
        document.querySelectorAll("#category-chips .chip").forEach((c) => c.classList.toggle("active", c === chip));
        document.getElementById("product-grid").innerHTML = renderProductCards(POS.store.getProducts());
        return;
      }
      if (e.target.closest('[data-action="clear-cart"]')) { cart = []; refresh(); return; }
      if (e.target.closest("#pay-btn")) { openPayment(); return; }
    });

    const searchInput = document.getElementById("pos-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        search = e.target.value;
        document.getElementById("product-grid").innerHTML = renderProductCards(POS.store.getProducts());
      });
    }

    const scanForm = document.getElementById("scan-form");
    const scanInput = document.getElementById("scan-input");
    if (scanForm && scanInput) {
      scanForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = scanInput.value.trim();
        scanInput.value = "";
        if (!code) return;
        const p = POS.store.findProductByBarcode(code);
        if (p) { addToCart(p.id); POS.ui.toast("Added " + p.name, "success"); }
        else POS.ui.toast("No product for barcode " + code, "error");
        scanInput.focus();
      });
      // Keep scanner focus unless the user is typing elsewhere.
      setTimeout(() => scanInput.focus(), 60);
    }
  }

  function enter() {
    cart = [];
    activeCategory = "All";
    search = "";
    render();
  }

  return { enter };
})();
