// Every UK rate the calculator uses. Update this file each April; nothing else holds a rate.
// Bands are [top of band in TAXABLE income (after the personal allowance), rate].
const uk = [
  [37700, 0.2],
  [125140, 0.4],
  [Infinity, 0.45],
];
const ni = { from: 12570, to: 50270, main: 0.08, upper: 0.02 };
const qualifying = { from: 6240, to: 50270 };
export const RATES = {
  '2026/27': {
    allowance: 12570,
    blind: 3250,
    taperFrom: 100000,
    uk,
    ni,
    qualifying,
    scotland: [
      [3967, 0.19],
      [16956, 0.2],
      [31092, 0.21],
      [62430, 0.42],
      [125140, 0.45],
      [Infinity, 0.48],
    ],
    loans: { 1: [26900, 0.09], 2: [29385, 0.09], 4: [33795, 0.09], 5: [25000, 0.09] },
    postgrad: [21000, 0.06],
    notes: {},
  },
  '2027/28': {
    allowance: 12570,
    blind: 3370,
    taperFrom: 100000,
    uk,
    ni,
    qualifying,
    scotland: [
      [4106, 0.19],
      [17547, 0.2],
      [31092, 0.21],
      [62430, 0.42],
      [125140, 0.45],
      [Infinity, 0.48],
    ],
    // Plan 4 for 2027/28 was not published on 24 December 2026, so this is the 2026/27 figure.
    loans: { 1: [28005, 0.09], 2: [29385, 0.09], 4: [33795, 0.09], 5: [26025, 0.09] },
    postgrad: [21000, 0.06],
    notes: {
      blind: "The 2027/28 Blind Person's Allowance (£3,370) still needs an official check.",
      scotland: 'Scottish 2027/28 bands are proposed, not yet final.',
      plan4: 'The Plan 4 threshold for 2027/28 is not published yet, so the 2026/27 one is used.',
      plan5: 'The Plan 5 threshold for 2027/28 (£26,025) still needs an official check.',
    },
  },
};
