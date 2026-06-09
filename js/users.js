/* users.js — admin-only user & role management */
window.POS = window.POS || {};

POS.users = (function () {
  const esc = POS.utils.esc;
  const ROLES = ["admin", "manager", "cashier"];

  function render() {
    const users = POS.store.getUsers();
    const rows = users.map((u) => {
      const perms = POS.auth.permsFor(u.role);
      const tags = Object.keys(perms).filter((k) => perms[k]).map((k) => `<span class="tag">${esc(k)}</span>`).join("");
      return `
        <tr data-id="${esc(u.id)}">
          <td><div class="cell-main">${esc(u.name)}</div><div class="cell-sub">@${esc(u.username)}</div></td>
          <td><span class="badge role-${esc(u.role)}">${esc(POS.auth.roleLabel(u.role))}</span></td>
          <td class="perm-tags">${tags}</td>
          <td class="stock-actions">
            <button class="btn-ghost small" data-edit="${esc(u.id)}">Edit</button>
            <button class="btn-ghost small danger" data-delete="${esc(u.id)}">${POS.ui.icon("trash")}</button>
          </td>
        </tr>`;
    }).join("");

    const content = `
      <div class="page">
        <div class="page-head">
          <h1>Users & Roles</h1>
          <div class="head-actions"><button class="btn-primary" data-action="add-user">+ New user</button></div>
        </div>

        <div class="card role-legend">
          <h2>Role permissions</h2>
          <table class="data-table compact">
            <thead><tr><th>Role</th><th>Register</th><th>Reports</th><th>Stock</th><th>Users</th></tr></thead>
            <tbody>
              ${ROLES.map((r) => {
                const p = POS.auth.permsFor(r);
                const c = (v) => v ? `<span class="check yes">✓</span>` : `<span class="check no">—</span>`;
                return `<tr><td><span class="badge role-${r}">${esc(POS.auth.roleLabel(r))}</span></td><td>${c(p.pos)}</td><td>${c(p.reports)}</td><td>${c(p.stock)}</td><td>${c(p.users)}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="card-head"><h2>Accounts</h2><span class="muted">${users.length} users</span></div>
          <table class="data-table">
            <thead><tr><th>Name</th><th>Role</th><th>Access</th><th>Actions</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;

    POS.app.setContent("users", content);
    wire();
  }

  function userForm(existing) {
    const u = existing || { name: "", username: "", pin: "", role: "cashier" };
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>${existing ? "Edit" : "New"} user</h2></div>
      <div class="form-grid">
        <label class="field"><span>Full name</span><input id="u-name" value="${esc(u.name)}" autofocus></label>
        <label class="field"><span>Username</span><input id="u-username" value="${esc(u.username)}" autocomplete="off"></label>
        <label class="field"><span>PIN</span><input id="u-pin" value="${esc(u.pin)}" inputmode="numeric" autocomplete="off"></label>
        <label class="field"><span>Role</span>
          <select id="u-role" class="select">
            ${ROLES.map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${esc(POS.auth.roleLabel(r))}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary" data-action="save">Save</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="save"]').onclick = () => {
      const name = m.querySelector("#u-name").value.trim();
      const username = m.querySelector("#u-username").value.trim();
      const pin = m.querySelector("#u-pin").value.trim();
      const role = m.querySelector("#u-role").value;
      if (!name || !username || !pin) { POS.ui.toast("All fields are required.", "error"); return; }
      const clash = POS.store.findUser(username);
      if (clash && (!existing || clash.id !== existing.id)) { POS.ui.toast("Username already taken.", "error"); return; }
      if (existing) {
        POS.store.updateUser(existing.id, { name, username, pin, role });
        POS.ui.toast("User updated", "success");
      } else {
        POS.store.addUser({ id: POS.utils.uid("u"), name, username, pin, role });
        POS.ui.toast("User created", "success");
      }
      POS.ui.closeModal();
      render();
    };
  }

  function confirmDelete(id) {
    const me = POS.auth.current();
    if (me && me.id === id) { POS.ui.toast("You can't delete your own account.", "error"); return; }
    const u = POS.store.getUsers().find((x) => x.id === id);
    if (!u) return;
    const admins = POS.store.getUsers().filter((x) => x.role === "admin");
    if (u.role === "admin" && admins.length <= 1) { POS.ui.toast("Can't delete the last admin.", "error"); return; }
    const m = POS.ui.modal(`
      <div class="modal-head"><h2>Delete user?</h2></div>
      <p class="section-note">“${esc(u.name)}” (@${esc(u.username)}) will be removed.</p>
      <div class="modal-actions">
        <button class="btn-ghost" data-action="cancel">Cancel</button>
        <button class="btn-primary danger" data-action="confirm">Delete</button>
      </div>`);
    m.querySelector('[data-action="cancel"]').onclick = POS.ui.closeModal;
    m.querySelector('[data-action="confirm"]').onclick = () => {
      POS.store.deleteUser(id);
      POS.ui.closeModal();
      POS.ui.toast("User deleted", "success");
      render();
    };
  }

  function wire() {
    const main = document.querySelector(".main");
    main.addEventListener("click", (e) => {
      const edit = e.target.closest("[data-edit]");
      if (edit) { userForm(POS.store.getUsers().find((u) => u.id === edit.dataset.edit)); return; }
      const del = e.target.closest("[data-delete]");
      if (del) { confirmDelete(del.dataset.delete); return; }
      if (e.target.closest('[data-action="add-user"]')) { userForm(null); return; }
    });
  }

  function enter() { render(); }

  return { enter };
})();
