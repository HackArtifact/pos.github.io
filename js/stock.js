/* stock.js — stock control: set on-hand levels, manage broken stock, add/edit products */
window.POS = window.POS || {};

POS.stock = (function () {
  const esc = POS.utils.esc;
  const money = POS.utils.money;

  const LOW_THRESHOLD = 10;
  let tab = "levels"; // levels | broken

  function render() {
    const products = POS.store.getProducts();
    const lowCount = products.filter((p) => (Number(p.stock) || 0) <= LOW_THRESHOLD && (Number(p.stock) || 0) > 0).length;
    const outCount = products.filter((p) => (Number(p.stock) || 0) <= 0).length;
    const brokenTotal = products.reduce((s, p) => s + (Number(p.broken) || 0), 0);

    const content = `
      <div class="page">
        <div class="page-head">
          <h1>Stock Control</h1>
          <div class="head-actions">
            <button class="btn-primary" data-action="add-product">+ New product</button>
          </div>
        </div>

        <div class="kpi-row">
          ${kpi("Products", products.length)}
          ${kpi("Low stock", lowCount, lowCount ? "warn" : "")}
          ${kpi("Out of stock", outCount, outCount ? "danger" : "")}
          ${kpi("Broken units", brokenTotal, brokenTotal ? "warn" : "")}
        </div>

        <div class="card">
          <div class="segmented">
            <button class="seg ${tab === "levels" ? "active" : ""}" data-tab="levels">Stock levels</button>
            <button class="seg ${tab === "broken" ? "active" : ""}" data-tab="broken">Broken stock</button>
          </div>
          ${tab === "levels" ? renderLevels(products) : renderBroken(products)}
        </div>
      </div>`;

    POS.app.setContent("stock", content);
    wire();
  }

  function statusBadge(stock) {
    const s = Number(stock) || 0;
    if (s <= 0) return `<span class="badge danger">Out</span>`;
    if (s <= LOW_THRESHOLD) return `<span class="badge warn">Low</span>`;
    return `<span class="badge ok">OK</span>`;
  }

  function renderLevels(products) {
    const rows = products.map((p) => `
      <tr data-id="${esc(p.id)}">
        <td>
          <div class="cell-main">${esc(p.name)}</div>
          <div class="cell-sub">${esc(p.category)} · ${esc(p.barcode)}</div>
        </td>
        <td class="num">${money(p.price)}</td>
        <td>${statusBadge(p.stock)}</td>
        <td class="num"><strong>${Number(p.stock) || 0}</strong></td>
        <td class="stock-actions">
          <button class="qty-btn" data-adjust="${esc(p.id)}" data-delta="-1">−</button>
          <button class="qty-btn" data-adjust="${esc(p.id)}" data-delta="1">+</button>
          <button class="btn-ghost small" data-set-stock="${esc(p.id)}">Set</button>
          <button class="btn-ghost small" data-edit="${esc(p.id)}">Edit</button>
          <button class="btn-ghost small danger" data-delete="${esc(p.id)}">${POS.ui.icon("trash")}</button>
        </td>
      </tr>`).join("");

    return `
      <table class="data-table">
        <thead><tr><th>Product</th><th class="num">Price</th><th>Status</th><th class="num">On hand</th><th>Adjust</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="empty">No products.</td></tr>`}</tbody>
      </table>`;
  }

  function renderBroken(products) {
    const rows = products.map((p) => `
      <tr data-id="${esc(p.id)}">
        <td>
          <div class="cell-main">${esc(p.name)}</div>
          <div class="cell-sub">${esc(p.category)}</div>
        </td>
        <td class="num">${Number(p.stock) || 0}</td>
        <td class="num"><strong class="${(Number(p.broken) || 0) > 0 ? "text-warn" : ""}">${Number(p.broken) || 0}</strong></td>
        <td class="stock-actions">
          <button class="btn-ghost small" data-report-broken="${esc(p.id)}">Report broken</button>
          <button class="btn-ghost small" data-clear-broken="${esc(p.id)}" ${(Number(p.broken) || 0) > 0 ? "" : "disabled"}>Write off</button>
        </td>
      </tr>`).join("");

    return `
      <p class="section-note">Report damaged/expired units. Reporting broken stock removes them from the on-hand count. “Write off” clears the broken tally once disposed.</p>
      <table class="data-table">
        <thead><tr><th>Product</th><th class="num">On hand</th><th class="num">Broken</th><th>Actions</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" class="empty">No products.</td></tr>`}</tbody>
      </table>`;
  }

  function kpi(label, value, mod) {
    return `<div class="kpi ${mod || ""}"><span class="kpi-label">${esc(label)}</span><strong class="kpi-value">${value}</strong></div>`;
  }

  // ---- actions ----
  function adjust(id, delta) {
    const p = POS.store.getProduct(id);
    if (!p) return;
    const next = Math.max(0, (Number(p.stock) || 0) + delta);
    POS.store.updateProduct(id, { stock: next });
    render();
  }

  function promptSetStock(id) {
    const p = POS.store.getProduct(id);
    if (!p) return;
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>Set stock — ${esc(p.name)}</h2></div>
      <label class="field"><span>On-hand quantity</span>
        <input id="set-qty" type="number" min="0" step="1" value="${Number(p.stock) || 0}" autofocus></label>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary" data-action="save">Save</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="save"]').onclick = () => {
      const v = Math.max(0, parseInt(m.querySelector("#set-qty").value, 10) || 0);
      POS.store.updateProduct(id, { stock: v });
      POS.ui.closeModal();
      POS.ui.toast("Stock updated", "success");
      render();
    };
  }

  function promptReportBroken(id) {
    const p = POS.store.getProduct(id);
    if (!p) return;
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>Report broken — ${esc(p.name)}</h2></div>
      <p class="section-note">On hand: ${Number(p.stock) || 0}. These units will be moved out of on-hand stock.</p>
      <label class="field"><span>Broken quantity</span>
        <input id="brk-qty" type="number" min="1" step="1" value="1" autofocus></label>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary" data-action="save">Report</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="save"]').onclick = () => {
      const qty = Math.max(1, parseInt(m.querySelector("#brk-qty").value, 10) || 0);
      const onHand = Number(p.stock) || 0;
      const take = Math.min(qty, onHand);
      POS.store.updateProduct(id, {
        stock: onHand - take,
        broken: (Number(p.broken) || 0) + take,
      });
      POS.ui.closeModal();
      if (take < qty) POS.ui.toast(`Only ${onHand} on hand; reported ${take}.`, "warn");
      else POS.ui.toast("Broken stock reported", "success");
      render();
    };
  }

  function clearBroken(id) {
    const p = POS.store.getProduct(id);
    if (!p || !(Number(p.broken) > 0)) return;
    POS.store.updateProduct(id, { broken: 0 });
    POS.ui.toast("Broken stock written off", "success");
    render();
  }

  function productForm(existing) {
    const p = existing || { name: "", barcode: "", category: "", price: "", stock: 0, broken: 0 };
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>${existing ? "Edit" : "New"} product</h2></div>
      <div class="form-grid">
        <label class="field"><span>Name</span><input id="f-name" value="${esc(p.name)}" autofocus></label>
        <label class="field"><span>Category</span><input id="f-cat" value="${esc(p.category)}" list="cat-list"></label>
        <label class="field"><span>Barcode</span><input id="f-barcode" value="${esc(p.barcode)}" inputmode="numeric"></label>
        <label class="field"><span>Price</span><input id="f-price" type="number" min="0" step="0.01" value="${esc(p.price)}"></label>
        <label class="field"><span>On hand</span><input id="f-stock" type="number" min="0" step="1" value="${esc(p.stock)}"></label>
      </div>
      <datalist id="cat-list">${Array.from(new Set(POS.store.getProducts().map((x) => x.category))).map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary" data-action="save">Save</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="save"]').onclick = () => {
      const name = m.querySelector("#f-name").value.trim();
      const barcode = m.querySelector("#f-barcode").value.trim();
      const category = m.querySelector("#f-cat").value.trim() || "General";
      const price = parseFloat(m.querySelector("#f-price").value) || 0;
      const stock = Math.max(0, parseInt(m.querySelector("#f-stock").value, 10) || 0);
      if (!name) { POS.ui.toast("Name is required.", "error"); return; }
      // Guard against duplicate barcodes.
      if (barcode) {
        const clash = POS.store.findProductByBarcode(barcode);
        if (clash && (!existing || clash.id !== existing.id)) {
          POS.ui.toast("Barcode already used by " + clash.name, "error");
          return;
        }
      }
      if (existing) {
        POS.store.updateProduct(existing.id, { name, barcode, category, price, stock });
        POS.ui.toast("Product updated", "success");
      } else {
        POS.store.addProduct({ id: POS.utils.uid("p"), name, barcode, category, price, stock, broken: 0 });
        POS.ui.toast("Product added", "success");
      }
      POS.ui.closeModal();
      render();
    };
  }

  function confirmDelete(id) {
    const p = POS.store.getProduct(id);
    if (!p) return;
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>Delete product?</h2></div>
      <p class="section-note">“${esc(p.name)}” will be removed. Past sales are unaffected.</p>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary danger" data-action="confirm">Delete</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="confirm"]').onclick = () => {
      POS.store.deleteProduct(id);
      POS.ui.closeModal();
      POS.ui.toast("Product deleted", "success");
      render();
    };
  }

  function wire() {
    const main = document.querySelector(".main");
    main.addEventListener("click", (e) => {
      const t = e.target;
      const tabBtn = t.closest("[data-tab]");
      if (tabBtn) { tab = tabBtn.dataset.tab; render(); return; }
      const adj = t.closest("[data-adjust]");
      if (adj) { adjust(adj.dataset.adjust, parseInt(adj.dataset.delta, 10)); return; }
      const set = t.closest("[data-set-stock]");
      if (set) { promptSetStock(set.dataset.setStock); return; }
      const edit = t.closest("[data-edit]");
      if (edit) { productForm(POS.store.getProduct(edit.dataset.edit)); return; }
      const del = t.closest("[data-delete]");
      if (del) { confirmDelete(del.dataset.delete); return; }
      const rb = t.closest("[data-report-broken]");
      if (rb) { promptReportBroken(rb.dataset.reportBroken); return; }
      const cb = t.closest("[data-clear-broken]");
      if (cb && !cb.disabled) { clearBroken(cb.dataset.clearBroken); return; }
      if (t.closest('[data-action="add-product"]')) { productForm(null); return; }
    });
  }

  function enter() { tab = "levels"; render(); }

  return { enter };
})();
