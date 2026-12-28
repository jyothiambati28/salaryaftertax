// HTML shared by the build (first paint) and the browser (live updates).
import { calculate, taxSteps } from './calc.js';
import { RATES } from './rates.js';

export const pounds = (n) => '£' + Math.round(n).toLocaleString('en-GB');
export const pay = (gross, options = {}) => calculate({ ...options, gross });
const G = pounds,
  C = pay;
const bar = (r) =>
  [
    ['net', r.net],
    ['tax', r.tax],
    ['ni', r.ni],
    ['pension', r.pension],
    ['loan', r.loan + r.deductions],
  ]
    .filter((x) => x[1] > 0.5)
    .map(([k, v]) => `<i class="f-${k}" style="flex:${v / r.gross}"></i>`)
    .join('');

const S = [
  [
    'Income tax',
    'England, Wales, NI',
    0,
    160000,
    [
      [0, 12570, '0%', 'var(--bar)'],
      [12570, 50270, '20%', 'var(--t1)'],
      [50270, 125140, '40%', 'var(--t3)'],
      [125140, 160000, '45%', 'var(--tax)'],
    ],
    [12570, 50270, 125140],
    'Each rate applies only to the part of your pay inside its band.',
  ],
  [
    'Scottish income tax',
    '6 rates',
    0,
    150000,
    [
      [0, 12570, '0%', 'var(--bar)'],
      [12570, 16537, '', 'var(--t0)'],
      [16537, 29526, '', 'var(--t1)'],
      [29526, 43662, '', 'var(--t2)'],
      [16537, 43662, '20–21%', 'transparent'],
      [43662, 75000, '42%', 'var(--t3)'],
      [75000, 125140, '45%', 'var(--t4)'],
      [125140, 150000, '48%', 'var(--tax)'],
    ],
    [12570, 43662, 75000, 125140],
    'It starts at 19%. The 42% rate begins earlier than 40% does in England.',
  ],
  [
    'National Insurance',
    'UK wide',
    0,
    80000,
    [
      [0, 12570, '0%', 'var(--bar)'],
      [12570, 50270, '8%', 'var(--ni)'],
      [50270, 80000, '2%', 'var(--ni2)'],
    ],
    [12570, 50270],
    'The rate drops above £50,270, just as income tax goes up.',
  ],
  [
    'Pay above £100,000',
    '62p of each £1',
    85000,
    140000,
    [[100000, 125140, 'Tax-free pay shrinks', 'var(--bad-mark)']],
    [100000, 125140],
    'You lose £1 of tax-free pay for every £2 you earn above £100,000.',
  ],
  [
    'Pay that counts for pension',
    'common rule',
    0,
    65000,
    [[6240, 50270, 'This part counts', 'var(--pension)']],
    [6240, 50270],
    'So 5% on your payslip may be less than 5% of your full pay.',
  ],
  [
    'Student loan starts',
    '9% above it',
    24500,
    34500,
    [[25000, 34500, '', 'var(--loan)']],
    [],
    'You repay 9% of pay above your line. Postgraduate loans take 6% above £21,000.',
  ],
];
// me = the visitor's pay, or null for no dot
export function scales(me) {
  return S.map(([n, u, a, b, bands, tk, p], i) => {
    const x = (v) => ((v - a) / (b - a)) * 100,
      L =
        i === 5
          ? [
              [25000, 'Plan 5'],
              [26900, 'Plan 1'],
              [29385, 'Plan 2'],
              [33795, 'Plan 4'],
            ]
          : 0,
      y = me && me.gross >= a && me.gross <= b;
    return `<div class="sc"><div class="top">${n}<span>${u}</span></div><div class="tr"><div class="ln">${bands.map((z) => `<i style="left:${x(z[0])}%;width:${x(z[1]) - x(z[0])}%;background:${z[3]}"></i>`).join('')}${L ? L.map((l) => `<i style="left:calc(${x(l[0])}% - 2px);width:4px;background:var(--loan)"></i>`).join('') : ''}</div>${bands
      .filter((z) => z[2])
      .map((z) => `<em style="left:${(x(z[0]) + x(z[1])) / 2}%">${z[2]}</em>`)
      .join(
        '',
      )}${L ? L.map((l) => `<em style="left:${x(l[0])}%">${l[1]}</em><u style="left:${x(l[0])}%">£${(l[0] / 1000).toFixed(1).replace('.0', '')}k</u>`).join('') : tk.map((v) => `<u style="left:${x(v)}%">${G(v)}</u>`).join('')}${y ? `<span class="you" style="left:${x(me.gross)}%" title="Your pay"></span>` : ''}</div><p>${p}</p></div>`;
  }).join('');
}

export function tableRows(per, me) {
  const L = [20000, 25000, 30000, 35000, 40000, 50000, 60000, 80000, 100000, 125000],
    n = me ? L.reduce((a, b) => (Math.abs(b - me.gross) < Math.abs(a - me.gross) ? b : a)) : 0;
  return L.map((g) => {
    const a = C(g);
    return `<tr class="${g === n ? 'me' : ''}"><th scope="row">${G(g)}${g === n ? ' <span class="chip ok">Near yours</span>' : ''}</th><td><div class="keep" aria-hidden="true">${bar(a)}</div></td><td>${G(a.net / per)}</td><td>${G(C(g, { region: 'scotland' }).net / per)}</td></tr>`;
  }).join('');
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
