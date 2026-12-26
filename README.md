# Salary after tax (Astro)

UK take-home pay calculator. A static site: no server code and no outside requests.

- `npm install`, then `npm run dev` and open http://localhost:4321
- `npm run build` writes the finished site to `dist/`
- `npm test` checks the tax sums

## Going live

Live test site: https://salary-after-tax-mu.vercel.app

Every push to `main` goes live on Vercel by itself. The tax tests run first, and a failed test stops the update.

## Where things are

- `src/lib/rates.js`: every tax rate. Change rates only here.
- `src/lib/calc.js`: the sums. No page code.
- `src/components/`: one file for each card.
- `src/scripts/`: `tool.js` runs the calculator, `cards.js` updates the other cards.

## Before launch

- Check `rates.js` and the tax code advice on GOV.UK. The 2027/28 figures are provisional.
- Add About, Contact and Privacy pages, and a sitemap.
- In `src/layouts/Layout.astro`, set `live = true`. Until then search engines are told not to list the site.
