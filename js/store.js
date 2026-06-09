/* store.js — localStorage-backed data layer with seed data */
window.POS = window.POS || {};

POS.store = (function () {
  const KEYS = {
    users: "pos.users",
    products: "pos.products",
    sales: "pos.sales",
    meta: "pos.meta",
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn("store.read failed for", key, e);
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // ---- seed data (only written once) ----
  function seed() {
    const meta = read(KEYS.meta, null);
    if (meta && meta.seeded) return;

    const users = [
      { id: "u_admin", name: "Alex Admin", username: "admin", pin: "1234", role: "admin" },
      { id: "u_mgr", name: "Morgan Manager", username: "manager", pin: "2345", role: "manager" },
      { id: "u_cash", name: "Casey Cashier", username: "cashier", pin: "3456", role: "cashier" },
    ];

    const products = [
      { id: "p1", name: "Espresso", barcode: "1000001", category: "Drinks", price: 2.5, stock: 80, broken: 0 },
      { id: "p2", name: "Cappuccino", barcode: "1000002", category: "Drinks", price: 3.5, stock: 60, broken: 0 },
      { id: "p3", name: "Latte", barcode: "1000003", category: "Drinks", price: 3.8, stock: 55, broken: 0 },
      { id: "p4", name: "Orange Juice", barcode: "1000004", category: "Drinks", price: 3.0, stock: 40, broken: 2 },
      { id: "p5", name: "Croissant", barcode: "2000001", category: "Bakery", price: 2.2, stock: 30, broken: 1 },
      { id: "p6", name: "Blueberry Muffin", barcode: "2000002", category: "Bakery", price: 2.8, stock: 25, broken: 0 },
      { id: "p7", name: "Bagel", barcode: "2000003", category: "Bakery", price: 1.9, stock: 35, broken: 0 },
      { id: "p8", name: "Ham Sandwich", barcode: "3000001", category: "Food", price: 5.5, stock: 20, broken: 0 },
      { id: "p9", name: "Caesar Salad", barcode: "3000002", category: "Food", price: 6.5, stock: 15, broken: 0 },
      { id: "p10", name: "Chocolate Bar", barcode: "4000001", category: "Snacks", price: 1.5, stock: 100, broken: 3 },
      { id: "p11", name: "Potato Chips", barcode: "4000002", category: "Snacks", price: 1.8, stock: 90, broken: 0 },
      { id: "p12", name: "Bottled Water", barcode: "4000003", category: "Snacks", price: 1.2, stock: 120, broken: 0 },
    ];

    write(KEYS.users, users);
    write(KEYS.products, products);
    // Seed a little historical sales data so reports aren't empty.
    write(KEYS.sales, seedSales(products));
    write(KEYS.meta, { seeded: true, createdAt: new Date().toISOString() });
  }

  function seedSales(products) {
    const sales = [];
    const now = new Date();
    // Generate ~45 days of randomized sales for nicer trends.
    for (let dayBack = 45; dayBack >= 0; dayBack--) {
      const date = new Date(now);
      date.setDate(now.getDate() - dayBack);
      const txCount = 2 + Math.floor(Math.random() * 5);
      for (let t = 0; t < txCount; t++) {
        const itemCount = 1 + Math.floor(Math.random() * 3);
        const items = [];
        let total = 0;
        for (let i = 0; i < itemCount; i++) {
          const p = products[Math.floor(Math.random() * products.length)];
          const qty = 1 + Math.floor(Math.random() * 3);
          items.push({ productId: p.id, name: p.name, price: p.price, qty });
          total += p.price * qty;
        }
        const dt = new Date(date);
        dt.setHours(8 + Math.floor(Math.random() * 11), Math.floor(Math.random() * 60), 0, 0);
        sales.push({
          id: POS.utils.uid("s"),
          datetime: dt.toISOString(),
          items,
          total: Math.round(total * 100) / 100,
          payment: "cash",
          cashier: "u_cash",
        });
      }
    }
    return sales;
  }

  // ---- users ----
  function getUsers() { return read(KEYS.users, []); }
  function saveUsers(list) { write(KEYS.users, list); }
  function findUser(username) {
    return getUsers().find((u) => u.username.toLowerCase() === String(username).toLowerCase());
  }
  function addUser(user) {
    const list = getUsers();
    list.push(user);
    saveUsers(list);
    return user;
  }
  function updateUser(id, patch) {
    const list = getUsers();
    const idx = list.findIndex((u) => u.id === id);
    if (idx >= 0) { list[idx] = Object.assign({}, list[idx], patch); saveUsers(list); }
    return list[idx];
  }
  function deleteUser(id) {
    saveUsers(getUsers().filter((u) => u.id !== id));
  }

  // ---- products ----
  function getProducts() { return read(KEYS.products, []); }
  function saveProducts(list) { write(KEYS.products, list); }
  function findProductByBarcode(code) {
    const c = String(code).trim();
    return getProducts().find((p) => String(p.barcode) === c);
  }
  function getProduct(id) { return getProducts().find((p) => p.id === id); }
  function addProduct(p) {
    const list = getProducts();
    list.push(p);
    saveProducts(list);
    return p;
  }
  function updateProduct(id, patch) {
    const list = getProducts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx >= 0) { list[idx] = Object.assign({}, list[idx], patch); saveProducts(list); }
    return list[idx];
  }
  function deleteProduct(id) {
    saveProducts(getProducts().filter((p) => p.id !== id));
  }

  // ---- sales ----
  function getSales() { return read(KEYS.sales, []); }
  function saveSales(list) { write(KEYS.sales, list); }
  function recordSale(sale) {
    const list = getSales();
    list.push(sale);
    saveSales(list);
    return sale;
  }

  // Decrement on-hand stock when a sale completes.
  function applyStockForSale(items) {
    const list = getProducts();
    items.forEach((it) => {
      const p = list.find((x) => x.id === it.productId);
      if (p) p.stock = Math.max(0, (Number(p.stock) || 0) - it.qty);
    });
    saveProducts(list);
  }

  function resetAll() {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    seed();
  }

  return {
    KEYS, seed, resetAll,
    getUsers, saveUsers, findUser, addUser, updateUser, deleteUser,
    getProducts, saveProducts, findProductByBarcode, getProduct,
    addProduct, updateProduct, deleteProduct,
    getSales, saveSales, recordSale, applyStockForSale,
  };
})();
