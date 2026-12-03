/* Time page — your clock, a 24h ↔ 12h converter, saved places with custom
   names and offsets, and a little map showing where each place is.
   All maths is done with Intl, so daylight saving comes from the browser. */

(function () {
  "use strict";

  var ST = window.SimpleTools;
  var el = function (id) {
    return document.getElementById(id);
  };

  var LOCAL = (function () {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch (e) {
      return "UTC";
    }
  })();

  /* rough positions, only used to place dots on the map */
  var CITY_COORDS = {
    UTC: [0, 40],
    "Asia/Kolkata": [88.4, 22.6],
    "Asia/Calcutta": [88.4, 22.6],
    "Asia/Dubai": [55.3, 25.2],
    "Asia/Karachi": [67, 24.9],
    "Asia/Dhaka": [90.4, 23.8],
    "Asia/Kathmandu": [85.3, 27.7],
    "Asia/Colombo": [79.9, 6.9],
    "Asia/Kabul": [69.2, 34.5],
    "Asia/Tehran": [51.4, 35.7],
    "Asia/Riyadh": [46.7, 24.7],
    "Asia/Tokyo": [139.7, 35.7],
    "Asia/Seoul": [127, 37.6],
    "Asia/Shanghai": [121.5, 31.2],
    "Asia/Hong_Kong": [114.2, 22.3],
    "Asia/Singapore": [103.8, 1.4],
    "Asia/Bangkok": [100.5, 13.7],
    "Asia/Jakarta": [106.8, -6.2],
    "Asia/Manila": [121, 14.6],
    "Asia/Taipei": [121.5, 25],
    "Asia/Yangon": [96.2, 16.8],
    "Asia/Novosibirsk": [83, 55],
    "Europe/London": [-0.1, 51.5],
    "Europe/Dublin": [-6.3, 53.3],
    "Europe/Paris": [2.4, 48.9],
    "Europe/Berlin": [13.4, 52.5],
    "Europe/Madrid": [-3.7, 40.4],
    "Europe/Rome": [12.5, 41.9],
    "Europe/Amsterdam": [4.9, 52.4],
    "Europe/Moscow": [37.6, 55.8],
    "Europe/Istanbul": [29, 41],
    "Europe/Lisbon": [-9.1, 38.7],
    "Europe/Warsaw": [21, 52.2],
    "Europe/Athens": [23.7, 38],
    "America/New_York": [-74, 40.7],
    "America/Toronto": [-79.4, 43.7],
    "America/Chicago": [-87.6, 41.9],
    "America/Denver": [-105, 39.7],
    "America/Phoenix": [-112, 33.4],
    "America/Los_Angeles": [-118.2, 34],
    "America/Vancouver": [-123.1, 49.3],
    "America/Mexico_City": [-99.1, 19.4],
    "America/Bogota": [-74.1, 4.7],
    "America/Lima": [-77, -12],
    "America/Santiago": [-70.7, -33.4],
    "America/Sao_Paulo": [-46.6, -23.5],
    "America/Argentina/Buenos_Aires": [-58.4, -34.6],
    "Africa/Cairo": [31.2, 30],
    "Africa/Lagos": [3.4, 6.5],
    "Africa/Nairobi": [36.8, -1.3],
    "Africa/Johannesburg": [28, -26.2],
    "Asia/Jerusalem": [35.2, 31.8],
    "Australia/Perth": [115.9, -31.9],
    "Australia/Adelaide": [138.6, -34.9],
    "Australia/Brisbane": [153, -27.5],
    "Australia/Sydney": [151.2, -33.9],
    "Australia/Melbourne": [145, -37.8],
    "Pacific/Auckland": [174.8, -36.9],
    "Pacific/Honolulu": [-157.9, 21.3],
    "Pacific/Fiji": [178.4, -18.1]
  };

  var FALLBACK_ZONES = [
    "UTC", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi",
    "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Mexico_City",
    "America/New_York", "America/Sao_Paulo", "America/Toronto", "Asia/Dubai",
    "Asia/Hong_Kong", "Asia/Jakarta", "Asia/Karachi", "Asia/Kathmandu", "Asia/Kolkata",
    "Asia/Seoul", "Asia/Shanghai", "Asia/Singapore", "Asia/Tokyo", "Australia/Perth",
    "Australia/Sydney", "Europe/Berlin", "Europe/Istanbul", "Europe/London",
    "Europe/Moscow", "Europe/Paris", "Pacific/Auckland"
  ];

  var ALL_ZONES = (function () {
    var list = [];
    try {
      if (typeof Intl.supportedValuesOf === "function") list = Intl.supportedValuesOf("timeZone");
    } catch (e) {
      list = [];
    }
    if (!list.length) list = FALLBACK_ZONES.slice();
    ["UTC", LOCAL].forEach(function (z) {
      if (z && list.indexOf(z) === -1) list.push(z);
    });
    return list;
  })();

  var DEFAULT_ZONES = [
    { kind: "zone", zone: "UTC", name: "UTC" },
    { kind: "zone", zone: "Asia/Kolkata", name: "Kolkata" },
    { kind: "zone", zone: "Europe/London", name: "London" },
    { kind: "zone", zone: "America/New_York", name: "New York" },
    { kind: "zone", zone: "Asia/Tokyo", name: "Tokyo" }
  ];

  /* ---------------- small helpers ---------------- */

  function pad2(n) {
    return ST.pad2(n);
  }

  var NICE_NAME = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Rangoon: "Yangon" };

  function cityOf(zone) {
    if (zone === "UTC" || zone === "Etc/UTC") return "UTC";
    var city = zone.split("/").pop().replace(/_/g, " ");
    return NICE_NAME[city] || city;
  }

  function offsetLabel(minutes) {
    var sign = minutes < 0 ? "−" : "+";
    var abs = Math.abs(minutes);
    return "UTC " + sign + pad2(Math.floor(abs / 60)) + ":" + pad2(abs % 60);
  }

  function clockText(hour, minute, use12) {
    if (!use12) return pad2(hour) + ":" + pad2(minute);
    var suffix = hour < 12 ? "AM" : "PM";
    var h12 = hour % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + pad2(minute) + " " + suffix;
  }

  function differenceText(minutes) {
    if (!minutes) return "same time as you";
    var sign = minutes < 0 ? "−" : "+";
    var abs = Math.abs(minutes);
    var hours = Math.floor(abs / 60);
    var mins = abs % 60;
    if (!hours) return sign + mins + " min from you";
    if (!mins) return sign + hours + " h from you";
    return sign + hours + " h " + mins + " min from you";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- time zone maths ---------------- */

  function offsetMinutes(timeZone, date) {
    try {
      var dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: timeZone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
      var parts = {};
      dtf.formatToParts(date).forEach(function (p) {
        parts[p.type] = p.value;
      });
      var hour = parts.hour === "24" ? "00" : parts.hour;
      var asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +hour, +parts.minute, +parts.second);
      return Math.round((asUTC - date.getTime()) / 60000);
    } catch (e) {
      return 0;
    }
  }

  /** Wall clock of `entry` at `instant`: {hour, minute, dayKey, offset} */
  function wallClock(entry, instant) {
    if (entry.kind === "offset") {
      var shifted = new Date(instant.getTime() + entry.offset * 60000);
      return {
        hour: shifted.getUTCHours(),
        minute: shifted.getUTCMinutes(),
        dayKey: shifted.toISOString().slice(0, 10),
        offset: entry.offset
      };
    }

    var parts = {};
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: entry.zone,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      })
        .formatToParts(instant)
        .forEach(function (p) {
          parts[p.type] = p.value;
        });
    } catch (e) {
      parts = { year: "1970", month: "01", day: "01", hour: "00", minute: "00" };
    }

    var hour = parts.hour === "24" ? "00" : parts.hour;
    return {
      hour: +hour,
      minute: +parts.minute,
      dayKey: parts.year + "-" + parts.month + "-" + parts.day,
      offset: offsetMinutes(entry.zone, instant)
    };
  }

  function dayKeyOf(instant, timeZone) {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(instant);
    } catch (e) {
      return "";
    }
  }

  function dateIn(instant, timeZone) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        timeZone: timeZone,
        weekday: "short",
        day: "numeric",
        month: "short"
      }).format(instant);
    } catch (e) {
      return "";
    }
  }

  function wallToInstant(y, mo, d, h, mi, timeZone) {
    var guess = Date.UTC(y, mo - 1, d, h, mi, 0);
    var first = offsetMinutes(timeZone, new Date(guess));
    var ts = guess - first * 60000;
    var second = offsetMinutes(timeZone, new Date(ts));
    if (second !== first) ts = guess - second * 60000;
    return new Date(ts);
  }

  /* ---------------- state ---------------- */

  var state = {
    zones: [],
    use12: ST.store.get("use12", false) === true,
    live: true,
    srcZone: ST.store.get("srcZone", LOCAL)
  };

  function isValidEntry(entry) {
    if (!entry || typeof entry !== "object") return false;
    if (entry.kind === "offset") return typeof entry.offset === "number" && isFinite(entry.offset);
    if (entry.kind === "zone") {
      if (typeof entry.zone !== "string") return false;
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: entry.zone }).format(new Date());
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  function cleanEntry(entry) {
    var name = typeof entry.name === "string" && entry.name.trim()
      ? entry.name.trim().slice(0, 24)
      : entry.kind === "offset"
        ? offsetLabel(entry.offset)
        : cityOf(entry.zone);
    return entry.kind === "offset"
      ? { kind: "offset", offset: entry.offset, name: name }
      : { kind: "zone", zone: entry.zone, name: name };
  }

  function loadZones() {
    var saved = ST.store.get("zonesV2", null);
    if (Array.isArray(saved)) {
      var clean = saved.filter(isValidEntry).map(cleanEntry).slice(0, ST.LIMITS.zones);
      if (clean.length) return clean;
    }
    var old = ST.store.get("zones", null);
    if (Array.isArray(old) && old.length) {
      return old
        .filter(function (z) {
          return typeof z === "string" && isValidEntry({ kind: "zone", zone: z, name: z });
        })
        .map(function (z) {
          return cleanEntry({ kind: "zone", zone: z, name: cityOf(z) });
        })
        .slice(0, ST.LIMITS.zones);
    }
    return DEFAULT_ZONES.map(cleanEntry);
  }

  function saveZones() {
    ST.store.set("zonesV2", state.zones);
  }

  state.zones = loadZones();
  if (ALL_ZONES.indexOf(state.srcZone) === -1) state.srcZone = LOCAL;

  /* ---------------- your clock ---------------- */

  function renderLocalClock() {
    var now = new Date();
    var hour = now.getHours();
    var minute = now.getMinutes();
    var second = now.getSeconds();
    var offset = offsetMinutes(LOCAL, now);

    var main = state.use12
      ? clockText(hour, minute, true) + ":" + pad2(second)
      : pad2(hour) + ":" + pad2(minute) + ":" + pad2(second);

    el("localClock").textContent = main;
    el("localZone").textContent = cityOf(LOCAL) + " · this is your device's time zone";
    el("localZone").title = LOCAL;
    el("localOffset").innerHTML = "You are at <strong>" + offsetLabel(offset) + "</strong>";
    el("localDate").textContent = dateIn(now, LOCAL);
    el("localOther").innerHTML = "Also <strong>" +
      clockText(hour, minute, !state.use12) +
      "</strong> in " + (state.use12 ? "24-hour" : "12-hour") + " time";
  }

  /* ---------------- the places list + map ---------------- */

  function sourceInstant() {
    if (state.live) return new Date();
    var dv = el("srcDate").value;
    var tv = el("srcTime").value;
    if (!dv || !tv) return new Date();
    var dp = dv.split("-").map(Number);
    var tp = tv.split(":").map(Number);
    return wallToInstant(dp[0], dp[1], dp[2], tp[0], tp[1], state.srcZone);
  }

  function markerPoint(entry, instant) {
    var lonLat = entry.kind === "zone" && CITY_COORDS[entry.zone] ? CITY_COORDS[entry.zone] : null;
    if (!lonLat) {
      var offset = entry.kind === "offset" ? entry.offset : offsetMinutes(entry.zone, instant);
      var lon = (offset / 60) * 15;
      lonLat = [Math.max(-178, Math.min(178, lon)), 18];
    }
    return {
      x: ((lonLat[0] + 180) / 360) * 1000,
      y: ((90 - lonLat[1]) / 180) * 500
    };
  }

  function renderMap(instant) {
    var nodes = el("mapMarkers");
    if (!nodes) return;

    var html = "";

    // you
    var you = markerPoint({ kind: "zone", zone: LOCAL }, instant);
    html +=
      '<g class="pin you"><circle class="ring" cx="' + you.x + '" cy="' + you.y + '" r="11"/>' +
      '<circle cx="' + you.x + '" cy="' + you.y + '" r="5"/></g>';

    state.zones.forEach(function (entry, index) {
      var point = markerPoint(entry, instant);
      var label = escapeHtml(entry.name);
      var anchor = point.x < 90 ? "start" : point.x > 910 ? "end" : "middle";
      var dx = anchor === "start" ? 9 : anchor === "end" ? -9 : 0;
      var dy = index % 2 === 0 ? -11 : 20;
      html +=
        '<g class="pin"><circle cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) +
        '" r="5.5"/><text x="' + (point.x + dx).toFixed(1) + '" y="' + (point.y + dy).toFixed(1) +
        '" text-anchor="' + anchor + '">' + label + "</text></g>";
    });

    nodes.innerHTML = html;
  }

  function buildRows(instant) {
    var yourKey = dayKeyOf(instant, LOCAL);
    var yourOffset = offsetMinutes(LOCAL, instant);

    el("zoneList").innerHTML = state.zones
      .map(function (entry, index) {
        var wall = wallClock(entry, instant);
        var dayNote = "same day";
        if (wall.dayKey !== yourKey) {
          var diff = Math.round((Date.parse(wall.dayKey) - Date.parse(yourKey)) / 86400000);
          dayNote = (diff > 0 ? "+" + diff : diff) + " day";
        }
        var where = entry.kind === "offset" ? "Custom offset" : entry.zone.replace(/_/g, " ");
        return (
          '<div class="zone-row" data-index="' + index + '">' +
          '<div><div class="z-name">' + escapeHtml(entry.name) +
          ' <span class="z-tag">' + offsetLabel(wall.offset) + "</span></div>" +
          '<div class="z-sub">' + escapeHtml(where) + " · " +
          differenceText(wall.offset - yourOffset) + "</div></div>" +
          '<div><div class="z-time">' + clockText(wall.hour, wall.minute, state.use12) + "</div>" +
          '<div class="z-day">' + dayNote + "</div></div>" +
          '<button class="icon-btn" type="button" data-remove="' + index +
          '" aria-label="Remove ' + escapeHtml(entry.name) + '">×</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function updatePlaces() {
    var instant = sourceInstant();
    buildRows(instant);
    renderMap(instant);
    renderSourceStatus();
  }

  /* ---------------- adding places ---------------- */

  var addMode = "offset";

  function parseOffset(text) {
    var t = String(text)
      .trim()
      .replace(/[−–—]/g, "-")
      .replace(/^utc\s*/i, "")
      .replace(/\s+/g, "");
    if (!t) return null;
    if (!/^[+-]?/.test(t)) return null;
    var match = /^([+-])?(\d{1,2})(?::?(\d{2}))?$/.exec(t);
    if (!match) return null;
    var sign = match[1] === "-" ? -1 : 1;
    var hours = parseInt(match[2], 10);
    var minutes = match[3] ? parseInt(match[3], 10) : 0;
    if (hours > 14 || minutes > 59) return null;
    return sign * (hours * 60 + minutes);
  }

  function addEntry(entry) {
    if (state.zones.length >= ST.LIMITS.zones) {
      ST.toast("Keep up to " + ST.LIMITS.zones + " places — remove one first");
      return false;
    }
    state.zones.push(cleanEntry(entry));
    saveZones();
    updatePlaces();
    return true;
  }

  el("addMode").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-mode]");
    if (!btn) return;
    addMode = btn.getAttribute("data-mode");
    el("addMode").querySelectorAll("[data-mode]").forEach(function (b) {
      b.setAttribute("aria-selected", String(b === btn));
    });
    el("addOffset").hidden = addMode !== "offset";
    el("addCity").hidden = addMode !== "city";
  });

  function addByOffset() {
    var offset = parseOffset(el("zoneOffset").value);
    if (offset === null) {
      ST.toast("Type an offset like +05:30 or −1:00");
      el("zoneOffset").focus();
      return;
    }
    var name = el("zoneName").value.trim() || offsetLabel(offset);
    if (addEntry({ kind: "offset", offset: offset, name: name })) {
      el("zoneOffset").value = "";
      el("zoneName").value = "";
      ST.toast("Added " + name + " · " + offsetLabel(offset));
    }
  }

  function addByCity() {
    var zone = el("cityZone").value;
    if (!zone) return;
    var name = el("zoneName2").value.trim() || cityOf(zone);
    if (addEntry({ kind: "zone", zone: zone, name: name })) {
      el("zoneName2").value = "";
      ST.toast("Added " + name);
    }
  }

  el("addOffsetBtn").addEventListener("click", addByOffset);
  el("addCityBtn").addEventListener("click", addByCity);
  el("zoneOffset").addEventListener("keydown", function (e) {
    if (e.key === "Enter") addByOffset();
  });
  el("zoneName").addEventListener("keydown", function (e) {
    if (e.key === "Enter") addByOffset();
  });

  el("zoneList").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove]");
    if (!btn) return;
    var index = parseInt(btn.getAttribute("data-remove"), 10);
    var removed = state.zones[index];
    state.zones.splice(index, 1);
    saveZones();
    updatePlaces();
    if (removed) ST.toast("Removed " + removed.name);
  });

  function fillZoneSelect(select) {
    select.innerHTML = ALL_ZONES.map(function (z) {
      return '<option value="' + z + '">' + z.replace(/_/g, " ") + "</option>";
    }).join("");
  }

  /* ---------------- converter ---------------- */

  var WORDS = [
    "twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven"
  ];

  function dayPart(hour24) {
    if (hour24 < 5) return "at night";
    if (hour24 < 12) return "in the morning";
    if (hour24 < 17) return "in the afternoon";
    if (hour24 < 21) return "in the evening";
    return "at night";
  }

  function friendly(hour24, minute) {
    if (hour24 === 12 && minute === 0) return "noon";
    if (hour24 === 0 && minute === 0) return "midnight";
    var h12 = hour24 % 12;
    if (h12 === 0) h12 = 12;
    var nextWord = WORDS[(h12 % 12) + 1];
    var phrase;
    if (minute === 0) phrase = WORDS[h12] + " o'clock";
    else if (minute === 15) phrase = "quarter past " + WORDS[h12];
    else if (minute === 30) phrase = "half past " + WORDS[h12];
    else if (minute === 45) phrase = "quarter to " + nextWord;
    else if (minute < 30) phrase = WORDS[h12] + " " + minute;
    else phrase = 60 - minute + " to " + nextWord;
    return phrase + " " + dayPart(hour24);
  }

  function render24to12() {
    var value = el("in24").value || "00:00";
    var bits = value.split(":");
    var h = parseInt(bits[0], 10) || 0;
    var m = parseInt(bits[1], 10) || 0;

    el("out12").textContent = clockText(h, m, true);
    el("out12note").textContent = "written as " + pad2(h) + ":" + pad2(m) + " in 24-hour time";
    el("friendly12").textContent = "In words: " + friendly(h, m) + ".";
  }

  var ampmValue = "AM";

  function render12to24() {
    var hour = parseInt(el("inHour").value, 10) || 12;
    var minute = parseInt(el("inMin").value, 10);
    if (isNaN(minute) || minute < 0) minute = 0;
    if (minute > 59) minute = 59;
    el("inMin").value = minute;

    var h24 = hour % 12;
    if (ampmValue === "PM") h24 += 12;

    el("out24").textContent = pad2(h24) + ":" + pad2(minute);
    el("out24note").textContent = "that is " + hour + ":" + pad2(minute) + " " + ampmValue +
      " · " + friendly(h24, minute);
  }

  /* ---------------- a particular time ---------------- */

  function syncSourceInputs(instant) {
    if (!state.live) return;
    var key = dayKeyOf(instant, state.srcZone);
    var time = new Intl.DateTimeFormat("en-GB", {
      timeZone: state.srcZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(instant);
    if (el("srcDate").value !== key) el("srcDate").value = key;
    if (el("srcTime").value !== time) el("srcTime").value = time;
  }

  function renderSourceStatus() {
    var node = el("srcStatus");
    if (!node) return;
    if (state.live) {
      node.textContent = "Following the clock in " + state.srcZone.replace(/_/g, " ") + ".";
    } else {
      node.textContent = "Showing " + el("srcTime").value + " on " + el("srcDate").value +
        " in " + state.srcZone.replace(/_/g, " ") + ". Press Now to follow the clock again.";
    }
  }

  /* ---------------- wiring ---------------- */

  function setFormat(use12) {
    state.use12 = use12;
    ST.store.set("use12", use12);
    el("fmt12").setAttribute("aria-selected", String(use12));
    el("fmt24").setAttribute("aria-selected", String(!use12));
    renderLocalClock();
    updatePlaces();
  }

  el("fmt12").addEventListener("click", function () {
    setFormat(true);
  });
  el("fmt24").addEventListener("click", function () {
    setFormat(false);
  });

  el("in24").addEventListener("input", render24to12);
  el("nowBtn").addEventListener("click", function () {
    var now = new Date();
    el("in24").value = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
    render24to12();
  });
  el("copy12").addEventListener("click", function () {
    ST.copyText(el("out12").textContent, "Copied");
  });

  el("tab24to12").addEventListener("click", function () {
    el("tab24to12").setAttribute("aria-selected", "true");
    el("tab12to24").setAttribute("aria-selected", "false");
    el("panel24to12").hidden = false;
    el("panel12to24").hidden = true;
  });
  el("tab12to24").addEventListener("click", function () {
    el("tab24to12").setAttribute("aria-selected", "false");
    el("tab12to24").setAttribute("aria-selected", "true");
    el("panel24to12").hidden = true;
    el("panel12to24").hidden = false;
  });

  el("ampm").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-ampm]");
    if (!btn) return;
    ampmValue = btn.getAttribute("data-ampm");
    el("ampm").querySelectorAll("[data-ampm]").forEach(function (b) {
      b.setAttribute("aria-selected", String(b === btn));
    });
    render12to24();
  });

  el("inMin").addEventListener("input", render12to24);
  el("inHour").addEventListener("change", render12to24);

  el("srcZone").addEventListener("change", function () {
    state.srcZone = el("srcZone").value;
    ST.store.set("srcZone", state.srcZone);
    state.live = true;
    var instant = new Date();
    syncSourceInputs(instant);
    updatePlaces();
  });

  ["srcDate", "srcTime"].forEach(function (id) {
    el(id).addEventListener("input", function () {
      state.live = false;
      updatePlaces();
    });
  });

  el("srcNow").addEventListener("click", function () {
    state.live = true;
    syncSourceInputs(new Date());
    updatePlaces();
  });

  /* ---------------- start ---------------- */

  fillZoneSelect(el("cityZone"));
  fillZoneSelect(el("srcZone"));
  el("cityZone").value = "Asia/Tokyo";
  el("srcZone").value = state.srcZone;

  for (var i = 1; i <= 12; i++) {
    var opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = String(i);
    el("inHour").appendChild(opt);
  }
  el("inHour").value = "11";

  setFormat(state.use12);
  render24to12();
  render12to24();
  syncSourceInputs(new Date());
  updatePlaces();

  setInterval(function () {
    renderLocalClock();
    if (state.live) {
      var instant = new Date();
      syncSourceInputs(instant);
      buildRows(instant);
      renderMap(instant);
    }
  }, 1000);
})();
