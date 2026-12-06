# Alice's Day

A small, mobile-first planner for life with a new baby. No account, backend or installation required.

## Run
Enable GitHub Pages in **Settings → Pages → Deploy from a branch → main → / (root)**. Open the published site in your phone browser; use Add to Home Screen to keep it handy.

## Maintain
- `index.html`: app shell and navigation.
- `styles.css`: layout, colours and typography.
- `store.js`: local data, date helpers and backup validation.
- `app.js`: screens and editing interactions.
- `sw.js`, `manifest.webmanifest`, `icon.svg`: offline/home-screen support. Increment the cache version in `sw.js` when changing assets.

No build step or external libraries. Keep asset paths relative for GitHub Pages. Data stays in the browser, not the repository; export backups regularly from Settings. The planner is a record-keeping tool, not medical guidance.
