/* Shopping — a price, a quantity, a budget. That is all that is asked first;
   unit prices and pack comparisons live in the folded panel below. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  var MASS = { kg: 1000, g: 1, lb: 453.59237, oz: 28.349523125, each: 1 };
  var UNIT_WORD = { kg: "kg", g: "g", lb: "lb", oz: "oz", each: "piece" };

  function family(unit) {
    return unit === "each" ? "count" : "mass";
  }

  function num(input) {
    var value = parseFloat(input.value);
    return isFinite(value) && value >= 0 ? value : NaN;
  }

  function qtyText(base, unitFamily) {
    if (!isFinite(base) || base < 0) return "—";
    if (unitFamily === "count") {
      var count = Math.round(base * 1000) / 1000;
      return count + (count === 1 ? " piece" : " pieces");
    }
    if (base >= 1000) {
      var kg = Math.floor(base / 1000 + 1e-9);
      var grams = Math.round(base - kg * 1000);
      if (grams === 1000) {
        kg += 1;
        grams = 0;
      }
      return grams ? (kg ? kg + " kg " : "") + grams + " g" : kg + " kg";
    }
    if (base >= 10) return Math.round(base) + " g";
    if (base >= 1) return (Math.round(base * 10) / 10) + " g";
    return (Math.round(base * 100) / 100) + " g";
  }

  function clockNow() {
    var d = new Date();
    var h = d.getHours();
    var suffix = h < 12 ? "am" : "pm";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + ST.pad2(d.getMinutes()) + " " + suffix;
  }

  /* ---------------- currency ---------------- */

  var currency = ST.currency();

  function fillCurrency() {
    var select = el("currency");
    select.innerHTML = ST.MONEY.map(function (coin) {
      return '<option value="' + coin.code + '">' + coin.symbol + " " + coin.code +
        " · " + coin.name + "</option>";
    }).join("");
    select.value = currency;
  }

  function money(value, decimals) {
    return ST.money(value, { code: currency, decimals: decimals });
  }

  el("currency").addEventListener("change", function () {
    currency = el("currency").value;
    ST.setCurrency(currency);
    render();
    renderHistory();
    ST.toast("Prices now in " + currency);
  });

  /* ---------------- the main calculation ---------------- */

  var last = null;

  function readInputs() {
    var price = num(el("price"));
    var budget = num(el("budget"));
    var want = num(el("want"));
    var priceUnit = el("unit").value;
    var wantUnit = el("wantUnit").value;
    var pack = num(el("pack"));
    if (isNaN(pack) || pack <= 0) pack = 1;

    return {
      price: price,
      budget: budget,
      want: want,
      priceUnit: priceUnit,
      wantUnit: wantUnit,
      pack: pack
    };
  }

  function compute(state) {
    var result = { ok: false, reason: "" };
    if (isNaN(state.price) || state.price <= 0) {
      result.reason = "Type the price you saw.";
      return result;
    }
    if (isNaN(state.want)) {
      result.reason = "Type how much you want.";
      return result;
    }
    if (family(state.priceUnit) !== family(state.wantUnit)) {
      result.reason = "Pieces and weight do not mix — pick “per piece” with “piece”, or kg with kg.";
      return result;
    }

    var baseInPriceLot = MASS[state.priceUnit] * state.pack; // grams (or pieces) the price covers
    var pricePerBase = state.price / baseInPriceLot;
    var baseWant = state.want * MASS[state.wantUnit];
    var pay = pricePerBase * baseWant;

    result.ok = true;
    result.pricePerBase = pricePerBase;
    result.pricePerUnit = state.price / state.pack;
    result.baseWant = baseWant;
    result.wantFamily = family(state.wantUnit);
    result.pay = pay;
    result.left = isNaN(state.budget) ? null : state.budget - pay;
    result.budget = state.budget;
    result.affordable = isNaN(state.budget) ? null : pricePerBase > 0 ? state.budget / pricePerBase : null;
    result.priceUnit = state.priceUnit;
    result.pack = state.pack;
    result.wantText = qtyText(baseWant, result.wantFamily);
    return result;
  }

  function perUnitText(result) {
    return money(result.pricePerUnit) + " per " + UNIT_WORD[result.priceUnit];
  }

  function render() {
    var state = readInputs();
    var result = compute(state);
    last = result.ok ? result : null;

    el("priceHint").textContent = result.ok
      ? result.wantText + " at " + perUnitText(result) + " — that is what the shop will ask."
      : result.reason;

    if (!result.ok) {
      el("payOut").textContent = "—";
      el("payNote").textContent = result.reason;
      el("leftOut").textContent = "—";
      el("leftNote").textContent = "out of " + (isNaN(state.budget) ? "—" : money(state.budget));
      el("budgetBar").style.width = "0%";
      el("budgetNote").textContent = "Waiting for the price and the quantity.";
      if (el("payWords")) el("payWords").textContent = "—";
      el("leftBox").classList.remove("short");
      renderAfford(null);
      renderAdvanced(state, null);
      return;
    }

    el("payOut").textContent = money(result.pay);
    el("payNote").textContent = result.wantText + " at " + perUnitText(result);
    if (el("payWords")) el("payWords").textContent = ST.wordsLine(result.pay, { code: currency });

    if (result.left === null) {
      el("leftOut").textContent = "—";
      el("leftNote").textContent = "type your budget";
      el("budgetBar").style.width = "0%";
      el("budgetNote").textContent = "Add a budget to see what money is left.";
      el("leftBox").classList.remove("short");
    } else if (result.left < 0) {
      el("leftOut").textContent = money(Math.abs(result.left));
      el("leftNote").textContent = "short — that is more than your budget";
      el("budgetBar").style.width = "100%";
      el("budgetBar").style.background = "var(--danger, #b4553f)";
      el("budgetNote").textContent = "You are " + money(Math.abs(result.left)) + " over your budget.";
      el("leftBox").classList.add("short");
    } else {
      el("leftOut").textContent = money(result.left);
      el("leftNote").textContent = "out of " + money(result.budget);
      var share = result.budget > 0 ? Math.min(1, result.pay / result.budget) : 0;
      el("budgetBar").style.width = Math.max(2, share * 100).toFixed(1) + "%";
      el("budgetBar").style.background = "";
      el("budgetNote").textContent =
        "That uses " + Math.round(share * 100) + "% of your budget" +
        (result.affordable !== null
          ? " · your budget alone buys " + qtyText(result.affordable, result.wantFamily)
          : "") + ".";
      el("leftBox").classList.remove("short");
    }

    renderAfford(result);
    renderAdvanced(state, result);
  }

  /* "How much you can get" sits under Money left, in the unit you picked */
  function renderAfford(result) {
    var node = el("affordOut");
    if (!node) return;
    if (!result || result.affordable === null || !isFinite(result.affordable)) {
      node.textContent = "—";
      return;
    }
    node.textContent = qtyText(result.affordable, result.wantFamily);
  }

  function renderAdvanced(state, result) {
    if (!result) {
      ["perKgOut", "perLbOut", "perGOut"].forEach(function (id) {
        el(id).textContent = "—";
      });
      return;
    }
    var perGram = result.pricePerBase;
    el("perKgOut").textContent = money(perGram * 1000);
    el("perLbOut").textContent = money(perGram * MASS.lb);
    el("perGOut").textContent = money(perGram, perGram < 0.01 ? 4 : 3);
  }

  /* ---------------- history ---------------- */

  var notes = ST.store.get("shoppingList", []);
  if (!Array.isArray(notes)) notes = [];

  var saveTimer = null;

  function saveNote(result) {
    if (!result || result.left === null) return;
    var text = result.wantText + " × " + perUnitText(result) + " = " + money(result.pay);
    var sub = result.left < 0
      ? "over budget by " + money(Math.abs(result.left))
      : money(result.left) + " left of " + money(result.budget);

    if (notes.length && notes[0].text === text && notes[0].currency === currency) {
      notes[0].when = clockNow();
      ST.store.set("shoppingList", notes);
      renderHistory();
      return;
    }

    notes.unshift({
      text: text,
      sub: sub,
      currency: currency,
      pay: result.pay,
      left: result.left,
      when: clockNow(),
      ts: Date.now()
    });
    notes = notes.slice(0, ST.LIMITS.history);
    ST.store.set("shoppingList", notes);
    renderHistory();
    ST.toast("Noted in history");
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveNote(last);
    }, 900);
  }

  function renderHistory() {
    var list = el("historyList");
    el("noteCount").textContent = notes.length
      ? notes.length + " of " + ST.LIMITS.history + " kept"
      : "nothing yet";

    if (!notes.length) {
      list.innerHTML = '<p class="empty">Nothing noted yet — change a number above and it lands here automatically.</p>';
      return;
    }

    list.innerHTML = notes
      .map(function (note, index) {
        var amount = typeof note.pay === "number"
          ? ST.money(note.pay, { code: note.currency || currency })
          : "";
        return (
          '<div class="note-item">' +
          '<div><div class="n-title">' + escapeHtml(note.text) + "</div>" +
          '<div class="n-sub">' + escapeHtml(note.when || "") +
          (note.sub ? " · " + escapeHtml(note.sub) : "") + "</div></div>" +
          '<div class="n-amount">' + amount + "</div>" +
          '<div class="n-tools"><button class="icon-btn tiny" type="button" data-del="' + index +
          '" aria-label="Delete this note">×</button></div>' +
          "</div>"
        );
      })
      .join("");
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  el("historyList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-del]");
    if (!btn) return;
    notes.splice(parseInt(btn.getAttribute("data-del"), 10), 1);
    ST.store.set("shoppingList", notes);
    renderHistory();
    ST.toast("Note removed");
  });

  /* ---------------- clearing ---------------- */

  var dialog = el("confirmDialog");

  function askThenClearAll() {
    if (!notes.length) {
      ST.toast("History is already empty");
      return;
    }
    el("confirmText").textContent = notes.length === 1
      ? "The one noted calculation on this page will be deleted. This cannot be undone."
      : "All " + notes.length + " noted calculations on this page will be deleted. This cannot be undone.";

    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    } else if (window.confirm("Clear all history? This cannot be undone.")) {
      clearAll();
    }
  }

  function clearAll() {
    notes = [];
    ST.store.set("shoppingList", notes);
    renderHistory();
    ST.toast("History cleared");
  }

  el("clearAll").addEventListener("click", askThenClearAll);
  el("confirmYes").addEventListener("click", function () {
    clearAll();
    dialog.close();
  });
  el("confirmCancel").addEventListener("click", function () {
    dialog.close();
  });
  if (dialog) {
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  el("clearBtn").addEventListener("click", function () {
    el("price").value = "40";
    el("unit").value = "kg";
    el("wantUnit").value = "kg";
    el("budget").value = "100";
    el("want").value = "2";
    el("wantUnit").value = "kg";
    el("pack").value = "1";
    render();
    ST.toast("Cleared — ready for a new price");
  });

  /* ---------------- pack size (folded away) ---------------- */

  el("packBtn").addEventListener("click", function () {
    var field = el("packField");
    field.hidden = !field.hidden;
    el("packBtn").textContent = field.hidden ? "+ Price is for a pack? Add its size" : "− Hide pack size";
    if (!field.hidden) el("pack").focus();
    render();
  });

  /* ---------------- comparing two packs ---------------- */

  function perKg(priceId, weightId, unitId) {
    var price = parseFloat(el(priceId).value);
    var weight = parseFloat(el(weightId).value);
    var unit = el(unitId).value;
    if (!isFinite(price) || price <= 0 || !isFinite(weight) || weight <= 0) return null;
    return price / (weight * MASS[unit]) * 1000;
  }

  function renderCompare() {
    var a = perKg("aPrice", "aWeight", "aUnit");
    var b = perKg("bPrice", "bWeight", "bUnit");

    el("aPerKg").textContent = a === null ? "—" : money(a) + " per kg";
    el("bPerKg").textContent = b === null ? "—" : money(b) + " per kg";

    var out = el("compareOut");
    el("cardA").classList.remove("best");
    el("cardB").classList.remove("best");

    if (a === null || b === null) {
      out.textContent = "Fill in both packs to compare them.";
      out.classList.remove("good");
      return;
    }

    var cheapest = Math.min(a, b);
    var dearest = Math.max(a, b);
    var gap = dearest > 0 ? Math.round((1 - cheapest / dearest) * 100) : 0;
    var winner = a === b ? null : a < b ? "A" : "B";

    if (!winner) {
      out.textContent = "Both packs cost the same per kg — pick whichever you prefer.";
      out.classList.remove("good");
      return;
    }

    el("card" + winner).classList.add("best");
    out.textContent = "Pack " + winner + " is " + gap + "% cheaper per kg — " +
      money(cheapest) + " against " + money(dearest) + ".";
    out.classList.add("good");
  }

  /* ---------------- wiring ---------------- */

  ["price", "budget", "want", "pack"].forEach(function (id) {
    el(id).addEventListener("input", function () {
      render();
      scheduleSave();
    });
  });

  /* the price unit and the wanted unit always match: change one, the other follows */
  function syncUnit(sourceId) {
    var targetId = sourceId === "unit" ? "wantUnit" : "unit";
    if (el(targetId).value !== el(sourceId).value) el(targetId).value = el(sourceId).value;
  }

  ["unit", "wantUnit"].forEach(function (id) {
    el(id).addEventListener("change", function () {
      syncUnit(id);
      render();
      scheduleSave();
    });
  });

  ["aPrice", "aWeight", "bPrice", "bWeight"].forEach(function (id) {
    el(id).addEventListener("input", renderCompare);
  });
  ["aUnit", "bUnit"].forEach(function (id) {
    el(id).addEventListener("change", renderCompare);
  });

  fillCurrency();
  render();
  renderHistory();
  renderCompare();
})();
