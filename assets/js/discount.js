/* Discount calculator — printed price, discount, what you pay and what you save. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  var discountType = "pct";

  var currency = ST.currency();

  function money(value) {
    return ST.money(value, { code: currency });
  }

  function fillCurrency() {
    var select = el("currency");
    if (!select) return;
    select.innerHTML = ST.MONEY.map(function (coin) {
      return '<option value="' + coin.code + '">' + coin.symbol + " " + coin.code + "</option>";
    }).join("");
    select.value = currency;
    var flat = el("flatCur");
    if (flat) flat.textContent = ST.currencyInfo(currency).symbol;
  }

  function valueOf(id) {
    var v = parseFloat(el(id).value);
    return isNaN(v) ? 0 : v;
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

  /** @returns {{price:number, discount:number, saving:number, paid:number, percent:number}} */
  function calculate() {
    var price = Math.max(0, valueOf("printed"));
    var input = Math.max(0, valueOf("discValue"));
    var saving = discountType === "pct" ? (price * input) / 100 : input;

    // a saving can never be bigger than the price
    if (saving > price) saving = price;

    var paid = price - saving;
    var percent = price > 0 ? (saving / price) * 100 : 0;
    return {
      price: price,
      input: input,
      saving: saving,
      paid: paid,
      percent: percent,
      capped: discountType === "flat" && input > price
    };
  }

  function render() {
    var r = calculate();
    var valid = r.price > 0;

    el("finalOut").textContent = valid ? money(r.paid) : "—";
    if (el("finalWords")) {
      el("finalWords").textContent = valid ? ST.wordsLine(r.paid, { code: currency }) : "—";
    }
    el("savedOut").textContent = valid ? money(r.saving) : "—";
    el("pctOut").textContent = valid ? Math.round(r.percent * 10) / 10 + "%" : "—";

    el("finalNote").textContent = valid
      ? (discountType === "pct" ? r.input + "% off " : money(r.input) + " off ") + money(r.price)
      : "waiting for a price";

    el("savedNote").textContent = valid
      ? (r.capped ? "capped at the full price" : "off the printed price")
      : "—";

    el("pctNote").textContent = valid
      ? discountType === "pct"
        ? "of the printed price"
        : "what " + money(r.saving) + " really is"
      : "—";

    el("discBar").style.width = valid ? Math.max(0, Math.min(100, r.percent)) + "%" : "0%";

    var note;
    if (!valid) {
      note = "Enter the printed price and the discount to begin.";
    } else if (r.capped) {
      note = "A flat discount cannot be more than the price — the item becomes free.";
    } else if (r.saving === 0) {
      note = "No discount yet, so you pay the full " + money(r.price) + ".";
    } else {
      note = "You pay " + money(r.paid) + " and keep " + money(r.saving) +
        " — that is " + (Math.round(r.percent * 10) / 10) + "% off.";
    }
    el("discNote").textContent = note;
  }

  /* ---------------- saved sums ---------------- */

  function getNotes() {
    var list = ST.store.get("discountList", []);
    return Array.isArray(list) ? list : [];
  }

  function renderNotes() {
    var list = getNotes();
    var node = el("noteList");

    if (!list.length) {
      node.innerHTML =
        '<p class="empty" style="margin:0">Nothing noted yet — press “Calculate &amp; note it below”.</p>';
      el("noteCount").textContent = "0 of " + ST.LIMITS.discounts + " kept";
      return;
    }

    node.innerHTML = list
      .map(function (item, index) {
        var copy = money(item.price) + " with " + item.label + " off = " + money(item.paid) +
          " (saved " + money(item.saving) + ")";
        return (
          '<div class="note-item">' +
          '<div><div class="n-title">' + money(item.paid) + " <span class=\"hint\">from " +
          money(item.price) + "</span></div>" +
          '<div class="n-sub">' + when(item.ts) + " · " + item.label + " off · saved " +
          money(item.saving) + "</div></div>" +
          '<div class="n-amount">−' + money(item.saving) + "</div>" +
          '<div class="n-tools">' +
          '<button class="icon-btn tiny" type="button" data-copy="' +
          copy.replace(/"/g, "&quot;") + '" aria-label="Copy this sum" title="Copy">' +
          ST.icon("copy") + "</button>" +
          '<button class="icon-btn tiny" type="button" data-delete="' + index +
          '" aria-label="Remove this sum" title="Remove">×</button>' +
          "</div></div>"
        );
      })
      .join("");

    el("noteCount").textContent = list.length + " of " + ST.LIMITS.discounts + " kept";
  }

  el("saveBtn").addEventListener("click", function () {
    var r = calculate();
    if (!(r.price > 0)) {
      ST.toast("Add a printed price first");
      return;
    }

    var entry = {
      ts: Date.now(),
      price: r.price,
      label: discountType === "pct" ? r.input + "%" : money(r.input),
      paid: r.paid,
      saving: r.saving,
      percent: r.percent
    };

    ST.store.set(
      "discountList",
      [entry].concat(getNotes()).slice(0, ST.LIMITS.discounts)
    );
    renderNotes();
    ST.toast("Noted below");
  });

  el("noteList").addEventListener("click", function (e) {
    var del = e.target.closest("[data-delete]");
    if (del) {
      var list = getNotes();
      list.splice(parseInt(del.getAttribute("data-delete"), 10), 1);
      ST.store.set("discountList", list);
      renderNotes();
      return;
    }
    var copy = e.target.closest("[data-copy]");
    if (copy) ST.copyText(copy.getAttribute("data-copy"), "Copied");
  });

  el("clearNotes").addEventListener("click", function () {
    ST.store.set("discountList", []);
    renderNotes();
    ST.toast("Notes cleared");
  });

  /* ---------------- controls ---------------- */

  el("discType").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-type]");
    if (!btn) return;
    discountType = btn.getAttribute("data-type");
    el("discType").querySelectorAll("[data-type]").forEach(function (b) {
      b.setAttribute("aria-selected", String(b === btn));
    });
    render();
  });

  el("quickChips").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-quick]");
    if (!btn) return;
    discountType = "pct";
    el("discType").querySelectorAll("[data-type]").forEach(function (b) {
      b.setAttribute("aria-selected", String(b.getAttribute("data-type") === "pct"));
    });
    el("discValue").value = btn.getAttribute("data-quick");
    render();
  });

  ["printed", "discValue"].forEach(function (id) {
    el(id).addEventListener("input", render);
  });

  el("resetBtn").addEventListener("click", function () {
    el("printed").value = "1200";
    el("discValue").value = "25";
    discountType = "pct";
    el("discType").querySelectorAll("[data-type]").forEach(function (b) {
      b.setAttribute("aria-selected", String(b.getAttribute("data-type") === "pct"));
    });
    render();
    el("printed").focus();
  });

  fillCurrency();
  if (el("currency")) {
    el("currency").addEventListener("change", function () {
      currency = el("currency").value;
      ST.setCurrency(currency);
      fillCurrency();
      render();
      ST.toast("Prices now in " + currency);
    });
  }

  render();
  renderNotes();
})();
