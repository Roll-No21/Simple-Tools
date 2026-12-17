/* Money converter — any currency to any currency.
   Rates are fetched once, saved in the browser, and reused offline. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  /* ---------------- currencies ---------------- */

  var CURRENCIES = [
    ["USD", "US dollar"],
    ["EUR", "Euro"],
    ["INR", "Indian rupee"],
    ["GBP", "British pound"],
    ["AED", "UAE dirham"],
    ["AUD", "Australian dollar"],
    ["BDT", "Bangladeshi taka"],
    ["BHD", "Bahraini dinar"],
    ["BRL", "Brazilian real"],
    ["CAD", "Canadian dollar"],
    ["CHF", "Swiss franc"],
    ["CLP", "Chilean peso"],
    ["CNY", "Chinese yuan"],
    ["COP", "Colombian peso"],
    ["CZK", "Czech koruna"],
    ["DKK", "Danish krone"],
    ["EGP", "Egyptian pound"],
    ["GHS", "Ghanaian cedi"],
    ["HKD", "Hong Kong dollar"],
    ["HUF", "Hungarian forint"],
    ["IDR", "Indonesian rupiah"],
    ["ILS", "Israeli shekel"],
    ["JOD", "Jordanian dinar"],
    ["JPY", "Japanese yen"],
    ["KES", "Kenyan shilling"],
    ["KRW", "South Korean won"],
    ["KWD", "Kuwaiti dinar"],
    ["KZT", "Kazakhstani tenge"],
    ["LKR", "Sri Lankan rupee"],
    ["MAD", "Moroccan dirham"],
    ["MXN", "Mexican peso"],
    ["MYR", "Malaysian ringgit"],
    ["NGN", "Nigerian naira"],
    ["NOK", "Norwegian krone"],
    ["NPR", "Nepalese rupee"],
    ["NZD", "New Zealand dollar"],
    ["OMR", "Omani rial"],
    ["PHP", "Philippine peso"],
    ["PKR", "Pakistani rupee"],
    ["PLN", "Polish zloty"],
    ["QAR", "Qatari riyal"],
    ["RUB", "Russian ruble"],
    ["SAR", "Saudi riyal"],
    ["SEK", "Swedish krona"],
    ["SGD", "Singapore dollar"],
    ["THB", "Thai baht"],
    ["TRY", "Turkish lira"],
    ["TWD", "New Taiwan dollar"],
    ["TND", "Tunisian dinar"],
    ["UAH", "Ukrainian hryvnia"],
    ["VND", "Vietnamese dong"],
    ["ZAR", "South African rand"]
  ];

  var NAMES = {};
  CURRENCIES.forEach(function (c) {
    NAMES[c[0]] = c[1];
  });

  /* Rough guide values per 1 USD, only used before the first successful fetch. */
  var FALLBACK = {
    USD: 1, EUR: 0.92, INR: 83.5, GBP: 0.79, AED: 3.6725, AUD: 1.52, BDT: 118,
    BHD: 0.376, BRL: 5.5, CAD: 1.37, CHF: 0.88, CLP: 950, CNY: 7.25, COP: 4100,
    CZK: 23.3, DKK: 6.87, EGP: 48, GHS: 15, HKD: 7.81, HUF: 360, IDR: 16000,
    ILS: 3.7, JOD: 0.709, JPY: 150, KES: 129, KRW: 1370, KWD: 0.307, KZT: 490,
    LKR: 300, MAD: 10, MXN: 18.5, MYR: 4.7, NGN: 1600, NOK: 10.7, NPR: 133.6,
    NZD: 1.64, OMR: 0.3845, PHP: 58, PKR: 278, PLN: 4.0, QAR: 3.64, RUB: 92,
    SAR: 3.75, SEK: 10.5, SGD: 1.34, THB: 36, TRY: 34, TWD: 32, TND: 3.1,
    UAH: 41, VND: 25000, ZAR: 18.5
  };

  var API = "https://open.er-api.com/v6/latest/USD";
  var FRESH_HOURS = 6;
  var DEFAULTS = ["USD", "EUR", "INR"];

  var state = {
    rates: FALLBACK,
    ratesTs: 0,
    source: "builtin", // live | saved | builtin
    from: "USD",
    to: "INR",
    busy: false
  };

  /* ---------------- formatting ---------------- */

  function money(value, code) {
    if (typeof value !== "number" || !isFinite(value)) return "—";
    var digits = value === 0 || Math.abs(value) >= 1 ? 2 : 4;
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: code,
        minimumFractionDigits: Math.min(digits, 2),
        maximumFractionDigits: digits
      }).format(value);
    } catch (err) {
      return code + " " + value.toFixed(digits);
    }
  }

  function plain(value) {
    if (!isFinite(value)) return "—";
    var rounded = Math.abs(value) >= 0.01 ? value.toFixed(4) : value.toPrecision(4);
    return String(parseFloat(rounded));
  }

  function timeAgo(ts) {
    if (!ts) return "never";
    var seconds = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (seconds < 60) return "just now";
    var minutes = Math.round(seconds / 60);
    if (minutes < 60) return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
    var hours = Math.round(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
    var days = Math.round(hours / 24);
    return days + (days === 1 ? " day ago" : " days ago");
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

  /* ---------------- conversion ---------------- */

  function rateFor(from, to) {
    if (from === to) return 1;
    var f = state.rates[from];
    var t = state.rates[to];
    if (typeof f !== "number" || typeof t !== "number" || !f || !t) return null;
    return t / f;
  }

  function amountValue() {
    var v = parseFloat(el("amount").value);
    return isNaN(v) ? 0 : v;
  }

  function render() {
    var amount = amountValue();
    var rate = rateFor(state.from, state.to);

    if (rate === null) {
      el("result").textContent = "—";
      el("resultNote").textContent = "No rate for " + state.from + " → " + state.to + " yet";
      el("rateFrom").textContent = "—";
      el("rateTo").textContent = "—";
      if (el("resultWords")) el("resultWords").textContent = "—";
    } else {
      var converted = amount * rate;
      el("result").textContent = money(converted, state.to);
      el("resultNote").textContent =
        money(amount, state.from) + " in " + state.to + " (" + NAMES[state.to] + ")";
      el("rateFrom").textContent = "1 " + state.from + " = " + plain(rate) + " " + state.to;
      el("rateTo").textContent = "1 " + state.to + " = " + plain(1 / rate) + " " + state.from;
      if (el("resultWords")) {
        el("resultWords").textContent = ST.wordsLine(converted, { code: state.to });
      }
    }

    renderAlso(amount);
  }

  function renderAlso(amount) {
    el("alsoPanel").innerHTML = DEFAULTS.map(function (code) {
      var rate = rateFor(state.from, code);
      var value = rate === null ? null : amount * rate;
      var isTarget = code === state.to;
      var isSource = code === state.from;
      return (
        '<div class="result-stat' + (isTarget ? " lead" : "") + '">' +
        '<span class="stat-label">' + code + " · " + NAMES[code] + "</span>" +
        '<span class="stat-value">' + (value === null ? "—" : money(value, code)) + "</span>" +
        '<span class="stat-note">' +
        (isSource ? "the amount you typed" : isTarget ? "your answer" : "converted") +
        "</span></div>"
      );
    }).join("");
  }

  /* ---------------- rate status ---------------- */

  function setStatus(kind, text) {
    var node = el("rateStatus");
    node.className = "status";
    node.innerHTML = '<i class="dot ' + kind + '"></i>' + text;
  }

  function updateStatus() {
    if (state.source === "live") {
      setStatus("live", "Live rates · updated " + timeAgo(state.ratesTs));
    } else if (state.source === "saved") {
      var stale = Date.now() - state.ratesTs > FRESH_HOURS * 3600 * 1000;
      setStatus(stale ? "waiting" : "live", "Saved rates · updated " + timeAgo(state.ratesTs));
    } else {
      setStatus("offline", "Built-in approximate rates · not yet online");
    }
  }

  /* ---------------- fetching ---------------- */

  function refreshRates(manual) {
    if (state.busy) return;
    if (typeof fetch !== "function") {
      updateStatus();
      if (manual) ST.toast("This browser cannot fetch rates");
      return;
    }

    state.busy = true;
    setStatus("waiting", "checking rates…");

    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, 9000);

    fetch(API, { signal: controller.signal, cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.rates || (data.result && data.result !== "success")) {
          throw new Error("unexpected rates");
        }
        state.rates = data.rates;
        state.ratesTs = Date.now();
        state.source = "live";
        ST.store.set("rates", { rates: data.rates, ts: state.ratesTs });
        state.busy = false;
        clearTimeout(timer);
        render();
        updateStatus();
        if (manual) ST.toast("Rates refreshed");
      })
      .catch(function () {
        clearTimeout(timer);
        state.busy = false;
        updateStatus();
        if (manual) ST.toast("No connection — using the saved rates");
      });
  }

  /* ---------------- saved conversions ---------------- */

  function getNotes() {
    var list = ST.store.get("conversions", []);
    return Array.isArray(list) ? list : [];
  }

  function renderNotes() {
    var list = getNotes();
    var node = el("noteList");

    if (!list.length) {
      node.innerHTML =
        '<p class="empty" style="margin:0">Nothing noted yet — press “Note it below”.</p>';
      el("noteCount").textContent = "0 of " + ST.LIMITS.conversions + " kept";
      return;
    }

    node.innerHTML = list
      .map(function (item, index) {
        var copy =
          money(item.amount, item.from) + " = " + money(item.result, item.to) +
          " (1 " + item.from + " = " + plain(item.rate) + " " + item.to + ")";
        return (
          '<div class="note-item">' +
          '<div><div class="n-title">' + money(item.amount, item.from) + " → " +
          money(item.result, item.to) + "</div>" +
          '<div class="n-sub">' + when(item.ts) + " · 1 " + item.from + " = " +
          plain(item.rate) + " " + item.to + "</div></div>" +
          '<div class="n-amount">' + item.from + " → " + item.to + "</div>" +
          '<div class="n-tools">' +
          '<button class="icon-btn tiny" type="button" data-copy="' +
          copy.replace(/"/g, "&quot;") + '" aria-label="Copy this conversion" title="Copy">' +
          ST.icon("copy") + "</button>" +
          '<button class="icon-btn tiny" type="button" data-delete="' + index +
          '" aria-label="Remove this conversion" title="Remove">×</button>' +
          "</div></div>"
        );
      })
      .join("");

    el("noteCount").textContent = list.length + " of " + ST.LIMITS.conversions + " kept";
  }

  el("saveBtn").addEventListener("click", function () {
    var rate = rateFor(state.from, state.to);
    if (rate === null) {
      ST.toast("No rate available for that pair yet");
      return;
    }

    var entry = {
      ts: Date.now(),
      from: state.from,
      to: state.to,
      amount: amountValue(),
      rate: rate,
      result: amountValue() * rate
    };

    ST.store.set("conversions", [entry].concat(getNotes()).slice(0, ST.LIMITS.conversions));
    renderNotes();
    ST.toast("Noted below");
  });

  el("noteList").addEventListener("click", function (e) {
    var item = e.target.closest(".note-item");
    if (!item) return;
    var index = Array.prototype.indexOf.call(el("noteList").children, item);
    var entry = getNotes()[index];
    if (!entry) return;

    if (e.target.closest("[data-delete]")) {
      var list = getNotes();
      list.splice(index, 1);
      ST.store.set("conversions", list);
      renderNotes();
      return;
    }

    if (e.target.closest("[data-copy]")) {
      ST.copyText(
        money(entry.amount, entry.from) + " = " + money(entry.result, entry.to) +
          " (1 " + entry.from + " = " + plain(entry.rate) + " " + entry.to + ")",
        "Copied"
      );
      return;
    }

    // tapping the row itself brings that conversion back
    state.from = entry.from;
    state.to = entry.to;
    el("from").value = entry.from;
    el("to").value = entry.to;
    el("amount").value = entry.amount;
    remember();
    render();
    ST.toast("Loaded that conversion");
  });

  el("clearNotes").addEventListener("click", function () {
    ST.store.set("conversions", []);
    renderNotes();
    ST.toast("Notes cleared");
  });

  /* ---------------- controls ---------------- */

  function remember() {
    ST.store.set("moneyPair", {
      from: state.from,
      to: state.to,
      amount: el("amount").value
    });
  }

  function fillSelects() {
    var html = CURRENCIES.map(function (c) {
      return '<option value="' + c[0] + '">' + c[0] + " — " + c[1] + "</option>";
    }).join("");
    el("from").innerHTML = html;
    el("to").innerHTML = html;
    el("from").value = state.from;
    el("to").value = state.to;
  }

  el("from").addEventListener("change", function () {
    state.from = el("from").value;
    remember();
    render();
  });

  el("to").addEventListener("change", function () {
    state.to = el("to").value;
    remember();
    render();
  });

  el("amount").addEventListener("input", function () {
    remember();
    render();
  });

  el("swapBtn").addEventListener("click", function () {
    var from = state.from;
    state.from = state.to;
    state.to = from;
    el("from").value = state.from;
    el("to").value = state.to;
    remember();
    render();
  });

  el("copyBtn").addEventListener("click", function () {
    ST.copyText(el("result").textContent, "Copied");
  });

  el("refreshBtn").addEventListener("click", function () {
    refreshRates(true);
  });

  window.addEventListener("online", function () {
    refreshRates(false);
  });

  /* ---------------- start ---------------- */

  el("swapBtn").innerHTML = ST.icon("swap");

  var savedPair = ST.store.get("moneyPair", null);
  if (savedPair && NAMES[savedPair.from] && NAMES[savedPair.to]) {
    state.from = savedPair.from;
    state.to = savedPair.to;
    if (savedPair.amount !== undefined && savedPair.amount !== "") {
      el("amount").value = savedPair.amount;
    }
  }

  var cached = ST.store.get("rates", null);
  var hasCache = cached && cached.rates && typeof cached.rates === "object" &&
    Object.keys(cached.rates).length > 0;

  if (hasCache) {
    state.rates = cached.rates;
    state.ratesTs = cached.ts || 0;
    state.source = "saved";
  }

  fillSelects();
  render();
  updateStatus();
  renderNotes();

  if (!hasCache || Date.now() - state.ratesTs > FRESH_HOURS * 3600 * 1000) {
    refreshRates(false);
  }
})();
