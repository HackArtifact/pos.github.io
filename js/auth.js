/* auth.js — session + role-based permissions */
window.POS = window.POS || {};

POS.auth = (function () {
  const SESSION_KEY = "pos.session";

  // What each role is allowed to access. Drives both routing guards and the UI.
  const PERMISSIONS = {
    admin: { pos: true, reports: true, stock: true, users: true },
    manager: { pos: true, reports: true, stock: true, users: false },
    cashier: { pos: true, reports: false, stock: false, users: false },
  };

  const ROLE_LABELS = {
    admin: "Administrator",
    manager: "Manager",
    cashier: "Cashier",
  };

  function login(username, pin) {
    const user = POS.store.findUser(username);
    if (!user) return { ok: false, error: "Unknown username." };
    if (String(user.pin) !== String(pin)) return { ok: false, error: "Incorrect PIN." };
    const session = { userId: user.id, role: user.role, name: user.name, at: Date.now() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, user };
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function current() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      // Re-resolve against the store so role/name changes take effect.
      const user = POS.store.getUsers().find((u) => u.id === s.userId);
      return user || null;
    } catch (e) {
      return null;
    }
  }

  function can(permission) {
    const u = current();
    if (!u) return false;
    const perms = PERMISSIONS[u.role] || {};
    return !!perms[permission];
  }

  function permsFor(role) {
    return PERMISSIONS[role] || {};
  }

  function roleLabel(role) {
    return ROLE_LABELS[role] || role;
  }

  return { login, logout, current, can, permsFor, roleLabel, PERMISSIONS, ROLE_LABELS };
})();
