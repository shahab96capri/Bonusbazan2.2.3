# درآمد روزانه (Bonus Bazan) v2.2.3

A single-page, offline-capable daily income tracker with a Jalali (Persian) calendar, monthly/yearly reports, monthly goals, dark mode, themes and CSV export. Data stays in the browser (`localStorage`).

## Run
Serve the folder with any static server (needed for the service worker), e.g. `python3 -m http.server`, or open `index.html` directly (works, minus offline caching).

## Layout
- `index.html` – markup
- `css/styles.css`, `js/app.js` – UI and logic
- `js/jalali.js` – Jalali date helpers (wraps `vendor/jalaali.min.js`)
- `vendor/` – Chart.js, jalaali-js, Font Awesome (solid subset), Vazirmatn font — bundled, no CDN required
- `sw.js`, `manifest.webmanifest`, `icon.svg` – installable PWA / offline support
- `tests/` – `node --test tests/jalali.test.js`
