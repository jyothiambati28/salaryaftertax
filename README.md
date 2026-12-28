# Salary after tax (Astro)

UK take-home pay calculator. A static site: no server code and no outside requests.

- `npm install`, then `npm run dev` and open http://localhost:4321
- `npm run build` writes the finished site to `dist/`
- `npm test` checks the tax sums

## Going live

Live test site: https://salaryaftertax-rho.vercel.app

Every push to `main` goes live on Vercel by itself. The tax tests run first, and a failed test stops the update.

## Where things are

- `src/lib/rates.js`: every tax rate. Change rates only here.
- `src/lib/calc.js`: the sums. No page code.
- `src/components/`: one file for each card.
- `src/styles/global.css`: colours are named at the top, for light and dark. Use the names, never a hex code, or dark mode breaks.
- `src/pages/about.astro` and `privacy.astro`. Update Privacy before adding analytics or ads.
- `src/data/site.js`: the public contact email. The Contact us link shows once it is filled in.
- `src/scripts/`: `tool.js` runs the calculator, `cards.js` updates the other cards.

## Before launch

- 2026/27 income tax, National Insurance, Scottish tax, student loan, pension and Blind Person's Allowance figures in `rates.js` were checked on GOV.UK on 28 December 2026. The 2027/28 figures are provisional.
- Add a contact email and a sitemap.
- In `src/layouts/Layout.astro`, set `live = true`. Until then search engines are told not to list the site.
