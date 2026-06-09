/* utils.js — shared helpers attached to the global POS namespace */
window.POS = window.POS || {};

POS.utils = (function () {
  const CURRENCY = "$";

  function money(n) {
    const v = Number(n) || 0;
    return CURRENCY + v.toFixed(2);
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Tiny DOM-less HTML escaper for safe interpolation into templates.
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // --- date helpers (all local time) ---
  function startOfDay(d) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function ymd(d) {
    const x = new Date(d);
    const m = String(x.getMonth() + 1).padStart(2, "0");
    const day = String(x.getDate()).padStart(2, "0");
    return `${x.getFullYear()}-${m}-${day}`;
  }

  function ym(d) {
    const x = new Date(d);
    const m = String(x.getMonth() + 1).padStart(2, "0");
    return `${x.getFullYear()}-${m}`;
  }

  // ISO-ish week key: year + week number. Good enough for trend grouping.
  function isoWeekKey(d) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = (date.getUTCDay() + 6) % 7; // Mon=0
    date.setUTCDate(date.getUTCDate() - dayNum + 3); // nearest Thursday
    const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
    const week = 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
    return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
  }

  function startOfWeek(d) {
    const x = startOfDay(d);
    const day = (x.getDay() + 6) % 7; // Mon=0
    x.setDate(x.getDate() - day);
    return x;
  }

  function prettyDateTime(iso) {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  }

  function todayISODate() {
    return ymd(new Date());
  }

  return {
    CURRENCY, money, uid, esc,
    startOfDay, ymd, ym, isoWeekKey, startOfWeek,
    prettyDateTime, todayISODate,
  };
})();
