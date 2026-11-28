/* Shopping & unit price — price per kg/lb/g, cost of a wanted quantity,
   budget check, saved notes and a pack comparison. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  var GRAMS = { kg: 1000, g: 1, lb: 453.59237, oz: 28.349523125 };
  var SHORT = { kg: "kg", g: "g", lb: "lb", oz: "oz" };

  /* ---------------- formatting ---------------- */

  function money(value) {
    if (typeof value !== "number" || !isFinite(value)) return "—";
    var abs = Math.abs(value);
    var digits = abs === 0 || abs >= 1 ? 2 : abs >= 0.01 ? 3 : 4;
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(value);
    } catch (err) {
      return "₹" + value.toFixed(digits);
    }
  }

  function amount(value) {
    if (typeof value !== "number" || !isFinite(value)) return "—";
    return String(parseFloat(value.toFixed(3)));
  }

  function quantity(value, unit) {
    return amount(value) + " " + SHORT[unit];
  }

  /** 2350 grams reads as "2 kg 350 g", 400 grams stays "400 g". */
  function gramsText(grams) {
    if (!isFinite(grams) || grams <= 0) return "—";
    if (grams < 1000) return Math.round(grams) + " g";
    var kg = Math.floor(grams / 1000);
    var rest = Math.round(grams - kg * 1000);
    if (rest === 0) return kg + " kg";
    if (rest === 1000) return kg + 1 + " kg";
    return kg + " kg " + rest + " g";
  }

  function when(ts) {
    try {
      return new Date(ts).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (err) {
      return "";
    }
  }

  function valueOf(id) {
    var v = parseFloat(el(id).value);
    return isNaN(v) ? 0 : v;
  }

  /* ---------------- the page 1 + 2 maths ---------------- */

  function pricePerKgOf(price, qty, unit) {
    var grams = qty * GRAMS[unit];
    if (!(grams > 0) || !(price > 0)) return null;
    return (price / grams) * 1000;
  }

  function render() {
    var price = valueOf("price");
    var qty = valueOf("qty");
    var qtyUnit = el("qtyUnit").value;
    var want = valueOf("want");
    var wantUnit = el("wantUnit").value;
    var budget = valueOf("budget");

    var pricedGrams = qty * GRAMS[qtyUnit];
    var perGram = pricedGrams > 0 ? price / pricedGrams : 0;
    var perKg = perGram * 1000;
    var perLb = perGram * GRAMS.lb;
    var perOz = perGram * GRAMS.oz;

    var wantGrams = want * GRAMS[wantUnit];
    var total = perGram * wantGrams;
    var left = budget - total;

    /* unit price chips */
    if (perGram > 0) {
      el("unitStrip").innerHTML = [
        ["per kg", perKg],
        ["per lb", perLb],
        ["per g", perGram],
        ["per oz", perOz]
      ]
        .map(function (row) {
          return '<span class="unit-chip"><strong>' + money(row[1]) + "</strong> " + row[0] + "</span>";
        })
        .join("");
    } else {
      el("unitStrip").innerHTML =
        '<span class="unit-chip">Enter a price and an amount above zero</span>';
    }

    /* answers */
    el("totalOut").textContent = perGram > 0 ? money(total) : "—";
    el("totalNote").textContent =
      perGram > 0
        ? quantity(want, wantUnit) + " at " + money(perKg) + " per kg"
        : "waiting for a price";

    el("perKgOut").textContent = perGram > 0 ? money(perKg) : "—";
    el("perKgNote").textContent = perGram > 0
      ? money(perLb) + " per lb · " + money(perGram) + " per g"
      : "—";

    var leftStat = el("leftStat");
    if (perGram > 0 && budget > 0) {
      if (left >= 0) {
        leftStat.classList.remove("warn");
        leftStat.querySelector(".stat-label").textContent = "Money left";
        el("leftOut").textContent = money(left);
        el("leftNote").textContent = "out of " + money(budget);
      } else {
        leftStat.classList.add("warn");
        leftStat.querySelector(".stat-label").textContent = "Short by";
        el("leftOut").textContent = money(-left);
        el("leftNote").textContent = "your budget is " + money(budget);
      }
    } else {
      leftStat.classList.remove("warn");
      leftStat.querySelector(".stat-label").textContent = "Money left";
      el("leftOut").textContent = "—";
      el("leftNote").textContent = "add the money you have";
    }

    /* how much the budget buys */
    if (perGram > 0 && budget > 0) {
      var affordable = budget / perGram;
      el("affordOut").textContent = gramsText(affordable);
      el("affordNote").textContent = "at " + money(perKg) + " per kg";
    } else {
      el("affordOut").textContent = "—";
      el("affordNote").textContent = "add the money you have";
    }

    /* budget bar */
    var barWrap = el("budgetBarWrap");
    var pct = budget > 0 ? (total / budget) * 100 : 0;
    el("budgetBar").style.width = Math.max(0, Math.min(100, pct)) + "%";
    barWrap.classList.toggle("negative", pct > 100);

    var note = "";
    if (perGram <= 0) {
      note = "Enter the price and how much it is for, then the amount you want.";
    } else if (budget <= 0) {
      note = "Your " + quantity(want, wantUnit) + " costs " + money(total) + ".";
    } else if (left >= 0 && left < 0.005) {
      note = "Your budget of " + money(budget) + " covers it exactly.";
    } else if (left >= 0) {
      note = "Your budget of " + money(budget) + " covers it, with " + money(left) + " to spare.";
    } else {
      note = "You are " + money(-left) + " short. With " + money(budget) +
        " you could buy about " + gramsText(budget / perGram) + ".";
    }
    el("budgetNote").textContent = note;
  }

  /* ---------------- notes ---------------- */

  function getNotes() {
    var list = ST.store.get("shoppingList", []);
    return Array.isArray(list) ? list : [];
  }

  function renderNotes() {
    var list = getNotes();
    var node = el("noteList");

    if (!list.length) {
      node.innerHTML =
        '<p class="empty" style="margin:0">Nothing noted yet — press “Calculate &amp; note it below”.</p>';
      el("noteCount").textContent = "0 of " + ST.LIMITS.shopping + " kept";
      return;
    }

    node.innerHTML = list
      .map(function (item, index) {
        var copy =
          quantity(item.want, item.wantUnit) + " for " + money(item.total) +
          " (" + money(item.perKg) + " per kg)";
        return (
          '<div class="note-item">' +
          '<div><div class="n-title">' + quantity(item.want, item.wantUnit) +
          " for " + money(item.total) + "</div>" +
          '<div class="n-sub">' + when(item.ts) + " · " + money(item.perKg) + " per kg · from " +
          money(item.price) + " for " + quantity(item.qty, item.qtyUnit) + "</div></div>" +
          '<div class="n-amount">' + money(item.total) + "</div>" +
          '<div class="n-tools">' +
          '<button class="icon-btn tiny" type="button" data-copy="' + copy.replace(/"/g, "&quot;") +
          '" aria-label="Copy this sum" title="Copy">' + ST.icon("copy") + "</button>" +
          '<button class="icon-btn tiny" type="button" data-delete="' + index +
          '" aria-label="Remove this sum" title="Remove">×</button>' +
          "</div></div>"
        );
      })
      .join("");

    el("noteCount").textContent = list.length + " of " + ST.LIMITS.shopping + " kept";
  }

  el("saveBtn").addEventListener("click", function () {
    var price = valueOf("price");
    var qty = valueOf("qty");
    if (!(price > 0) || !(qty > 0)) {
      ST.toast("Add a price and an amount first");
      return;
    }
    var perKg = pricePerKgOf(price, qty, el("qtyUnit").value);
    var want = valueOf("want");
    var wantUnit = el("wantUnit").value;
    var total = (price / (qty * GRAMS[el("qtyUnit").value])) * (want * GRAMS[wantUnit]);

    ST.store.set(
      "shoppingList",
      [{ ts: Date.now(), price: price, qty: qty, qtyUnit: el("qtyUnit").value,
         want: want, wantUnit: wantUnit, total: total, perKg: perKg || 0,
         budget: valueOf("budget") }].concat(getNotes()).slice(0, ST.LIMITS.shopping)
    );

    renderNotes();
    ST.toast("Noted below");
  });

  el("noteList").addEventListener("click", function (e) {
    var del = e.target.closest("[data-delete]");
    if (del) {
      var index = parseInt(del.getAttribute("data-delete"), 10);
      var list = getNotes();
      list.splice(index, 1);
      ST.store.set("shoppingList", list);
      renderNotes();
      return;
    }
    var copy = e.target.closest("[data-copy]");
    if (copy) {
      ST.copyText(copy.getAttribute("data-copy"), "Copied");
    }
  });

  el("clearNotes").addEventListener("click", function () {
    ST.store.set("shoppingList", []);
    renderNotes();
    ST.toast("Notes cleared");
  });

  el("resetBtn").addEventListener("click", function () {
    el("price").value = "250";
    el("qty").value = "1";
    el("qtyUnit").value = "kg";
    el("want").value = "2";
    el("wantUnit").value = "kg";
    el("budget").value = "500";
    render();
    el("price").focus();
  });

  /* ---------------- pack comparison ---------------- */

  function renderCompare() {
    var aPerKg = pricePerKgOf(valueOf("aPrice"), valueOf("aWeight"), el("aUnit").value);
    var bPerKg = pricePerKgOf(valueOf("bPrice"), valueOf("bWeight"), el("bUnit").value);

    el("aPerKg").textContent = aPerKg ? money(aPerKg) + " per kg" : "—";
    el("bPerKg").textContent = bPerKg ? money(bPerKg) + " per kg" : "—";

    el("cardA").classList.remove("winner");
    el("cardB").classList.remove("winner");

    if (!aPerKg && !bPerKg) {
      el("compareOut").textContent = "Fill in both packs to compare them.";
      return;
    }
    if (aPerKg && !bPerKg) {
      el("cardA").classList.add("winner");
      el("compareOut").textContent = "Pack A is " + money(aPerKg) + " per kg.";
      return;
    }
    if (!aPerKg && bPerKg) {
      el("cardB").classList.add("winner");
      el("compareOut").textContent = "Pack B is " + money(bPerKg) + " per kg.";
      return;
    }

    var diff = Math.abs(aPerKg - bPerKg) / Math.max(aPerKg, bPerKg);
    if (diff < 0.005) {
      el("compareOut").textContent =
        "Both packs cost about the same per kilogram (" + money(aPerKg) + ").";
      return;
    }

    var cheaperIsB = bPerKg < aPerKg;
    var cheap = cheaperIsB ? bPerKg : aPerKg;
    var dear = cheaperIsB ? aPerKg : bPerKg;

    el(cheaperIsB ? "cardB" : "cardA").classList.add("winner");
    el("compareOut").textContent =
      "Pack " + (cheaperIsB ? "B" : "A") + " is better value: " + money(cheap) +
      " per kg against " + money(dear) + " per kg — " +
      Math.round(diff * 100) + "% cheaper for the same weight.";
  }

  /* ---------------- wiring ---------------- */

  ["price", "qty", "want", "budget"].forEach(function (id) {
    el(id).addEventListener("input", render);
  });
  ["qtyUnit", "wantUnit"].forEach(function (id) {
    el(id).addEventListener("change", render);
  });
  ["aPrice", "aWeight", "bPrice", "bWeight"].forEach(function (id) {
    el(id).addEventListener("input", renderCompare);
  });
  ["aUnit", "bUnit"].forEach(function (id) {
    el(id).addEventListener("change", renderCompare);
  });
  render();
  renderCompare();
  renderNotes();
})();
