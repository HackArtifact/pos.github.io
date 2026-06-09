# Aperture POS

A minimalist, frontend-only Point of Sale system. No build step, no server, no
dependencies — all data is stored in the browser (`localStorage`).

## Running it

Just open `index.html` in a modern browser (double-click it). That's it.

> The scripts are loaded as plain `<script>` tags (not ES modules), so it works
> directly from the file system. If your browser is strict, serve the folder with
> any static server and open `http://localhost:<port>/`.

## Demo accounts

| Role    | Username  | PIN  | Access                                  |
|---------|-----------|------|-----------------------------------------|
| Admin   | `admin`   | 1234 | Register, Reports, Stock, Users         |
| Manager | `manager` | 2345 | Register, Reports, Stock                |
| Cashier | `cashier` | 3456 | Register only                           |

## Features

- **Login** with PIN, then a role-gated **home** screen to pick a destination.
- **Register (POS):** product grid, category filters, live search, and a
  **barcode scan** field (scanners type the code + Enter). Cart with quantity
  controls, cash/card payment with change calculation, and a **printable receipt**.
  Completing a sale automatically decrements on-hand stock.
- **Reporting:** daily / weekly / monthly revenue chart, **sales per product**
  for the latest period, and a **weekly units-sold trend** line chart (per product
  or all). Headline KPIs for today and all-time.
- **Stock control:** set on-hand quantities, low-stock / out-of-stock badges,
  add/edit/delete products, plus a dedicated **broken stock** section to report
  damaged units (removed from on-hand) and write them off.
- **Users & Roles** (admin only): create/edit/delete staff accounts and see the
  permission matrix per role.

## Roles & permissions

Permissions are defined in [`js/auth.js`](js/auth.js) (`PERMISSIONS`). They drive
both the sidebar/home cards and the router guard, so a user can neither see nor
directly navigate to a page they lack access to.

## Project structure

```
index.html          # shell; loads scripts in order
css/styles.css       # all styling (CSS variables, light theme)
js/
  utils.js           # helpers: money, dates, ids, escaping
  store.js           # localStorage data layer + seed data
  auth.js            # session + role permissions
  components.js      # shell/nav, toast, modal, SVG bar & line charts
  pos.js             # register / checkout
  reports.js         # sales analytics
  stock.js           # stock control + broken stock
  users.js           # user & role management (admin)
  app.js             # router, login, home, bootstrap
```

## Resetting data

Seed data (products, users, ~45 days of sample sales) is written once on first
load. To wipe everything and re-seed, run in the browser console:

```js
POS.store.resetAll(); location.reload();
```
