/* Counting notes and coins — press a preset, type how many of each note you
   have, read the total. The notes in a preset are remembered; the counts are
   never saved, so every visit starts at zero. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  if (!el("countGrid")) return;

  var DEFAULT_NOTES = [10, 50, 100, 500, 200, 20];
  var MAX_ROWS = 14;
  var HISTORY_LIMIT = ST.LIMITS.history;

  var currency = ST.currency();
  var presets = loadPresets();
  var currentId = ST.store.get("notePreset", "default");
  var rows = []; // { value, count } — count lives only in memory
  var memory = {}; // preset id -> counts, so switching presets keeps what you typed

  /* ---------------- presets ---------------- */

  function cleanNotes(list) {
    if (!Array.isArray(list)) return [];
    return list
      .map(function (value) {
        var number = typeof value === "number" ? value : parseFloat(value);
        return isFinite(number) && number > 0 ? Math.round(number * 100) / 100 : null;
      })
      .filter(function (value) {
        return value !== null;
      })
      .slice(0, MAX_ROWS);
  }

  function loadPresets() {
    var saved = ST.store.get("notePresets", null);
    var list = [];

    if (Array.isArray(saved)) {
      saved.forEach(function (preset, index) {
        if (!preset || typeof preset !== "object") return;
        var notes = cleanNotes(preset.notes);
        if (!notes.length) return;
        list.push({
          id: String(preset.id || "preset-" + index),
          name: preset.id === "default" ? "Default" : String(preset.name || "Preset " + (index + 1)).slice(0, 22),
          notes: notes,
          fixed: preset.id === "default"
        });
      });
    }

    if (!list.some(function (p) { return p.id === "default"; })) {
      list.unshift({ id: "default", name: "Default", notes: DEFAULT_NOTES.slice(), fixed: true });
    }
    return list;
  }

  function savePresets() {
    ST.store.set("notePresets", presets.map(function (preset) {
      return { id: preset.id, name: preset.name, notes: preset.notes };
    }));
    ST.store.set("notePreset", currentId);
  }

  function current() {
    for (var i = 0; i < presets.length; i++) {
      if (presets[i].id === currentId) return presets[i];
    }
    currentId = presets[0].id;
    return presets[0];
  }

  function renderPresets() {
    var bar = el("presetBar");
    bar.innerHTML = presets
      .map(function (preset) {
        var selected = preset.id === current().id;
        return (
          '<span class="preset-wrap">' +
          '<button class="preset" type="button" data-preset="' + preset.id +
          '" aria-pressed="' + selected + '">' + escapeHtml(preset.name) + "</button>" +
          (preset.fixed ? "" :
            '<button class="preset-del" type="button" data-del-preset="' + preset.id +
            '" aria-label="Delete ' + escapeHtml(preset.name) + '">×</button>') +
          "</span>"
        );
      })
      .join("") +
      '<button class="preset new" type="button" id="newPreset">+ New preset</button>';

    el("presetHint").textContent =
      current().name + " · " + current().notes.length + " different notes. Counts start at zero; the notes are saved.";
  }

  function remember() {
    memory[currentId] = rows.map(function (row) {
      return row.count || 0;
    });
  }

  function selectPreset(id, message) {
    remember();
    currentId = id;
    var kept = memory[currentId] || [];
    rows = current().notes.map(function (value, index) {
      return { value: value, count: kept[index] || 0 };
    });
    savePresets();
    renderPresets();
    renderRows();
    renderTotal();
    if (message) ST.toast(message);
  }

  /* ---------------- the rows ---------------- */

  function symbol() {
    return ST.currencyInfo(currency).symbol;
  }

  function rowMoney(value) {
    return ST.money(value, { code: currency, decimals: 2 });
  }

  function lineTotal(row) {
    var count = row.count || 0;
    return rowMoney((row.value || 0) * count);
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderRows() {
    el("countGrid").innerHTML = rows
      .map(function (row, index) {
        return (
          '<div class="count-row" data-row="' + index + '">' +
          '<span class="count-sym" aria-hidden="true">' + escapeHtml(symbol()) + "</span>" +
          '<input class="denom" type="number" min="0" step="any" inputmode="decimal" value="' +
          (row.value || "") + '" aria-label="Value of note ' + (index + 1) + '">' +
          '<span class="count-times" aria-hidden="true">×</span>' +
          '<input class="count-qty" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="' +
          (row.count ? row.count : "") + '" aria-label="How many ' + (row.value || "") + ' notes">' +
          '<span class="count-line">' + lineTotal(row) + "</span>" +
          '<button class="icon-btn tiny" type="button" data-del-row="' + index +
          '" aria-label="Remove this note">×</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function totals() {
    var total = 0;
    var pieces = 0;
    var kinds = 0;
    var parts = [];

    rows.forEach(function (row) {
      var count = row.count || 0;
      if (!count) return;
      kinds += 1;
      pieces += count;
      total += count * (row.value || 0);
      parts.push(symbol() + row.value + " × " + count);
    });

    return {
      total: total,
      pieces: pieces,
      kinds: kinds,
      breakdown: parts.length ? parts.slice(0, 4).join(" · ") + (parts.length > 4 ? " …" : "") : "—"
    };
  }

  function renderTotal() {
    var t = totals();

    el("countTotal").textContent = rowMoney(t.total);
    el("countPieces").textContent = t.pieces
      ? t.pieces + (t.pieces === 1 ? " note or coin" : " notes and coins")
      : "nothing counted yet";
    el("countKinds").textContent = t.kinds ? String(t.kinds) : "0";
    el("countBreakdown").textContent = t.kinds ? t.breakdown : "—";
    el("countWords").textContent = ST.wordsLine(t.total, { code: currency });
  }

  el("countGrid").addEventListener("input", function (event) {
    var wrapper = event.target.closest("[data-row]");
    if (!wrapper) return;
    var index = parseInt(wrapper.getAttribute("data-row"), 10);
    var row = rows[index];
    if (!row) return;

    if (event.target.classList.contains("denom")) {
      var value = parseFloat(event.target.value);
      row.value = isFinite(value) && value > 0 ? value : 0;
      row.count = row.count || 0;
      current().notes = rows.map(function (item) {
        return item.value || 0;
      });
      savePresets();
    } else if (event.target.classList.contains("count-qty")) {
      var count = parseInt(event.target.value, 10);
      row.count = isFinite(count) && count > 0 ? count : 0;
    }

    remember();
    wrapper.querySelector(".count-line").textContent = lineTotal(row);
    renderTotal();
  });

  el("countGrid").addEventListener("click", function (event) {
    var button = event.target.closest("[data-del-row]");
    if (!button) return;
    var index = parseInt(button.getAttribute("data-del-row"), 10);
    if (rows.length <= 1) {
      ST.toast("Keep at least one note in a preset");
      return;
    }
    rows.splice(index, 1);
    current().notes = rows.map(function (item) {
      return item.value || 0;
    });
    remember();
    savePresets();
    renderPresets();
    renderRows();
    renderTotal();
  });

  el("addNoteBtn").addEventListener("click", function () {
    if (rows.length >= MAX_ROWS) {
      ST.toast("A preset holds up to " + MAX_ROWS + " notes");
      return;
    }
    rows.push({ value: 0, count: 0 });
    remember();
    renderRows();
    renderTotal();
    var inputs = el("countGrid").querySelectorAll(".denom");
    var last = inputs[inputs.length - 1];
    if (last) {
      last.focus();
      last.select();
    }
  });

  /* ---------------- presets bar ---------------- */

  el("presetBar").addEventListener("click", function (event) {
    var del = event.target.closest("[data-del-preset]");
    if (del) {
      var id = del.getAttribute("data-del-preset");
      var gone = presets.filter(function (preset) {
        return preset.id === id;
      })[0];
      presets = presets.filter(function (preset) {
        return preset.id !== id;
      });
      if (currentId === id) currentId = presets[0].id;
      savePresets();
      selectPreset(currentId, gone ? gone.name + " removed" : "Preset removed");
      return;
    }

    if (event.target.closest("#newPreset")) {
      var number = presets.length + 1;
      var name = "Preset " + number;
      while (presets.some(function (preset) { return preset.name === name; })) {
        number += 1;
        name = "Preset " + number;
      }
      presets.push({
        id: "preset-" + Date.now(),
        name: name,
        notes: current().notes.slice()
      });
      currentId = presets[presets.length - 1].id;
      selectPreset(currentId, name + " added — change its notes below");
      return;
    }

    var chip = event.target.closest("[data-preset]");
    if (!chip) return;
    var wanted = chip.getAttribute("data-preset");
    if (wanted === currentId) return;
    selectPreset(wanted);
  });

  /* ---------------- currency ---------------- */

  function fillCurrency() {
    var select = el("countCurrency");
    select.innerHTML = ST.MONEY.map(function (coin) {
      return '<option value="' + coin.code + '">' + coin.symbol + " " + coin.code + "</option>";
    }).join("");
    select.value = currency;
  }

  el("countCurrency").addEventListener("change", function () {
    currency = el("countCurrency").value;
    ST.setCurrency(currency);
    renderRows();
    renderTotal();
    renderHistory();
    ST.toast("Counting in " + currency);
  });

  /* ---------------- saved counts ---------------- */

  var dialog = el("countDialog");

  function getHistory() {
    var saved = ST.store.get("countHistory", []);
    return Array.isArray(saved) ? saved.slice(0, HISTORY_LIMIT) : [];
  }

  function clockNow() {
    var d = new Date();
    var hour = d.getHours();
    var suffix = hour < 12 ? "am" : "pm";
    var h12 = hour % 12 || 12;
    return h12 + ":" + ST.pad2(d.getMinutes()) + " " + suffix;
  }

  function renderHistory() {
    var list = getHistory();
    el("countKept").textContent = list.length ? list.length + " of " + HISTORY_LIMIT + " kept" : "nothing yet";

    if (!list.length) {
      el("countHistory").innerHTML =
        '<p class="empty">No counts saved yet — press “Calculate total &amp; save”.</p>';
      return;
    }

    el("countHistory").innerHTML = list
      .map(function (item, index) {
        var code = item.currency || currency;
        return (
          '<div class="note-item">' +
          "<div><div class=\"n-title\">" + ST.money(item.total, { code: code }) +
          " · " + item.pieces + (item.pieces === 1 ? " note" : " notes") + "</div>" +
          '<div class="n-sub">' + escapeHtml(item.preset || "Preset") +
          (item.breakdown ? " · " + escapeHtml(item.breakdown) : "") +
          " · " + escapeHtml(item.when || "") + "</div></div>" +
          '<div class="n-amount">' + ST.money(item.total, { code: code }) + "</div>" +
          '<div class="n-tools"><button class="icon-btn tiny" type="button" data-del-count="' + index +
          '" aria-label="Delete this saved count">×</button></div>' +
          "</div>"
        );
      })
      .join("");
  }

  el("saveCount").addEventListener("click", function () {
    var t = totals();
    if (!t.pieces) {
      ST.toast("Type how many notes you have first");
      return;
    }

    var list = getHistory();
    list.unshift({
      total: t.total,
      pieces: t.pieces,
      kinds: t.kinds,
      currency: currency,
      preset: current().name,
      breakdown: t.breakdown,
      when: clockNow(),
      ts: Date.now()
    });
    ST.store.set("countHistory", list.slice(0, HISTORY_LIMIT));
    renderHistory();
    ST.toast("Saved " + rowMoney(t.total));
  });

  el("countClearBtn").addEventListener("click", function () {
    rows.forEach(function (row) {
      row.count = 0;
    });
    remember();
    renderRows();
    renderTotal();
    ST.toast("Counts cleared — the notes stay");
  });

  el("countHistory").addEventListener("click", function (event) {
    var button = event.target.closest("[data-del-count]");
    if (!button) return;
    var list = getHistory();
    list.splice(parseInt(button.getAttribute("data-del-count"), 10), 1);
    ST.store.set("countHistory", list);
    renderHistory();
    ST.toast("Saved count removed");
  });

  function clearAllCounts() {
    ST.store.set("countHistory", []);
    renderHistory();
    ST.toast("Saved counts cleared");
  }

  el("clearCounts").addEventListener("click", function () {
    var list = getHistory();
    if (!list.length) {
      ST.toast("Nothing saved yet");
      return;
    }
    el("countDialogText").textContent = list.length === 1
      ? "The one saved count on this page will be deleted. This cannot be undone."
      : "All " + list.length + " saved counts on this page will be deleted. This cannot be undone.";

    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    } else if (window.confirm("Clear all saved counts? This cannot be undone.")) {
      clearAllCounts();
    }
  });

  el("countDialogYes").addEventListener("click", function () {
    clearAllCounts();
    dialog.close();
  });
  el("countDialogNo").addEventListener("click", function () {
    dialog.close();
  });
  if (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  }

  /* ---------------- start ---------------- */

  fillCurrency();
  if (!presets.some(function (preset) { return preset.id === currentId; })) currentId = presets[0].id;
  selectPreset(currentId);
  renderHistory();
})();
