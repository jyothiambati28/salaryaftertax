// HTML shared by the build (first paint) and the browser (live updates).
import { calculate } from './calc.js';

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
      [0, 12570, '0%', '#b9c2d6'],
      [12570, 50270, '20%', '#a9bbdf'],
      [50270, 125140, '40%', '#5d7bb8'],
      [125140, 160000, '45%', '#2c4a85'],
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
      [0, 12570, '0%', '#b9c2d6'],
      [12570, 16537, '', '#d5def0'],
      [16537, 29526, '', '#bccae6'],
      [29526, 43662, '', '#9fb3d9'],
      [16537, 43662, '20–21%', 'transparent'],
      [43662, 75000, '42%', '#7690c6'],
      [75000, 125140, '45%', '#4c69a8'],
      [125140, 150000, '48%', '#2c4a85'],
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
      [0, 12570, '0%', '#b9c2d6'],
      [12570, 50270, '8%', '#a8601f'],
      [50270, 80000, '2%', '#ecc9a3'],
    ],
    [12570, 50270],
    'The rate drops above £50,270, just as income tax goes up.',
  ],
  [
    'The £100k tax trap',
    '62p of each £1',
    85000,
    140000,
    [[100000, 125140, 'Tax-free pay shrinks', '#e06a62']],
    [100000, 125140],
    'You lose £1 of tax-free pay for every £2 you earn above £100,000.',
  ],
  [
    'Pay that counts for pension',
    'common rule',
    0,
    65000,
    [[6240, 50270, 'This part counts', '#64748b']],
    [6240, 50270],
    'So 5% on your payslip may be less than 5% of your full pay.',
  ],
  [
    'Student loan starts',
    '9% above it',
    24500,
    34500,
    [[25000, 34500, '', '#cfc3f1']],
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
    return `<div class="sc"><div class="top">${n}<span>${u}</span></div><div class="tr"><div class="ln">${bands.map((z) => `<i style="left:${x(z[0])}%;width:${x(z[1]) - x(z[0])}%;background:${z[3]}"></i>`).join('')}${L ? L.map((l) => `<i style="left:calc(${x(l[0])}% - 2px);width:4px;background:#5b3cbc"></i>`).join('') : ''}</div>${bands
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
