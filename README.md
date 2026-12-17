# Simple Tools

A small, quiet website for the little tasks of an ordinary day — the date, the time,
a sum, a colour, the price of things. Plain HTML, CSS and JavaScript: no build step,
no framework, no trackers.

Every page is its own HTML file, the header menu links them together, and **all of it
works with no internet** once the page has loaded once.

## Pages

| Page | File | What it does |
| --- | --- | --- |
| Home | `index.html` | Greeting, live clock and **favourite pages at the top**. Star any tool to pin it. |
| Date | `date.html` | Today's day and **month in numbers**, week number, day of the year, a month calendar, and a collapsible list of **all 12 months with their last day** (Feb shows 29 in leap years). |
| Special day | `special.html` | **Is today special?** A built-in list of world days (offline) plus Wikipedia holidays and “on this day” notes (online). Lists the next six world days. |
| Time | `time-zones.html` | **One page for time.** Your own clock at the top, a **24h ↔ 12h converter** (in words too), the clock in every place you add, a **world map** with a dot per place, and a link to Hammer Time. Places can be added **by city or by a ± offset** such as `+5:30`, each with a **name you choose**. |
| Calculator | `calculator.html` | **Standard, scientific and percentage** modes. Percentage mode draws the answer as a **progress bar**. History keeps the last 20 sums. |
| Colours | `colors.html` | Pick a colour and **copy the code** as HEX, RGB, HSL, HSV or CMYK, with shades, a readability check and a saved palette. |
| Shopping | `shopping.html` | Four boxes and two answers: **price, unit, budget, how much you want** → *you need to pay* and *money left*, and under that **how much you can get** with the whole budget. The **currency** follows your country and remembers your last choice. Every change is noted automatically; clearing the history asks first. The two unit pickers always agree — change one and the other follows — and every unit is spelled out (kg (kilogram), lb (pound)…), with the key at the foot of the page. Unit prices and a “which pack is cheaper” comparison sit in a folded **Advanced** panel. |
| Discount | `discount.html` | Printed price and a discount in **percent or money off** → the price you pay, the money you save, and the real discount. Same switchable currency. Saved list of sums. |
| Money | `currency.html` | **Count notes and coins** at the top: presets of notes (10, 50, 100, 500, 200, 20 by default), type how many you have and read the total; counts start at zero every visit, the presets are saved, and each total can be kept in a history. Below it, **any currency to any currency**, with USD, EUR and INR always on screen; rates are fetched once and **saved for offline use**. |

## Offline

A service worker (`sw.js`) caches every page, stylesheet, script and background image
the first time you visit, so afterwards the whole site opens with no connection:

| Page | Offline behaviour |
| --- | --- |
| Home, Date, Time, Calculator, Colours, Shopping, Discount | Fully working |
| Money | Works from the rates saved on your device; a “saved rates” date is shown |
| Special day | The built-in world days, the verdict and “coming up” work; the Wikipedia lists show their offline note |

A small pill in the bottom-left corner says when you are offline. Rates and Wikipedia
requests are never cached by the service worker — only the site's own files are.

## Saved in the browser

Nothing is sent anywhere. These keys are kept in `localStorage`:

| What | Key | Limit |
| --- | --- | --- |
| Favourite pages | `st.favs` | 6 |
| Calculator history | `st.calcHistory` | 20 entries |
| Shopping sums (“noted below”) | `st.shoppingList` | 20 entries |
| Discount sums | `st.discountList` | 20 entries |
| Money conversions | `st.conversions` | 12 entries |
| Saved exchange rates | `st.rates` | 1 set |
| Last money pair | `st.moneyPair` | 1 |
| Button colour (accent) | `st.accent` | 1 |
| Light / dark choice | `st.theme` | 1 |
| Saved colour palette | `st.colors` | 12 |
| Added places (time page) | `st.zonesV2` | 8 |
| Note presets (counting) | `st.notePresets` | 6 presets × 14 notes |
| Preset in use | `st.notePreset` | 1 |
| Saved counts | `st.countHistory` | 20 entries |
| 24h / 12h preference | `st.use12` | 1 |
| Time-zone used for “a particular time” | `st.srcZone` | 1 |
| Chosen currency (shopping, discount) | `st.currency` | 1 |

Because every list has a cap, the saved data stays small. The ⚙ button in the header
changes the button colour and light/dark mode, and can reset all saved data.

## Design

* A slow, crossfading **background photograph**: three `<img>` elements in a fixed
  layer behind the content, each crossfading and gently zooming, under a light veil so
  the cards stay readable.
* Warm, paper-like cards that become dark glass in dark mode. The theme follows the
  device setting until you choose one.
* One accent colour drives every button, chip and highlight.
* The icon is a **spanner on a sage tile** — the same drawing in the browser tab,
  the header chip, the home-screen icon and the manifest — generated as vector plus
  32/180/192/512 px PNGs.
* Everything respects `prefers-reduced-motion` and works down to small phone screens.

## Running it

Any static file server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Serve over `http://localhost` (or HTTPS) so the service worker can install — opening
the files directly with `file://` still works, only offline caching is skipped.

## How some things work

* **The calculator** parses expressions with a small hand-written parser (no `eval`):
  `+ − × ÷ ^`, brackets, `%` (as “divide by 100”), factorial, `sin cos tan log ln √ abs`,
  and the constants `π` and `e`. Trigonometry follows the DEG / RAD button.
* **Time zones** use `Intl.DateTimeFormat`, so offsets (including UTC +05:30 style zones)
  and daylight saving come from the browser's own database.
* **Unit prices** turn everything into a price per gram (1 kg = 1000 g,
  1 lb = 453.59237 g, 1 oz = 28.3495 g), then multiply by the grams you want.
* **Money in words** follows the reader's grouping: the Indian system (thousand,
  lakh, crore) for Indian, Pakistani, Bangladeshi, Nepali and Sri Lankan money or
  devices, and the international system (thousand, million, billion) elsewhere.
  Large amounts show the other grouping as a second note.
* **Exchange rates** come from [open.er-api.com](https://www.exchangerate-api.com) when
  there is a connection, are cached with a timestamp, and fall back to a built-in
  approximate table if the page has never been online.
* **Time zones** use the browser's `Intl` data, so daylight saving is always correct;
  a place added as an offset is simply the UTC time plus that offset.
* **Special days** combine a fixed list of world days with a few calendar rules
  (Mother's Day, Father's Day, Thanksgiving, Easter and others). Wikipedia's
  [On this day API](https://api.wikimedia.org/wiki/Feed_API) adds holidays and history.

## Files

```
index.html  date.html  special.html  time-zones.html
calculator.html  colors.html  shopping.html  discount.html  currency.html
sw.js  manifest.webmanifest
assets/css/style.css
assets/js/common.js        shared: storage, theme, favourites, background, offline badge
assets/js/home.js  date.js  special.js
assets/js/timezones.js  calculator.js  colors.js
assets/js/shopping.js  discount.js  currency.js  notes.js
assets/img/bg-*.jpg        background photographs
assets/img/icon.svg        app icon (a spanner on a sage tile), plus
                           icon-32/192/512.png and apple-touch-icon.png
```

When you change any file, bump `CACHE` in `sw.js` so returning visitors get the new
version instead of the cached one.
