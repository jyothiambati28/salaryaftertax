// HTML shared by the build (first paint) and the browser (live updates).
import { calculate, taxSteps } from './calc.js';
import { RATES } from './rates.js';

export const pounds = (n) => '£' + Math.round(n).toLocaleString('en-GB');
export const pay = (gross, options = {}) => calculate({ ...options, gross });
const G = pounds,
  C = pay;
export function tableRows(per, me) {
  const L = [20000, 25000, 30000, 35000, 40000, 50000, 60000, 80000, 100000],
    n = me ? L.reduce((a, b) => (Math.abs(b - me.gross) < Math.abs(a - me.gross) ? b : a)) : 0;
  return L.map(
    (g) =>
      `<tr class="${g === n ? 'me' : ''}"><th scope="row">${G(g)}</th><td>${G(C(g).net / per)}</td><td>${G(C(g, { region: 'scotland' }).net / per)}</td></tr>`,
  ).join('');
}

// Income tax bands for 2026/27 as one bar, with a mark for the visitor's pay
export const BANDS = {
  uk: [
    [0, 12570, '0%', 'var(--track)'],
    [12570, 50270, '20%', 'var(--t1)'],
    [50270, 125140, '40%', 'var(--t3)'],
    [125140, 160000, '45%', 'var(--tax)'],
  ],
  scotland: [
    [0, 12570, '0%', 'var(--track)'],
    [12570, 16537, '19%', 'var(--t0)'],
    [16537, 29526, '20%', 'var(--t1)'],
    [29526, 43662, '21%', 'var(--t2)'],
    [43662, 75000, '42%', 'var(--t3)'],
    [75000, 125140, '45%', 'var(--t4)'],
    [125140, 160000, '48%', 'var(--tax)'],
  ],
};
export function bandBar(region, gross) {
  const B = BANDS[region],
    top = 160000,
    g = gross == null ? null : Math.min(Math.max(gross, 0), top),
    at = g == null ? null : B.find((b) => g >= b[0] && g < b[1]) || B.at(-1);
  return `<div class="band" role="img" aria-label="Income tax bands${at ? `. Your pay is in the ${at[2]} band` : ''}">${B.map((b) => `<i style="flex:${b[1] - b[0]};background:${b[3]}${b[0] ? '' : ';color:var(--ink)'}">${(b[1] - b[0]) / top > 0.06 ? b[2] : ''}</i>`).join('')}${g == null ? '' : `<b class="you" style="left:${(g / top) * 100}%"></b>`}</div><p>${at ? `Your pay is in the <b>${at[2]}</b> band. ` : ''}Each rate only applies to the part of your pay inside its band.</p>`;
}
export function bandList(region) {
  return `<table class="pt"><tbody>${BANDS[region].map((b, i, A) => `<tr><td>${i === A.length - 1 ? 'Over ' + G(b[0]) : (b[0] ? G(b[0] + 1) : '£0') + ' to ' + G(b[1])}</td><td><b>${b[2]}</b></td></tr>`).join('')}</tbody></table>`;
}

// The sum behind each amount taken off, for a year. Rows are [label, amount, note, isTotal].
const pct = (r) => +(r * 100).toFixed(2) + '%';
export function working(o) {
  const r = calculate(o),
    t = taxSteps(o),
    R = RATES[o.year || '2026/27'],
    q = o.pensionBase === 'qualifying',
    base = q ? Math.max(0, Math.min(r.gross, R.qualifying.to) - R.qualifying.from) : r.gross,
    W = { tax: [], ni: [], pension: [], loan: [] };
  if (t.before > 0.5) W.tax.push(['Your pay', r.gross], ['Pension, taken before tax', -t.before]);
  if (t.benefits > 0.5) W.tax.push(['Taxed benefits', t.benefits, 'Added to the pay that is taxed']);
  if (t.allowance > 0.5) W.tax.push(['Tax-free pay', Math.min(t.allowance, r.taxPay), 'No tax on this part']);
  if (t.allowance < -0.5) W.tax.push(['Added by your K code', -t.allowance, 'This is taxed as well']);
  for (const b of t.tax) W.tax.push([`${G(b.amount)} × ${pct(b.rate)}`, b.tax]);
  W.tax.push(['Income tax a year', r.tax, t.capped ? 'Limited to half of your pay' : '', true]);

  if (o.noNi) W.ni.push(['You ticked that you do not pay it', 0]);
  else {
    if (r.pension && o.pensionType === 'sacrifice')
      W.ni.push(['Your pay after pension', r.niPay, 'Salary sacrifice lowers this too']);
    W.ni.push([`First ${G(Math.min(r.niPay, R.ni.from))}`, 0, 'No National Insurance on this part']);
    for (const b of t.ni) W.ni.push([`${G(b.amount)} × ${pct(b.rate)}`, b.tax]);
  }
  W.ni.push(['National Insurance a year', r.ni, '', true]);

  if (r.pension) {
    if (q) W.pension.push(['Pay that counts', base, `Between ${G(R.qualifying.from)} and ${G(R.qualifying.to)}`]);
    W.pension.push([`${G(base)} × ${o.pensionPct}%`, r.contribution]);
    if (o.pensionType === 'relief')
      W.pension.push(['20% tax relief', r.pension - r.contribution, 'Your pension provider adds this part']);
    W.pension.push(['Pension a year', r.pension, '', true]);
  }
  for (const [on, name, l] of [
    [R.loans[o.loan], 'Plan ' + o.loan, R.loans[o.loan]],
    [o.postgrad, 'Postgraduate', R.postgrad],
  ])
    if (on) {
      const over = Math.max(0, r.niPay - l[0]);
      W.loan.push([`${G(over)} × ${pct(l[1])}`, over * l[1], `${name}: pay above ${G(l[0])}`]);
    }
  W.loan.push(['Student loan a year', r.loan, '', true]);
  return W;
}
