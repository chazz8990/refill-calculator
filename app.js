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

  function heroCount(days) {
    if (days === 0) return { number: "Today", label: "refill day" };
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
        showStorageWarning("Your dates couldn’t be saved in this browser. Use Backup so you don’t lose them.");
        return false;
      }
      return true;
    } catch (e) {
      storageOK = false;
      showStorageWarning("Saving isn’t available right now (this can happen in Private Browsing). Your dates will disappear if you close the app — use Backup to copy them.");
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

  function anyOverlayOpen() {
    return !sheet.hidden || !confirmBackdrop.hidden || !backupBackdrop.hidden || !importBackdrop.hidden;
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
    if (!formDock || !entryForm || !sheet) return;
    if (isWideLayout()) {
      formDock.hidden = false;
      if (entryForm.parentElement !== formDock) formDock.appendChild(entryForm);
      sheet.hidden = true;
      sheetBackdrop.hidden = true;
      setBodyLock(anyOverlayOpen());
    } else {
      if (entryForm.parentElement !== sheet) sheet.appendChild(entryForm);
      formDock.hidden = true;
      if (editingId) {
        sheet.hidden = false;
        sheetBackdrop.hidden = false;
        setBodyLock(true);
      }
    }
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
    return {
      app: "refill-calculator",
      version: 2,
      exportedAt: new Date().toISOString(),
      entries: entries,
    };
  }

  function exportText() {
    const data = exportPayload();
    const lines = [
      "35-Day Refill Calculator backup",
      "Keep this note. You can import it later.",
      "",
    ];
    if (!data.entries.length) {
      lines.push("(no dates)");
    } else {
      data.entries.forEach(function (e, i) {
        const label = e.note ? e.note + " — " : "";
        lines.push(
          (i + 1) + ". " + label + "Refill " + formatLong(e.refill) +
          " (dispensed " + formatLong(e.dispensed) + ", Qty " + normalizeQty(e.qty) + ")"
        );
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
    const entries = list.map(normalizeEntry).filter(Boolean);
    if (!entries.length) return { error: "That backup didn’t contain any dates we could read." };
    return { entries: entries };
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
    const ok = await askConfirm(
      "Replace your dates?",
      "Importing this backup will replace the " + load().length + " date(s) currently saved on this phone with " + result.entries.length + " imported date(s).",
      "Replace"
    );
    if (!ok) return;
    const entries = result.entries.map(function (e) {
      return { id: newId(), note: e.note, dispensed: e.dispensed, qty: normalizeQty(e.qty) };
    });
    save(entries);
    closeImportModal();
    render();
  }

  openAddBtn.addEventListener("click", function () { openSheet(null); });
  const openAddPane = document.getElementById("openAddPane");
  if (openAddPane) openAddPane.addEventListener("click", function () { openSheet(null); });
  cancelBtn.addEventListener("click", closeSheet);
  sheetBackdrop.addEventListener("click", closeSheet);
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
    if (editBtn) startEdit(editBtn.getAttribute("data-edit"));
    if (delBtn) removeEntry(delBtn.getAttribute("data-delete"));
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!confirmBackdrop.hidden) return closeConfirm(false);
    if (!backupBackdrop.hidden) return closeBackupModal();
    if (!importBackdrop.hidden) return closeImportModal();
    if (!sheet.hidden) return closeSheet();
  });

  storageOK = probeStorage();
  if (!storageOK) {
    showStorageWarning("Saving isn’t available right now (this can happen in Private Browsing). Your dates will disappear if you close the app — use Backup to copy them.");
  }
  migrateLegacyIfNeeded();
  syncFormPlacement();
  render();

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
  };
})();
