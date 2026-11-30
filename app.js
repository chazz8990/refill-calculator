(function () {
  "use strict";

  // Keep this key stable so an app update does not wipe saved dates.
  const STORAGE_KEY = "refill_entries_v1";
  const LEGACY_KEY = "refill_dates_v1";
  const REFILL_DAYS = 35;
  const SEED_DATES = [
    "2026-10-27",
    "2026-10-30",
    "2026-11-02",
    "2026-11-05",
    "2026-11-09",
  ];
  const MED_KEY = "medcard_entries_v1";
  const DOC_KEY = "doctor_entries_v1";
  const TAB_KEY = "tracker_tab_v1";

  const listEl = document.getElementById("list");
  const listCount = document.getElementById("listCount");
  const nextWrap = document.getElementById("nextWrap");
  const storageBanner = document.getElementById("storageBanner");
  const noteInput = document.getElementById("note");
  const dateInput = document.getElementById("dispenseDate");
  const qtyInput = document.getElementById("qty");
  const qtyMinus = document.getElementById("qtyMinus");
  const qtyPlus = document.getElementById("qtyPlus");
  const addBtn = document.getElementById("addBtn");
  const cancelBtn = document.getElementById("cancelBtn");
  const openAddBtn = document.getElementById("openAdd");
  const clearBtn = document.getElementById("clearAll");
  const entryForm = document.getElementById("entryForm");
  const sheet = document.getElementById("sheet");
  const sheetBackdrop = document.getElementById("sheetBackdrop");
  const sheetTitle = document.getElementById("sheetTitle");
  const formDock = document.getElementById("formDock");
  const viewRefills = document.getElementById("viewRefills");
  const viewCare = document.getElementById("viewCare");
  const tabRefills = document.getElementById("tabRefills");
  const tabCare = document.getElementById("tabCare");

  const medVisitPair = document.getElementById("medVisitPair");
  const medTotals = document.getElementById("medTotals");
  const medList = document.getElementById("medList");
  const medCount = document.getElementById("medCount");
  const medForm = document.getElementById("medForm");
  const medFormDock = document.getElementById("medFormDock");
  const medSheet = document.getElementById("medSheet");
  const medSheetTitle = document.getElementById("medSheetTitle");
  const medNote = document.getElementById("medNote");
  const medDate = document.getElementById("medDate");
  const medPrice = document.getElementById("medPrice");
  const medAddBtn = document.getElementById("medAddBtn");

  const docVisitPair = document.getElementById("docVisitPair");
  const docTotals = document.getElementById("docTotals");
  const docUpcomingList = document.getElementById("docUpcomingList");
  const docHistoryList = document.getElementById("docHistoryList");
  const docUpcomingCount = document.getElementById("docUpcomingCount");
  const docHistoryCount = document.getElementById("docHistoryCount");
  const docForm = document.getElementById("docForm");
  const docFormDock = document.getElementById("docFormDock");
  const docSheet = document.getElementById("docSheet");
  const docSheetTitle = document.getElementById("docSheetTitle");
  const docNote = document.getElementById("docNote");
  const docDate = document.getElementById("docDate");
  const docTime = document.getElementById("docTime");
  const docPrice = document.getElementById("docPrice");
  const docAddBtn = document.getElementById("docAddBtn");

  const confirmBackdrop = document.getElementById("confirmBackdrop");
  const confirmTitle = document.getElementById("confirmTitle");
  const confirmMessage = document.getElementById("confirmMessage");
  const confirmOk = document.getElementById("confirmOk");
  const confirmCancel = document.getElementById("confirmCancel");

  const backupBtn = document.getElementById("backupBtn");
  const importBtn = document.getElementById("importBtn");
  const backupBackdrop = document.getElementById("backupBackdrop");
  const backupArea = document.getElementById("backupArea");
  const copyBackup = document.getElementById("copyBackup");
  const closeBackup = document.getElementById("closeBackup");
  const importBackdrop = document.getElementById("importBackdrop");
  const importArea = document.getElementById("importArea");
  const importGo = document.getElementById("importGo");
  const closeImport = document.getElementById("closeImport");
  const importError = document.getElementById("importError");

  let editingId = null;
  let editingMedId = null;
  let editingDocId = null;
  let currentTab = "refills";
  let confirmResolver = null;
  const memory = {};
  let storageOK = true;

  function parseLocalDate(iso) {
    const parts = String(iso).split("-");
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    return new Date(y, m - 1, d);
  }

  function formatISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function isValidISO(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const dt = parseLocalDate(iso);
    return !isNaN(dt.getTime()) && formatISO(dt) === iso;
  }

  function addDays(iso, days) {
    const dt = parseLocalDate(iso);
    return formatISO(new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + days));
  }

  function refillDate(iso) {
    return addDays(iso, REFILL_DAYS);
  }

  function todayISO() {
    const n = new Date();
    return formatISO(new Date(n.getFullYear(), n.getMonth(), n.getDate()));
  }

  function daysUntil(iso) {
    const today = parseLocalDate(todayISO());
    const target = parseLocalDate(iso);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function formatLong(iso) {
    return parseLocalDate(iso).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function statusText(days) {
    if (days > 1) return "Refill in " + days + " days";
    if (days === 1) return "Refill in 1 day";
    if (days === 0) return "Refill today";
    const ago = Math.abs(days);
    if (ago === 1) return "Ready to refill — 1 day ago";
    return "Ready to refill — " + ago + " days ago";
  }

  function pillInfo(days) {
    if (days === 0) return { cls: "today", label: "Today" };
    if (days < 0) return { cls: "overdue", label: "Overdue" };
    return { cls: "upcoming", label: "Upcoming" };
  }

  function heroCount(days, todayLabel) {
    if (days === 0) return { number: "Today", label: todayLabel || "refill day" };
    if (days === 1) return { number: "1", label: "day left" };
    if (days > 1) return { number: String(days), label: "days left" };
    if (days === -1) return { number: "1", label: "day ago" };
    return { number: String(Math.abs(days)), label: "days ago" };
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function showStorageWarning(message) {
    storageBanner.textContent = message;
    storageBanner.classList.remove("hidden");
  }

  function probeStorage() {
    try {
      const t = "__refill_probe__";
      localStorage.setItem(t, "1");
      if (localStorage.getItem(t) !== "1") return false;
      localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  }

  function readKey(key) {
    try {
      const v = localStorage.getItem(key);
      if (v !== null) memory[key] = v;
      return v;
    } catch (e) {
      storageOK = false;
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
    }
  }

  function writeKey(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(key, value);
      if (localStorage.getItem(key) !== value) {
        storageOK = false;
        showStorageWarning("Your data couldn’t be saved in this browser. Use Backup so you don’t lose it.");
        return false;
      }
      return true;
    } catch (e) {
      storageOK = false;
      showStorageWarning("Saving isn’t available right now (this can happen in Private Browsing). Your data will disappear if you close the app — use Backup to copy it.");
      return false;
    }
  }

  function requestPersistentStorage() {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(function () {});
    }
  }

  function normalizeQty(raw) {
    const n = parseInt(raw, 10);
    if (!isFinite(n) || n < 1) return 1;
    // High enough for any realistic purchase; stops typo-sized numbers.
    if (n > 9999) return 9999;
    return n;
  }

  function entryHasQty(raw) {
    if (!raw || typeof raw !== "object") return false;
    const source = raw.qty != null ? raw.qty : raw.quantity;
    if (source == null || source === "") return false;
    const n = parseInt(source, 10);
    return isFinite(n) && n >= 1;
  }

  function normalizeEntry(raw) {
    if (typeof raw === "string" && isValidISO(raw)) {
      return { id: newId(), note: "", dispensed: raw, qty: 1 };
    }
    if (!raw || typeof raw !== "object") return null;
    const dispensed = String(raw.dispensed || raw.date || raw.dispense || "").slice(0, 10);
    if (!isValidISO(dispensed)) return null;
    const qtySource = raw.qty != null ? raw.qty : raw.quantity;
    return {
      id: raw.id || newId(),
      note: String(raw.note || raw.name || raw.product || "").trim(),
      dispensed: dispensed,
      qty: normalizeQty(qtySource),
    };
  }

  function migrateLegacyIfNeeded() {
    if (readKey(STORAGE_KEY) !== null) return;
    const legacy = readKey(LEGACY_KEY);
    if (!legacy) return;
    try {
      const parsed = JSON.parse(legacy);
      const entries = (Array.isArray(parsed) ? parsed : [])
        .map(normalizeEntry)
        .filter(Boolean);
      if (entries.length) writeKey(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      // ignore unreadable legacy data
    }
  }

  function load() {
    const raw = readKey(STORAGE_KEY);
    if (raw === null) {
      const seeded = SEED_DATES.map(function (dispensed) {
        return { id: newId(), note: "", dispensed: dispensed, qty: 1 };
      });
      save(seeded);
      return seeded;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const entries = parsed.map(normalizeEntry).filter(Boolean);
      const needsQty = parsed.some(function (item) { return !entryHasQty(item); });
      if (needsQty && entries.length) save(entries);
      return entries;
    } catch (e) {
      showStorageWarning("Saved dates look damaged. Use Backup if you have a copy, or add your dates again.");
      return [];
    }
  }

  function save(entries) {
    const ok = writeKey(STORAGE_KEY, JSON.stringify(entries));
    if (ok) requestPersistentStorage();
    return ok;
  }

  function parseMoney(raw) {
    const s = String(raw == null ? "" : raw).trim();
    if (!s) return 0;
    const cleaned = s.replace(/[^0-9.]/g, "");
    if (!cleaned) return 0;
    const n = parseFloat(cleaned);
    if (!isFinite(n) || n < 0) return 0;
    if (n > 9999999.99) return 9999999.99;
    return Math.round(n * 100) / 100;
  }

  function formatMoney(n) {
    const v = parseMoney(n);
    const cents = Math.round(v * 100) % 100;
    return "$" + v.toLocaleString("en-US", {
      minimumFractionDigits: cents === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }

  function formatMoneyInput(n) {
    const v = parseMoney(n);
    if (v === 0) return "";
    return Math.round(v * 100) % 100 === 0 ? String(Math.round(v)) : v.toFixed(2);
  }

  function normalizeTime(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (!m) return "";
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return "";
    return String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0");
  }

  function formatTime(raw) {
    const s = normalizeTime(raw);
    if (!s) return "";
    const h = Number(s.slice(0, 2));
    const min = s.slice(3);
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + min + " " + ampm;
  }

  function nowHHMM() {
    const n = new Date();
    return String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
  }

  function formatDateTime(iso, time) {
    const t = formatTime(time);
    return formatLong(iso) + (t ? " · " + t : "");
  }

  function isPastEntry(entry) {
    const today = todayISO();
    if (entry.date < today) return true;
    if (entry.date > today) return false;
    const t = normalizeTime(entry.time);
    if (!t) return false;
    return t < nowHHMM();
  }

  function compareEntries(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ta = normalizeTime(a.time) || "99:99";
    const tb = normalizeTime(b.time) || "99:99";
    if (ta !== tb) return ta < tb ? -1 : 1;
    return 0;
  }

  function splitVisits(entries, allowOverdueNext) {
    const upcoming = [];
    const past = [];
    entries.forEach(function (e) {
      if (isPastEntry(e)) past.push(e);
      else upcoming.push(e);
    });
    upcoming.sort(compareEntries);
    past.sort(function (a, b) { return compareEntries(b, a); });
    let next = upcoming[0] || null;
    let last = past[0] || null;
    if (!next && allowOverdueNext && last) {
      next = last;
      last = past[1] || null;
    }
    return { next: next, last: last, upcoming: upcoming, past: past };
  }

  function yearTotals(entries) {
    const year = String(new Date().getFullYear());
    let yearSum = 0;
    let all = 0;
    entries.forEach(function (e) {
      const p = parseMoney(e.price);
      all += p;
      if (String(e.date).slice(0, 4) === year) yearSum += p;
    });
    return { year: yearSum, all: all };
  }

  function totalsHtml(sums) {
    return "This year <strong>" + escapeHtml(formatMoney(sums.year)) +
      "</strong> · All time <strong>" + escapeHtml(formatMoney(sums.all)) + "</strong>";
  }

  function medStatusText(days) {
    if (days > 1) return "Renews in " + days + " days";
    if (days === 1) return "Renews in 1 day";
    if (days === 0) return "Renews today";
    const ago = Math.abs(days);
    if (ago === 1) return "Expired 1 day ago";
    return "Expired " + ago + " days ago";
  }

  function medPill(days) {
    if (days < 0) return { cls: "overdue", label: "Overdue" };
    if (days === 0) return { cls: "today", label: "Today" };
    if (days <= 30) return { cls: "soon", label: "Soon" };
    return { cls: "upcoming", label: "Upcoming" };
  }

  function medHeroTone(days) {
    if (days < 0) return "overdue";
    if (days <= 30) return "soon";
    return "";
  }

  function docStatusText(days, time) {
    if (days > 1) return "Visit in " + days + " days";
    if (days === 1) return "Visit tomorrow";
    if (days === 0) return formatTime(time) ? "Visit today at " + formatTime(time) : "Visit today";
    const ago = Math.abs(days);
    if (ago === 1) return "Visited yesterday";
    return "Visited " + ago + " days ago";
  }

  function docPill(days) {
    if (days < 0) return { cls: "overdue", label: "Past" };
    if (days === 0) return { cls: "today", label: "Today" };
    return { cls: "upcoming", label: "Upcoming" };
  }

  function normalizeMedEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const date = String(raw.date || raw.renewal || raw.renewalDate || raw.expiration || raw.expires || "").slice(0, 10);
    if (!isValidISO(date)) return null;
    return {
      id: raw.id || newId(),
      note: String(raw.note || raw.name || "").trim(),
      date: date,
      price: parseMoney(raw.price != null ? raw.price : (raw.cost != null ? raw.cost : raw.amount)),
    };
  }

  function normalizeDocEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const date = String(raw.date || raw.appointment || raw.appointmentDate || "").slice(0, 10);
    if (!isValidISO(date)) return null;
    return {
      id: raw.id || newId(),
      note: String(raw.note || raw.name || raw.doctor || raw.purpose || "").trim(),
      date: date,
      time: normalizeTime(raw.time),
      price: parseMoney(raw.price != null ? raw.price : (raw.cost != null ? raw.cost : raw.amount)),
    };
  }

  function loadList(key, normalize) {
    const raw = readKey(key);
    if (raw === null) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalize).filter(Boolean);
    } catch (e) {
      showStorageWarning("Some saved care records look damaged. Use Backup if you have a copy, or add them again.");
      return [];
    }
  }

  function loadMed() { return loadList(MED_KEY, normalizeMedEntry); }
  function loadDoc() { return loadList(DOC_KEY, normalizeDocEntry); }

  function saveMed(entries) {
    const ok = writeKey(MED_KEY, JSON.stringify(entries));
    if (ok) requestPersistentStorage();
    return ok;
  }

  function saveDoc(entries) {
    const ok = writeKey(DOC_KEY, JSON.stringify(entries));
    if (ok) requestPersistentStorage();
    return ok;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sortedEntries(entries) {
    return entries.slice().sort(function (a, b) {
      const ra = refillDate(a.dispensed);
      const rb = refillDate(b.dispensed);
      if (ra !== rb) return ra < rb ? -1 : 1;
      if (a.dispensed !== b.dispensed) return a.dispensed < b.dispensed ? -1 : 1;
      return 0;
    });
  }

  function findNext(entries) {
    const today = todayISO();
    let best = null;
    let bestRefill = null;
    entries.forEach(function (entry) {
      const r = refillDate(entry.dispensed);
      if (r >= today && (bestRefill === null || r < bestRefill)) {
        best = entry;
        bestRefill = r;
      }
    });
    return best;
  }

  function actionButtons(entry) {
    return (
      '<div class="entry-actions">' +
        '<button type="button" class="edit" data-edit="' + escapeHtml(entry.id) + '">Edit</button>' +
        '<button type="button" class="danger" data-delete="' + escapeHtml(entry.id) + '">Remove</button>' +
      "</div>"
    );
  }

  function render() {
    const entries = sortedEntries(load());
    const next = findNext(entries);

    if (next) {
      const refill = refillDate(next.dispensed);
      const days = daysUntil(refill);
      const count = heroCount(days);
      const name = (next.note || "").trim();
      nextWrap.innerHTML =
        '<section class="next-card">' +
          '<div class="hero-top">' +
            '<span class="next-badge">Next refill</span>' +
            '<div class="hero-count">' +
              '<div class="hero-number">' + escapeHtml(count.number) + "</div>" +
              '<div class="hero-count-label">' + escapeHtml(count.label) + "</div>" +
            "</div>" +
          "</div>" +
          (name ? '<div class="note-name">' + escapeHtml(name) + "</div>" : "") +
          '<div class="refill-date">' + escapeHtml(formatLong(refill)) + "</div>" +
          '<div class="hero-status">' + escapeHtml(statusText(days)) + "</div>" +
          '<div class="dispensed">Dispensed ' + escapeHtml(formatLong(next.dispensed)) + "</div>" +
          '<div class="qty-label">Qty ' + escapeHtml(String(normalizeQty(next.qty))) + "</div>" +
          actionButtons(next).replace("entry-actions", "next-actions") +
        "</section>";
    } else {
      nextWrap.innerHTML = "";
    }

    listCount.textContent = entries.length ? String(entries.length) : "";

    if (entries.length === 0) {
      listEl.innerHTML =
        '<div class="empty">' +
          '<div class="empty-icon" aria-hidden="true">35</div>' +
          "<h3>No dates yet</h3>" +
          "<p>Tap Add date and enter a date dispensed. We’ll show the refill day — exactly 35 days later.</p>" +
        "</div>";
      return;
    }

    listEl.innerHTML = entries
      .map(function (entry) {
        const refill = refillDate(entry.dispensed);
        const days = daysUntil(refill);
        const pill = pillInfo(days);
        const name = (entry.note || "").trim();
        const isNext = next && entry.id === next.id;
        return (
          '<article class="entry-card' + (isNext ? " is-next" : "") + '">' +
            '<div class="entry-head">' +
              (name ? '<div class="note-name">' + escapeHtml(name) + "</div>" : "<div></div>") +
              '<span class="pill ' + pill.cls + '">' + escapeHtml(pill.label) + "</span>" +
            "</div>" +
            '<div class="refill-date">' + escapeHtml(formatLong(refill)) + "</div>" +
            '<div class="dispensed">Dispensed ' + escapeHtml(formatLong(entry.dispensed)) + "</div>" +
            '<div class="qty-label">Qty ' + escapeHtml(String(normalizeQty(entry.qty))) + "</div>" +
            '<div class="status-line">' + escapeHtml(statusText(days)) + "</div>" +
            actionButtons(entry) +
          "</article>"
        );
      })
      .join("");
  }

  function anySheetOpen() {
    return (sheet && !sheet.hidden) || (medSheet && !medSheet.hidden) || (docSheet && !docSheet.hidden);
  }

  function anyOverlayOpen() {
    return anySheetOpen() || !confirmBackdrop.hidden || !backupBackdrop.hidden || !importBackdrop.hidden;
  }

  function syncSheetBackdrop() {
    sheetBackdrop.hidden = !anySheetOpen();
    setBodyLock(anyOverlayOpen());
  }

  function placeForm(form, dock, sheetEl, isEditing) {
    if (!form || !dock || !sheetEl) return;
    if (isWideLayout()) {
      dock.hidden = false;
      if (form.parentElement !== dock) dock.appendChild(form);
      sheetEl.hidden = true;
    } else {
      if (form.parentElement !== sheetEl) sheetEl.appendChild(form);
      dock.hidden = true;
      if (!isEditing) sheetEl.hidden = true;
    }
  }

  function setBodyLock(on) {
    document.body.classList.toggle("sheet-open", on || anyOverlayOpen());
  }

  function isWideLayout() {
    // Inline form only in the side-by-side (book / open-landscape) layout.
    // Portrait / laptop keeps the form in a sheet so it never sits on the crease.
    try {
      if (window.matchMedia("(horizontal-viewport-segments: 2)").matches) return true;
    } catch (e) {}
    return window.matchMedia("(min-width: 800px)").matches;
  }

  function duoLayoutName() {
    const w = window.innerWidth;
    if (w >= 800) return "open-landscape";
    if (w >= 600) return "open-portrait";
    return "cover";
  }

  function syncFormPlacement() {
    document.documentElement.setAttribute("data-duo-layout", duoLayoutName());
    placeForm(entryForm, formDock, sheet, !!editingId);
    placeForm(medForm, medFormDock, medSheet, !!editingMedId);
    placeForm(docForm, docFormDock, docSheet, !!editingDocId);
    if (isWideLayout()) {
      if (sheet) sheet.hidden = true;
      if (medSheet) medSheet.hidden = true;
      if (docSheet) docSheet.hidden = true;
    } else {
      if (editingId && sheet) sheet.hidden = false;
      if (editingMedId && medSheet) medSheet.hidden = false;
      if (editingDocId && docSheet) docSheet.hidden = false;
    }
    syncSheetBackdrop();
  }

  function setQtyInput(value) {
    const q = normalizeQty(value);
    qtyInput.value = String(q);
    qtyMinus.disabled = q <= 1;
  }

  function openSheet(entry) {
    editingId = entry ? entry.id : null;
    if (entry) {
      sheetTitle.textContent = "Edit date";
      addBtn.textContent = "Save changes";
      noteInput.value = entry.note || "";
      dateInput.value = entry.dispensed;
      setQtyInput(entry.qty);
    } else {
      sheetTitle.textContent = "Add a date";
      addBtn.textContent = "Add date";
      noteInput.value = "";
      dateInput.value = "";
      setQtyInput(1);
    }
    if (isWideLayout()) {
      formDock.hidden = false;
      if (entryForm.parentElement !== formDock) formDock.appendChild(entryForm);
      formDock.scrollIntoView({ block: "nearest" });
      return;
    }
    sheet.hidden = false;
    sheetBackdrop.hidden = false;
    setBodyLock(true);
  }

  function closeSheet() {
    editingId = null;
    noteInput.value = "";
    dateInput.value = "";
    setQtyInput(1);
    addBtn.textContent = "Add date";
    sheetTitle.textContent = "Add a date";
    sheet.hidden = true;
    sheetBackdrop.hidden = true;
    setBodyLock(anyOverlayOpen());
  }

  function askConfirm(title, message, okLabel) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmOk.textContent = okLabel || "OK";
    confirmBackdrop.hidden = false;
    setBodyLock(true);
    return new Promise(function (resolve) {
      confirmResolver = resolve;
    });
  }

  function closeConfirm(result) {
    confirmBackdrop.hidden = true;
    setBodyLock(anyOverlayOpen());
    if (confirmResolver) {
      const resolve = confirmResolver;
      confirmResolver = null;
      resolve(result);
    }
  }

  function addOrSave() {
    const dispensed = dateInput.value;
    if (!dispensed || !isValidISO(dispensed)) {
      // Prefer an in-page message over alert() in a standalone PWA.
      dateInput.focus();
      dateInput.reportValidity();
      return;
    }
    const note = noteInput.value.trim();
    const qty = normalizeQty(qtyInput.value);
    const entries = load();

    if (editingId) {
      let found = false;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].id === editingId) {
          entries[i].note = note;
          entries[i].dispensed = dispensed;
          entries[i].qty = qty;
          found = true;
          break;
        }
      }
      if (!found) entries.push({ id: newId(), note: note, dispensed: dispensed, qty: qty });
    } else {
      entries.push({ id: newId(), note: note, dispensed: dispensed, qty: qty });
    }

    save(entries);
    closeSheet();
    render();
  }

  function startEdit(id) {
    const entry = load().filter(function (e) { return e.id === id; })[0];
    if (entry) openSheet(entry);
  }

  async function removeEntry(id) {
    const ok = await askConfirm(
      "Remove this date?",
      "This date will be removed from this phone.",
      "Remove"
    );
    if (!ok) return;
    const entries = load().filter(function (e) { return e.id !== id; });
    save(entries);
    if (editingId === id) closeSheet();
    render();
  }

  async function clearAll() {
    const ok = await askConfirm(
      "Clear all dates?",
      "This removes every saved date from this phone. It won’t come back unless you have a backup.",
      "Clear all"
    );
    if (!ok) return;
    save([]);
    closeSheet();
    render();
  }

  function exportPayload() {
    const entries = sortedEntries(load()).map(function (e) {
      return { note: e.note || "", dispensed: e.dispensed, qty: normalizeQty(e.qty), refill: refillDate(e.dispensed) };
    });
    const medCards = loadMed().slice().sort(compareEntries).map(function (e) {
      return { note: e.note || "", date: e.date, price: e.price };
    });
    const doctorAppointments = loadDoc().slice().sort(compareEntries).map(function (e) {
      return { note: e.note || "", date: e.date, time: e.time || "", price: e.price };
    });
    return {
      app: "refill-calculator",
      version: 3,
      exportedAt: new Date().toISOString(),
      entries: entries,
      medCards: medCards,
      doctorAppointments: doctorAppointments,
    };
  }

  function exportText() {
    const data = exportPayload();
    const lines = [
      "35-Day Refill Calculator backup",
      "Keep this note. You can import it later.",
      "",
    ];
    lines.push("Refills");
    if (!data.entries.length) {
      lines.push("(none)");
    } else {
      data.entries.forEach(function (e, i) {
        const label = e.note ? e.note + " — " : "";
        lines.push(
          (i + 1) + ". " + label + "Refill " + formatLong(e.refill) +
          " (dispensed " + formatLong(e.dispensed) + ", Qty " + normalizeQty(e.qty) + ")"
        );
      });
    }
    lines.push("", "Med card renewals");
    if (!data.medCards.length) {
      lines.push("(none)");
    } else {
      data.medCards.forEach(function (e, i) {
        const label = e.note ? e.note + " — " : "";
        lines.push((i + 1) + ". " + label + formatLong(e.date) + " · " + formatMoney(e.price));
      });
    }
    lines.push("", "Doctor appointments");
    if (!data.doctorAppointments.length) {
      lines.push("(none)");
    } else {
      data.doctorAppointments.forEach(function (e, i) {
        const label = e.note ? e.note + " — " : "";
        const when = formatDateTime(e.date, e.time);
        lines.push((i + 1) + ". " + label + when + " · " + formatMoney(e.price));
      });
    }
    lines.push("", "--- JSON ---", JSON.stringify(data, null, 2));
    return lines.join("\n");
  }

  function parseImport(text) {
    const raw = String(text || "").trim();
    if (!raw) return { error: "Paste a backup first." };
    let parsed = null;
    const jsonStart = raw.indexOf("{") !== -1 ? raw.indexOf("{") : raw.indexOf("[");
    if (jsonStart !== -1) {
      try {
        parsed = JSON.parse(raw.slice(jsonStart));
      } catch (e) {
        parsed = null;
      }
    }
    let list = [];
    if (parsed && typeof parsed === "object") {
      if (Array.isArray(parsed)) list = parsed;
      else if (Array.isArray(parsed.entries)) list = parsed.entries;
    }
    if (!list.length) {
      const dates = raw.match(/\d{4}-\d{2}-\d{2}/g) || [];
      list = dates;
    }
    const hasEntries = list.length > 0 || (parsed && typeof parsed === "object" && !Array.isArray(parsed) && Array.isArray(parsed.entries));
    const entries = list.map(normalizeEntry).filter(Boolean);
    let medCards = null;
    let doctorAppointments = null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      if (Object.prototype.hasOwnProperty.call(parsed, "medCards") ||
          Object.prototype.hasOwnProperty.call(parsed, "med_cards") ||
          Object.prototype.hasOwnProperty.call(parsed, "medcard")) {
        const rawMed = parsed.medCards || parsed.med_cards || parsed.medcard;
        medCards = (Array.isArray(rawMed) ? rawMed : []).map(normalizeMedEntry).filter(Boolean);
      }
      if (Object.prototype.hasOwnProperty.call(parsed, "doctorAppointments") ||
          Object.prototype.hasOwnProperty.call(parsed, "doctors") ||
          Object.prototype.hasOwnProperty.call(parsed, "appointments")) {
        const rawDoc = parsed.doctorAppointments || parsed.doctors || parsed.appointments;
        doctorAppointments = (Array.isArray(rawDoc) ? rawDoc : []).map(normalizeDocEntry).filter(Boolean);
      }
    }
    if (!hasEntries && medCards === null && doctorAppointments === null) {
      return { error: "That backup didn’t contain any dates we could read." };
    }
    return {
      entries: entries,
      hasEntries: hasEntries,
      medCards: medCards,
      doctorAppointments: doctorAppointments,
    };
  }

  function openBackup() {
    backupArea.value = exportText();
    backupBackdrop.hidden = false;
    setBodyLock(true);
    backupArea.focus();
    backupArea.select();
  }

  function closeBackupModal() {
    backupBackdrop.hidden = true;
    setBodyLock(anyOverlayOpen());
  }

  function openImport() {
    importArea.value = "";
    importError.classList.add("hidden");
    importError.textContent = "";
    importBackdrop.hidden = false;
    setBodyLock(true);
    importArea.focus();
  }

  function closeImportModal() {
    importBackdrop.hidden = true;
    setBodyLock(anyOverlayOpen());
  }

  async function copyBackupText() {
    const text = backupArea.value;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        backupArea.select();
        document.execCommand("copy");
      }
      copyBackup.textContent = "Copied";
      setTimeout(function () { copyBackup.textContent = "Copy backup"; }, 1600);
    } catch (e) {
      backupArea.select();
    }
  }

  async function doImport() {
    const result = parseImport(importArea.value);
    if (result.error) {
      importError.textContent = result.error;
      importError.classList.remove("hidden");
      return;
    }
    const hasEntries = !!result.hasEntries;
    const hasMed = result.medCards !== null;
    const hasDoc = result.doctorAppointments !== null;
    const parts = [];
    if (hasEntries) {
      parts.push("replace the " + load().length + " refill date(s) with " + result.entries.length + " imported date(s)");
    }
    if (hasMed) parts.push("replace " + loadMed().length + " med card renewal(s) with " + result.medCards.length);
    if (hasDoc) parts.push("replace " + loadDoc().length + " appointment(s) with " + result.doctorAppointments.length);
    const extra = (hasEntries && !hasMed && !hasDoc) ? " Med card and doctor records will be left as they are." : "";
    const ok = await askConfirm(
      "Replace saved data?",
      "Importing this backup will " + parts.join(", and ") + "." + extra,
      "Replace"
    );
    if (!ok) return;
    if (hasEntries) {
      const entries = result.entries.map(function (e) {
        return { id: newId(), note: e.note, dispensed: e.dispensed, qty: normalizeQty(e.qty) };
      });
      save(entries);
    }
    if (hasMed) {
      saveMed(result.medCards.map(function (e) {
        return { id: newId(), note: e.note, date: e.date, price: e.price };
      }));
    }
    if (hasDoc) {
      saveDoc(result.doctorAppointments.map(function (e) {
        return { id: newId(), note: e.note, date: e.date, time: e.time || "", price: e.price };
      }));
    }
    closeImportModal();
    render();
    renderCare();
  }


  function careActionButtons(id, kind) {
    return (
      '<div class="entry-actions">' +
        '<button type="button" class="edit" data-' + kind + '-edit="' + escapeHtml(id) + '">Edit</button>' +
        '<button type="button" class="danger" data-' + kind + '-delete="' + escapeHtml(id) + '">Remove</button>' +
      "</div>"
    );
  }

  function renderLastCard(title, entry, emptyText) {
    if (!entry) {
      return '<section class="last-card"><span class="visit-kicker">' + escapeHtml(title) +
        '</span><p class="visit-empty">' + escapeHtml(emptyText) + "</p></section>";
    }
    return (
      '<section class="last-card">' +
        '<span class="visit-kicker">' + escapeHtml(title) + "</span>" +
        '<div class="visit-date">' + escapeHtml(formatDateTime(entry.date, entry.time)) + "</div>" +
        '<div class="visit-price">' + escapeHtml(formatMoney(entry.price)) + "</div>" +
        (entry.note ? '<div class="visit-note">' + escapeHtml(entry.note) + "</div>" : "") +
      "</section>"
    );
  }

  function renderNextCard(title, entry, emptyText, kind) {
    if (!entry) {
      return '<section class="last-card"><span class="visit-kicker">' + escapeHtml(title) +
        '</span><p class="visit-empty">' + escapeHtml(emptyText) + "</p></section>";
    }
    const days = daysUntil(entry.date);
    const todayLabel = kind === "med" ? "renewal day" : "visit day";
    const count = heroCount(days, todayLabel);
    const tone = kind === "med" ? medHeroTone(days) : (days === 0 ? "soon" : "");
    const status = kind === "med" ? medStatusText(days) : docStatusText(days, entry.time);
    return (
      '<section class="next-card visit-card' + (tone ? " " + tone : "") + '">' +
        '<div class="hero-top">' +
          '<span class="next-badge">' + escapeHtml(title) + "</span>" +
          '<div class="hero-count">' +
            '<div class="hero-number">' + escapeHtml(count.number) + "</div>" +
            '<div class="hero-count-label">' + escapeHtml(count.label) + "</div>" +
          "</div>" +
        "</div>" +
        (entry.note ? '<div class="visit-note">' + escapeHtml(entry.note) + "</div>" : "") +
        '<div class="visit-date refill-date">' + escapeHtml(formatDateTime(entry.date, entry.time)) + "</div>" +
        '<div class="hero-status">' + escapeHtml(status) + "</div>" +
        '<div class="visit-price">' + escapeHtml(formatMoney(entry.price)) + "</div>" +
      "</section>"
    );
  }

  function emptyBlock(title, copy) {
    return (
      '<div class="empty">' +
        "<h3>" + escapeHtml(title) + "</h3>" +
        "<p>" + escapeHtml(copy) + "</p>" +
      "</div>"
    );
  }

  function renderMedList(entries, next) {
    if (!entries.length) {
      medList.innerHTML = emptyBlock("No renewals yet", "Tap Add renewal, enter the date the card is due, and what you paid.");
      return;
    }
    const sorted = entries.slice().sort(function (a, b) { return compareEntries(b, a); });
    medList.innerHTML = sorted.map(function (entry) {
      const days = daysUntil(entry.date);
      const pill = medPill(days);
      const isNext = next && entry.id === next.id;
      return (
        '<article class="entry-card' + (isNext ? " is-next" : "") + '">' +
          '<div class="entry-head">' +
            (entry.note ? '<div class="note-name">' + escapeHtml(entry.note) + "</div>" : "<div></div>") +
            '<span class="pill ' + pill.cls + '">' + escapeHtml(pill.label) + "</span>" +
          "</div>" +
          '<div class="refill-date">' + escapeHtml(formatLong(entry.date)) + "</div>" +
          '<div class="visit-price">' + escapeHtml(formatMoney(entry.price)) + "</div>" +
          '<div class="status-line">' + escapeHtml(medStatusText(days)) + "</div>" +
          careActionButtons(entry.id, "med") +
        "</article>"
      );
    }).join("");
  }

  function renderDocGroup(listEl, entries, next, emptyTitle, emptyCopy) {
    if (!entries.length) {
      listEl.innerHTML = emptyBlock(emptyTitle, emptyCopy);
      return;
    }
    listEl.innerHTML = entries.map(function (entry) {
      const days = daysUntil(entry.date);
      const pill = docPill(days);
      const isNext = next && entry.id === next.id;
      return (
        '<article class="entry-card' + (isNext ? " is-next" : "") + '">' +
          '<div class="entry-head">' +
            (entry.note ? '<div class="note-name">' + escapeHtml(entry.note) + "</div>" : "<div></div>") +
            '<span class="pill ' + pill.cls + '">' + escapeHtml(pill.label) + "</span>" +
          "</div>" +
          '<div class="refill-date">' + escapeHtml(formatDateTime(entry.date, entry.time)) + "</div>" +
          '<div class="visit-price">' + escapeHtml(formatMoney(entry.price)) + "</div>" +
          '<div class="status-line">' + escapeHtml(docStatusText(days, entry.time)) + "</div>" +
          careActionButtons(entry.id, "doc") +
        "</article>"
      );
    }).join("");
  }

  function renderCare() {
    const meds = loadMed();
    const medSplit = splitVisits(meds, true);
    medVisitPair.innerHTML =
      renderLastCard("Last renewal", medSplit.last, "No previous renewal yet.") +
      renderNextCard("Next renewal", medSplit.next, "No upcoming renewal.", "med");
    medTotals.innerHTML = totalsHtml(yearTotals(meds));
    medCount.textContent = meds.length ? String(meds.length) : "";
    renderMedList(meds, medSplit.next);

    const docs = loadDoc();
    const docSplit = splitVisits(docs, false);
    docVisitPair.innerHTML =
      renderLastCard("Last visit", docSplit.last, "No previous visits yet.") +
      renderNextCard("Next visit", docSplit.next, "No upcoming appointments.", "doc");
    docTotals.innerHTML = totalsHtml(yearTotals(docs));
    docUpcomingCount.textContent = docSplit.upcoming.length ? String(docSplit.upcoming.length) : "";
    docHistoryCount.textContent = docSplit.past.length ? String(docSplit.past.length) : "";
    renderDocGroup(docUpcomingList, docSplit.upcoming, docSplit.next, "No upcoming appointments", "Tap Add appointment to track a visit and what it costs.");
    renderDocGroup(docHistoryList, docSplit.past, null, "No past visits", "Past appointments will show up here.");
  }

  function openMedSheet(entry) {
    editingMedId = entry ? entry.id : null;
    if (entry) {
      medSheetTitle.textContent = "Edit renewal";
      medAddBtn.textContent = "Save changes";
      medNote.value = entry.note || "";
      medDate.value = entry.date;
      medPrice.value = formatMoneyInput(entry.price);
    } else {
      medSheetTitle.textContent = "Add renewal";
      medAddBtn.textContent = "Add renewal";
      medNote.value = "";
      medDate.value = "";
      medPrice.value = "";
    }
    if (isWideLayout()) {
      medFormDock.hidden = false;
      if (medForm.parentElement !== medFormDock) medFormDock.appendChild(medForm);
      medFormDock.scrollIntoView({ block: "nearest" });
      return;
    }
    if (docSheet) docSheet.hidden = true;
    if (sheet) sheet.hidden = true;
    medSheet.hidden = false;
    syncSheetBackdrop();
  }

  function closeMedSheet() {
    editingMedId = null;
    medNote.value = "";
    medDate.value = "";
    medPrice.value = "";
    medAddBtn.textContent = "Add renewal";
    medSheetTitle.textContent = "Add renewal";
    medSheet.hidden = true;
    syncSheetBackdrop();
  }

  function openDocSheet(entry) {
    editingDocId = entry ? entry.id : null;
    if (entry) {
      docSheetTitle.textContent = "Edit appointment";
      docAddBtn.textContent = "Save changes";
      docNote.value = entry.note || "";
      docDate.value = entry.date;
      docTime.value = entry.time || "";
      docPrice.value = formatMoneyInput(entry.price);
    } else {
      docSheetTitle.textContent = "Add appointment";
      docAddBtn.textContent = "Add appointment";
      docNote.value = "";
      docDate.value = "";
      docTime.value = "";
      docPrice.value = "";
    }
    if (isWideLayout()) {
      docFormDock.hidden = false;
      if (docForm.parentElement !== docFormDock) docFormDock.appendChild(docForm);
      docFormDock.scrollIntoView({ block: "nearest" });
      return;
    }
    if (medSheet) medSheet.hidden = true;
    if (sheet) sheet.hidden = true;
    docSheet.hidden = true;
    docSheet.hidden = false;
    syncSheetBackdrop();
  }

  function closeDocSheet() {
    editingDocId = null;
    docNote.value = "";
    docDate.value = "";
    docTime.value = "";
    docPrice.value = "";
    docAddBtn.textContent = "Add appointment";
    docSheetTitle.textContent = "Add appointment";
    docSheet.hidden = true;
    syncSheetBackdrop();
  }

  function closeAllSheets() {
    if (editingId) closeSheet();
    else {
      if (sheet) sheet.hidden = true;
    }
    closeMedSheet();
    closeDocSheet();
  }

  function addOrSaveMed() {
    const date = medDate.value;
    if (!date || !isValidISO(date)) {
      medDate.focus();
      medDate.reportValidity();
      return;
    }
    const note = medNote.value.trim();
    const price = parseMoney(medPrice.value);
    const entries = loadMed();
    if (editingMedId) {
      let found = false;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].id === editingMedId) {
          entries[i].note = note;
          entries[i].date = date;
          entries[i].price = price;
          found = true;
          break;
        }
      }
      if (!found) entries.push({ id: newId(), note: note, date: date, price: price });
    } else {
      entries.push({ id: newId(), note: note, date: date, price: price });
    }
    saveMed(entries);
    closeMedSheet();
    renderCare();
  }

  function addOrSaveDoc() {
    const date = docDate.value;
    if (!date || !isValidISO(date)) {
      docDate.focus();
      docDate.reportValidity();
      return;
    }
    const note = docNote.value.trim();
    const time = normalizeTime(docTime.value);
    const price = parseMoney(docPrice.value);
    const entries = loadDoc();
    if (editingDocId) {
      let found = false;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].id === editingDocId) {
          entries[i].note = note;
          entries[i].date = date;
          entries[i].time = time;
          entries[i].price = price;
          found = true;
          break;
        }
      }
      if (!found) entries.push({ id: newId(), note: note, date: date, time: time, price: price });
    } else {
      entries.push({ id: newId(), note: note, date: date, time: time, price: price });
    }
    saveDoc(entries);
    closeDocSheet();
    renderCare();
  }

  function startEditMed(id) {
    const entry = loadMed().filter(function (e) { return e.id === id; })[0];
    if (entry) openMedSheet(entry);
  }

  function startEditDoc(id) {
    const entry = loadDoc().filter(function (e) { return e.id === id; })[0];
    if (entry) openDocSheet(entry);
  }

  async function removeMed(id) {
    const ok = await askConfirm(
      "Remove this renewal?",
      "This med card renewal will be removed from this phone.",
      "Remove"
    );
    if (!ok) return;
    saveMed(loadMed().filter(function (e) { return e.id !== id; }));
    if (editingMedId === id) closeMedSheet();
    renderCare();
  }

  async function removeDoc(id) {
    const ok = await askConfirm(
      "Remove this appointment?",
      "This doctor appointment will be removed from this phone.",
      "Remove"
    );
    if (!ok) return;
    saveDoc(loadDoc().filter(function (e) { return e.id !== id; }));
    if (editingDocId === id) closeDocSheet();
    renderCare();
  }

  async function clearMedAll() {
    const ok = await askConfirm(
      "Clear all renewals?",
      "This removes every saved med card renewal from this phone. Refill dates and doctor appointments are left alone.",
      "Clear renewals"
    );
    if (!ok) return;
    saveMed([]);
    closeMedSheet();
    renderCare();
  }

  async function clearDocAll() {
    const ok = await askConfirm(
      "Clear all appointments?",
      "This removes every saved doctor appointment from this phone. Refill dates and med card renewals are left alone.",
      "Clear appointments"
    );
    if (!ok) return;
    saveDoc([]);
    closeDocSheet();
    renderCare();
  }

  function setTab(name) {
    currentTab = name === "care" ? "care" : "refills";
    document.body.setAttribute("data-tab", currentTab);
    viewRefills.hidden = currentTab !== "refills";
    viewCare.hidden = currentTab !== "care";
    tabRefills.setAttribute("aria-selected", currentTab === "refills" ? "true" : "false");
    tabCare.setAttribute("aria-selected", currentTab === "care" ? "true" : "false");
    writeKey(TAB_KEY, currentTab);
    closeAllSheets();
    syncFormPlacement();
    if (currentTab === "care") renderCare();
    else render();
  }

  openAddBtn.addEventListener("click", function () { openSheet(null); });
  const openAddPane = document.getElementById("openAddPane");
  if (openAddPane) openAddPane.addEventListener("click", function () { openSheet(null); });
  cancelBtn.addEventListener("click", closeSheet);
  sheetBackdrop.addEventListener("click", function () {
    if (!sheet.hidden) closeSheet();
    if (medSheet && !medSheet.hidden) closeMedSheet();
    if (docSheet && !docSheet.hidden) closeDocSheet();
  });
  entryForm.addEventListener("submit", function (e) {
    e.preventDefault();
    addOrSave();
  });
  noteInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      dateInput.focus();
    }
  });
  qtyMinus.addEventListener("click", function () {
    setQtyInput(normalizeQty(qtyInput.value) - 1);
  });
  qtyPlus.addEventListener("click", function () {
    setQtyInput(normalizeQty(qtyInput.value) + 1);
  });
  qtyInput.addEventListener("change", function () {
    setQtyInput(qtyInput.value);
  });
  qtyInput.addEventListener("blur", function () {
    setQtyInput(qtyInput.value);
  });
  qtyInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      addOrSave();
    }
  });

  clearBtn.addEventListener("click", function () { clearAll(); });
  backupBtn.addEventListener("click", openBackup);
  importBtn.addEventListener("click", openImport);
  const backupBtnCare = document.getElementById("backupBtnCare");
  const importBtnCare = document.getElementById("importBtnCare");
  if (backupBtnCare) backupBtnCare.addEventListener("click", openBackup);
  if (importBtnCare) importBtnCare.addEventListener("click", openImport);
  document.getElementById("clearMed").addEventListener("click", function () { clearMedAll(); });
  document.getElementById("clearDoc").addEventListener("click", function () { clearDocAll(); });
  tabRefills.addEventListener("click", function () { setTab("refills"); });
  tabCare.addEventListener("click", function () { setTab("care"); });

  document.getElementById("openAddMed").addEventListener("click", function () { openMedSheet(null); });
  document.getElementById("openAddMedPane").addEventListener("click", function () { openMedSheet(null); });
  document.getElementById("openAddDoc").addEventListener("click", function () { openDocSheet(null); });
  document.getElementById("openAddDocPane").addEventListener("click", function () { openDocSheet(null); });
  document.getElementById("medCancelBtn").addEventListener("click", closeMedSheet);
  document.getElementById("docCancelBtn").addEventListener("click", closeDocSheet);
  medForm.addEventListener("submit", function (e) {
    e.preventDefault();
    addOrSaveMed();
  });
  docForm.addEventListener("submit", function (e) {
    e.preventDefault();
    addOrSaveDoc();
  });
  medPrice.addEventListener("blur", function () {
    if (medPrice.value.trim()) medPrice.value = formatMoneyInput(medPrice.value);
  });
  docPrice.addEventListener("blur", function () {
    if (docPrice.value.trim()) docPrice.value = formatMoneyInput(docPrice.value);
  });
  copyBackup.addEventListener("click", function () { copyBackupText(); });
  closeBackup.addEventListener("click", closeBackupModal);
  importGo.addEventListener("click", function () { doImport(); });
  closeImport.addEventListener("click", closeImportModal);
  backupBackdrop.addEventListener("click", function (e) {
    if (e.target === backupBackdrop) closeBackupModal();
  });
  importBackdrop.addEventListener("click", function (e) {
    if (e.target === importBackdrop) closeImportModal();
  });

  confirmOk.addEventListener("click", function () { closeConfirm(true); });
  confirmCancel.addEventListener("click", function () { closeConfirm(false); });
  confirmBackdrop.addEventListener("click", function (e) {
    if (e.target === confirmBackdrop) closeConfirm(false);
  });

  document.addEventListener("click", function (e) {
    const editBtn = e.target.closest("[data-edit]");
    const delBtn = e.target.closest("[data-delete]");
    const medEdit = e.target.closest("[data-med-edit]");
    const medDel = e.target.closest("[data-med-delete]");
    const docEdit = e.target.closest("[data-doc-edit]");
    const docDel = e.target.closest("[data-doc-delete]");
    if (editBtn) startEdit(editBtn.getAttribute("data-edit"));
    if (delBtn) removeEntry(delBtn.getAttribute("data-delete"));
    if (medEdit) startEditMed(medEdit.getAttribute("data-med-edit"));
    if (medDel) removeMed(medDel.getAttribute("data-med-delete"));
    if (docEdit) startEditDoc(docEdit.getAttribute("data-doc-edit"));
    if (docDel) removeDoc(docDel.getAttribute("data-doc-delete"));
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!confirmBackdrop.hidden) return closeConfirm(false);
    if (!backupBackdrop.hidden) return closeBackupModal();
    if (!importBackdrop.hidden) return closeImportModal();
    if (medSheet && !medSheet.hidden) return closeMedSheet();
    if (docSheet && !docSheet.hidden) return closeDocSheet();
    if (!sheet.hidden) return closeSheet();
  });

  storageOK = probeStorage();
  if (!storageOK) {
    showStorageWarning("Saving isn’t available right now (this can happen in Private Browsing). Your data will disappear if you close the app — use Backup to copy it.");
  }
  migrateLegacyIfNeeded();
  const savedTab = readKey(TAB_KEY);
  currentTab = savedTab === "care" ? "care" : "refills";
  document.body.setAttribute("data-tab", currentTab);
  viewRefills.hidden = currentTab !== "refills";
  viewCare.hidden = currentTab !== "care";
  tabRefills.setAttribute("aria-selected", currentTab === "refills" ? "true" : "false");
  tabCare.setAttribute("aria-selected", currentTab === "care" ? "true" : "false");
  syncFormPlacement();
  render();
  renderCare();

  window.addEventListener("resize", syncFormPlacement);
  window.addEventListener("orientationchange", syncFormPlacement);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncFormPlacement);
  }
  if (navigator.devicePosture && navigator.devicePosture.addEventListener) {
    navigator.devicePosture.addEventListener("change", syncFormPlacement);
  }
  if (window.matchMedia) {
    const mqWide = window.matchMedia("(min-width: 600px)");
    const mqBook = window.matchMedia("(min-width: 800px)");
    const onMq = function () { syncFormPlacement(); };
    if (mqWide.addEventListener) {
      mqWide.addEventListener("change", onMq);
      mqBook.addEventListener("change", onMq);
    } else if (mqWide.addListener) {
      mqWide.addListener(onMq);
      mqBook.addListener(onMq);
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
    if (navigator.serviceWorker.controller) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    }
  }

  setQtyInput(1);

  window.RefillMath = {
    parseLocalDate: parseLocalDate,
    addDays: addDays,
    refillDate: refillDate,
    formatLong: formatLong,
    daysUntil: daysUntil,
    statusText: statusText,
    parseImport: parseImport,
    normalizeQty: normalizeQty,
    normalizeEntry: normalizeEntry,
    parseMoney: parseMoney,
    formatMoney: formatMoney,
    normalizeTime: normalizeTime,
    formatTime: formatTime,
    normalizeMedEntry: normalizeMedEntry,
    normalizeDocEntry: normalizeDocEntry,
    splitVisits: splitVisits,
    isPastEntry: isPastEntry,
    medStatusText: medStatusText,
    medPill: medPill,
  };
})();
