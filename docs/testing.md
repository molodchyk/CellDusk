# Verifying CellDusk

Run `npm ci --ignore-scripts`, `npm run package` and `npx playwright install chromium`. The browser tests use the locked Playwright version with Chromium in headless mode. The toolbar check requires a Chromium release with the action popup API enabled. The tests launch isolated profiles and never reuse a personal Chrome profile.

| Command | Scope |
| --- | --- |
| npm test | Color math, storage recovery, normalization, last view, multiple writers and mode precedence. |
| npm run test:browser | Local fixtures, delegated frame, negative host cases, simulated typing and selection, unchanged canvas, original print, forced colors, failure and retry. |
| npm run test:toolbar | Mouse, Space, Enter and close during comparison on the native toolbar popup with two workbook tabs. |
| npm run test:accessibility | Automated axe checks and keyboard focus in eight popup states. |
| npm run test:locales | Names and copy as loaded by Chrome, native actions and three widths for each locale. |
| npm run test:reopen | Save, close the entire browser, reopen the same test profile and verify the preferences. |
| npm run test:demo | Offline HTML at six widths, no network requests, concurrent edits and recovery across a full browser restart. |
| npm run test:live | Optional network check of Microsoft’s public Financial Sample in both the standalone and embedded Office viewer. |
| npm run test:selection | Optional network check of the public Projects workbook. Compares pointer and keyboard selection with a clean browser and uses the actual toolbar popup to change modes. |
| npm run test:feedback | Optional actual removal of a disposable development installation. Verifies the production route with all outgoing writes blocked. No test response is sent. |

Each suite writes results to `output/browser` unless `CELLDUSK_OUTPUT` selects a different path. Set `CELLDUSK_EXTENSION` to an extracted release to test it directly. The restart tests create new temporary profile directories for inspection. Live checks can fail if the public workbook is unavailable or hosted differently. A signed-in editor is a separate manual check. Use only a disposable workbook and verify typing, selection, formula entry and printing.

## Fixtures

The example workbook is a tiny, fictional schedule. It contains no personal records, macros, web queries or external references. The totals are 100 hours planned, 71 logged and 29 left. It can be regenerated with Python and XlsxWriter by running `python scripts/workbook.py`. The HTML preview and workbook are separate from the Chrome ZIP.

The browser test fixtures use intercepted Office-style URLs and a small canvas. They exercise the extension without requesting a private file. The signed-out network checks visit the actual Microsoft viewer and compare the rendered area inside a real Excel frame. Only browser test code examines screenshots or the test canvas.

The selection test runs at 1280 × 800 in English. It follows D6 → E6 → F6 → F7 → G7 → G11 → D6 in the read-only example. It checks Excel’s name box, the selected area after each step and the final return to D6. The test deliberately uses the toolbar popup for changes. Opening popup.html as a full browser tab can move focus away from the workbook. If Microsoft changes its layout, check the clean run and captured images before interpreting a failure.

## Listing media

`npm run media` opens our own public sample in Microsoft’s viewer. The captured workbook and popup are two separate browser surfaces. The script places a higher-resolution capture of the real popup over the real workbook in each matching mode. The fifth image shows the workbook by itself. After capturing the sheets once, run `npm run media -- --offline` to reuse them. The text-free promotional tiles use original generated artwork from `assets/celldusk-marquee.png`.

`npm run check:listing` checks the nine descriptions, localized captures, shared workbook-only image, promo tiles, icon, privacy fields and review guide. The store listing, tests, release artwork and example files are outside the Chrome package.
