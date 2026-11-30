(function () {
  "use strict";

  const STORAGE_KEY = "refill_entries_v1";
  const REFILL_DAYS = 35;

  // Seeded only when localStorage has never been set for this key.
  // After "Clear all", an empty array is stored so this does not run again.
  const SEED_DATES = [
    "2026-10-27",
    "2026-10-30",
    "2026-11-02",
    "2026-11-05",
    "2026-11-09",
  ];

  const listEl = document.getElementById("list");
  const nextWrap = document.getElementById("nextWrap");
  const noteInput = document.getElementById("note");
  const dateInput = document.getElementById("dispenseDate");
  const addBtn = document.getElementById("addBtn");
  const cancelBtn = document.getElementById("cancelBtn");
  const clearBtn = document.getElementById("clearAll");

  let editingId = null;

  // Parse yyyy-mm-dd in local time. Never use new Date("yyyy-mm-dd")
  // (that is treated as UTC and can shift the calendar day).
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

  function addDays(iso, days) {
    const dt = parseLocalDate(iso);
    const result = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + days);
    return formatISO(result);
  }

  function refillDate(iso) {
    return addDays(iso, REFILL_DAYS);
  }

  function todayISO() {
    const n = new Date();
    return formatISO(new Date(n.getFullYear(), n.getMonth(), n.getDate()));
  }

  // Calendar-day difference in local time (DST-safe).
  function daysUntil(iso) {
    const today = parseLocalDate(todayISO());
    const target = parseLocalDate(iso);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function formatLong(iso) {
    const dt = parseLocalDate(iso);
    return dt.toLocaleDateString("en-US", {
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

  function statusClass(days) {
    if (days === 0) return "status today";
    if (days < 0) return "status overdue";
    return "status";
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seeded = SEED_DATES.map(function (dispensed) {
        return { id: newId(), note: "", dispensed: dispensed };
      });
      save(seeded);
      return seeded;
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function save(entries) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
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
      if (ra < rb) return -1;
      if (ra > rb) return 1;
      if (a.dispensed < b.dispensed) return -1;
      if (a.dispensed > b.dispensed) return 1;
      return 0;
    });
  }

  // Soonest refill that is today or still upcoming (not already past).
  function findNext(entries) {
    const today = todayISO();
    var best = null;
    var bestRefill = null;
    entries.forEach(function (entry) {
      const r = refillDate(entry.dispensed);
      if (r >= today && (bestRefill === null || r < bestRefill)) {
        best = entry;
        bestRefill = r;
      }
    });
    return best;
  }

  function entryBodyHtml(entry, refill, days, featured) {
    const name = (entry.note || "").trim();
    const nameHtml = name
      ? '<div class="note-name">' + escapeHtml(name) + "</div>"
      : "";
    return (
      nameHtml +
      '<div class="dispensed">Dispensed: ' + escapeHtml(formatLong(entry.dispensed)) + "</div>" +
      '<div class="refill-date">' + escapeHtml(formatLong(refill)) + "</div>" +
      '<div class="' + statusClass(days) + '">' + escapeHtml(statusText(days)) + "</div>" +
      '<div class="' + (featured ? "next-actions" : "entry-actions") + '">' +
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
      nextWrap.className = "";
      nextWrap.innerHTML =
        '<section class="card next-card">' +
          '<div class="next-badge">Next refill</div>' +
          entryBodyHtml(next, refill, days, true) +
        "</section>";
    } else {
      nextWrap.className = "hidden";
      nextWrap.innerHTML = "";
    }

    if (entries.length === 0) {
      listEl.innerHTML = '<div class="empty">No dates added yet</div>';
      return;
    }

    listEl.innerHTML = entries
      .map(function (entry) {
        const refill = refillDate(entry.dispensed);
        const days = daysUntil(refill);
        const isNext = next && entry.id === next.id;
        return (
          '<div class="entry' + (isNext ? " is-next" : "") + '">' +
            entryBodyHtml(entry, refill, days, false) +
          "</div>"
        );
      })
      .join("");
  }

  function setEditing(entry) {
    editingId = entry ? entry.id : null;
    if (entry) {
      noteInput.value = entry.note || "";
      dateInput.value = entry.dispensed;
      addBtn.textContent = "Save changes";
      cancelBtn.classList.remove("hidden");
      dateInput.focus();
    } else {
      noteInput.value = "";
      dateInput.value = "";
      addBtn.textContent = "Add Date";
      cancelBtn.classList.add("hidden");
    }
  }

  function addOrSave() {
    const dispensed = dateInput.value;
    if (!dispensed) {
      alert("Please pick a date dispensed.");
      dateInput.focus();
      return;
    }
    const note = noteInput.value.trim();
    const entries = load();

    if (editingId) {
      var found = false;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].id === editingId) {
          entries[i].note = note;
          entries[i].dispensed = dispensed;
          found = true;
          break;
        }
      }
      if (!found) {
        entries.push({ id: newId(), note: note, dispensed: dispensed });
      }
    } else {
      entries.push({ id: newId(), note: note, dispensed: dispensed });
    }

    save(entries);
    setEditing(null);
    render();
  }

  function startEdit(id) {
    const entries = load();
    const entry = entries.filter(function (e) { return e.id === id; })[0];
    if (entry) setEditing(entry);
  }

  function removeEntry(id) {
    if (!confirm("Remove this entry?")) return;
    const entries = load().filter(function (e) { return e.id !== id; });
    save(entries);
    if (editingId === id) setEditing(null);
    render();
  }

  function clearAll() {
    if (!confirm("Clear all saved dates?")) return;
    save([]); // keep the key set so the first-launch seed is not re-applied
    setEditing(null);
    render();
  }

  addBtn.addEventListener("click", addOrSave);
  cancelBtn.addEventListener("click", function () { setEditing(null); });
  clearBtn.addEventListener("click", clearAll);

  document.addEventListener("click", function (e) {
    const editBtn = e.target.closest("[data-edit]");
    const delBtn = e.target.closest("[data-delete]");
    if (editBtn) startEdit(editBtn.getAttribute("data-edit"));
    if (delBtn) removeEntry(delBtn.getAttribute("data-delete"));
  });

  noteInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      dateInput.focus();
    }
  });

  dateInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      addOrSave();
    }
  });

  render();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }

  // Exported for node-style tests when this file is evaluated in a test harness.
  window.RefillMath = {
    parseLocalDate: parseLocalDate,
    addDays: addDays,
    refillDate: refillDate,
    formatLong: formatLong,
    daysUntil: daysUntil,
    statusText: statusText,
  };
})();
