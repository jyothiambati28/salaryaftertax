import test from 'node:test';
import assert from 'node:assert';
import * as C from '../src/lib/calc.js';
import { tableRows, pounds, pay, working } from '../src/lib/views.js';
const near = (a, b, d = 0.02) => assert.ok(Math.abs(a - b) <= d, `${a} should be ${b}`);
const run = (o) => C.calculate(o);

// Expected values below are worked out by hand from the published bands.
test('£50,000 in England: tax 7,486, NI 2,994.40, about £3,293 a month', () => {
  const r = run({ gross: 50000 });
  near(r.tax, 7486);
  near(r.ni, 2994.4);
  near(r.net / 12, 3293.3);
});
test('nothing is taken at the allowance', () => {
  near(run({ gross: 12570 }).net, 12570);
});
test('£60,000 crosses into higher rate', () => {
  const r = run({ gross: 60000 });
  near(r.tax, 7540 + 9730 * 0.4);
  near(r.ni, 3016 + 9730 * 0.02);
});
test('£125,140 has no allowance', () => {
  const r = run({ gross: 125140 });
  near(r.allowance, 0);
  near(r.tax, 7540 + 87440 * 0.4);
});
test('£150,000 pays additional rate', () =>
  near(run({ gross: 150000 }).tax, 7540 + 87440 * 0.4 + 24860 * 0.45));
test('£100k band costs 62%, normal bands 28% and 42%', () => {
  near(C.marginal({ gross: 110000 }), 0.62, 1e-6);
  near(C.marginal({ gross: 30000 }), 0.28, 1e-6);
  near(C.marginal({ gross: 70000 }), 0.42, 1e-6);
});
test('pension moves the £100k band', () => {
  const plain = C.taperBand({ ...C.DEFAULTS }),
    ten = C.taperBand({ ...C.DEFAULTS, pensionType: 'sacrifice', pensionPct: 10 });
  near(plain[0], 100000, 1);
  near(plain[1], 125140, 1);
  near(ten[0], 100000 / 0.9, 1);
});
test('Scotland £50,000', () => {
  const t = 3967 * 0.19 + (16956 - 3967) * 0.2 + (31092 - 16956) * 0.21 + (37430 - 31092) * 0.42;
  near(run({ gross: 50000, region: 'scotland' }).tax, t);
});
test('Scotland taper band costs 69.5%', () =>
  near(C.marginal({ gross: 110000, region: 'scotland' }), 0.695, 1e-6));
test('the three pension types differ the right way', () => {
  const o = { gross: 40000, pensionPct: 5 };
  const s = run({ ...o, pensionType: 'sacrifice' }),
    n = run({ ...o, pensionType: 'netpay' }),
    r = run({ ...o, pensionType: 'relief' });
  near(s.tax, (38000 - 12570) * 0.2);
  near(s.ni, (38000 - 12570) * 0.08);
  near(n.tax, s.tax);
  near(n.ni, (40000 - 12570) * 0.08);
  near(r.tax, (40000 - 12570) * 0.2);
  near(r.pension, 1600);
  near(n.net, r.net);
  assert.ok(s.net > n.net); // basic rate: net pay and relief at source end up equal
});
test('relief at source: higher-rate payer can claim another 20%', () => {
  near(run({ gross: 80000, pensionType: 'relief', pensionPct: 5 }).claimable, 4000 * 0.2);
});
test('qualifying earnings base', () =>
  near(
    run({ gross: 60000, pensionType: 'netpay', pensionPct: 5, pensionBase: 'qualifying' }).contribution,
    44030 * 0.05,
  ));
test('student loans', () => {
  near(run({ gross: 35000, loan: '2' }).loan, 5615 * 0.09);
  near(run({ gross: 35000, loan: '2', postgrad: true }).loan, 5615 * 0.09 + 14000 * 0.06);
});
test('tax codes', () => {
  near(run({ gross: 30000, code: 'BR' }).tax, 6000);
  near(run({ gross: 30000, code: '1257l m1' }).tax, 3486);
  near(run({ gross: 30000, code: 'K100' }).tax, 6200);
  near(run({ gross: 30000, code: '0T' }).tax, 6000);
  near(run({ gross: 30000, code: 'NT' }).tax, 0);
  near(run({ gross: 30000, code: 'SD0' }).tax, 6300);
  assert.equal(run({ gross: 30000, code: 'S1257L' }).region, 'scotland');
  assert.ok(C.parseCode('HELLO').error);
  assert.ok(C.parseCode('S').error);
});
test('net to gross round trip, all regions and pensions', () => {
  for (const region of ['uk', 'scotland'])
    for (const pensionType of ['none', 'sacrifice', 'relief'])
      for (const gross of [9000, 28000, 52000, 112000, 180000]) {
        const o = { region, pensionType, pensionPct: 6, loan: '2' };
        near(C.grossFromNet(run({ ...o, gross }).net, o), gross, 0.05);
      }
});
test('take-home always rises with pay', () => {
  for (const region of ['uk', 'scotland']) {
    let last = -1;
    for (let g = 0; g < 200000; g += 250) {
      const n = run({ gross: g, region, loan: '1', postgrad: true }).net;
      assert.ok(n > last);
      last = n;
    }
  }
});
test('payslip check finds a planted cause', () => {
  const slipOf = (o) => {
    const c = run(o);
    return { net: c.net / 12, tax: c.tax / 12, ni: c.ni / 12, pension: c.pension / 12 };
  };
  const me = { ...C.DEFAULTS, gross: 60000, pensionType: 'sacrifice', pensionPct: 10 };
  for (const [change, key] of [
    [{ pensionType: 'relief' }, 'pension-relief'],
    [{ pensionBase: 'qualifying' }, 'base-qualifying'],
    [{ loan: '2' }, 'loan-2'],
    [{ code: 'BR' }, 'code-BR'],
    [{ region: 'scotland' }, 'region-scotland'],
  ]) {
    assert.equal(C.checkPayslip(slipOf({ ...me, ...change }), me).causes[0].key, key);
  }
  assert.ok(C.checkPayslip(slipOf(me), me).matched);
  const implied = C.checkPayslip(slipOf({ ...me, code: '1100L' }), me).implied;
  assert.ok(Math.abs(parseInt(implied, 10) - 1100) <= 1, implied);
});
test('extra options', () => {
  near(C.toYearly(150, 'day'), 39000);
  const b = run({ gross: 35000 });
  near(run({ gross: 35000, noNi: true }).net - b.net, b.ni);
  near(b.tax - run({ gross: 35000, blind: true }).tax, 650);
  near(run({ gross: 35000, benefits: 1000 }).tax - b.tax, 200);
  near(run({ gross: 35000, benefits: 1000 }).ni, b.ni);
  near(b.net - run({ gross: 35000, deductions: 240 }).net, 240);
  near(run({ gross: 35000, code: '1257L', benefits: 1000, blind: true }).tax, b.tax);
});
test('2027/28 exists and differs only where expected', () => {
  near(run({ gross: 50000, year: '2027/28' }).net, run({ gross: 50000 }).net);
  assert.ok(
    run({ gross: 50000, year: '2027/28', region: 'scotland' }).tax <
      run({ gross: 50000, region: 'scotland' }).tax,
  );
});
test('the pay table shows the same figures as the engine', () => {
  const rows = tableRows(12, null);
  for (const gross of [20000, 35000, 100000]) assert.ok(rows.includes(pounds(pay(gross).net / 12)));
  assert.ok(rows.includes('£2,393'));
});

test('tax steps add up to the same tax and NI as the calculator', () => {
  const K = [
    {}, { region: 'scotland' }, { code: 'BR' }, { code: 'K100' }, { code: 'K9999' }, { code: '0T' }, { code: 'S1257L' }, { code: 'NT' },
    { pensionType: 'sacrifice', pensionPct: 10 }, { pensionType: 'netpay', pensionPct: 8 }, { pensionType: 'relief', pensionPct: 5 },
    { benefits: 4000 }, { blind: true }, { noNi: true }, { year: '2027/28', region: 'scotland' },
  ];
  for (const o of K)
    for (const gross of [0, 9000, 20000, 50270, 62000, 110000, 125140, 200000]) {
      const r = run({ ...o, gross }),
        t = C.taxSteps({ ...o, gross }),
        sum = (a) => a.reduce((s, x) => s + x.tax, 0);
      if (!t.capped) near(sum(t.tax), r.tax);
      near(sum(t.ni), r.ni);
      near(t.tax.reduce((s, x) => s + x.amount, 0), t.taxable);
    }
});
test('tax steps for £35,000: 20% of £22,430 and 8% of £22,430', () => {
  const t = C.taxSteps({ gross: 35000 });
  near(t.taxable, 22430);
  assert.deepEqual([t.tax.length, t.tax[0].rate, t.ni[0].rate], [1, 0.2, 0.08]);
  near(t.taxTotal, 4486);
});

test('each "How?" sum adds up to the amount taken off', () => {
  const K = [
    {}, { region: 'scotland' }, { code: 'BR' }, { code: 'K100' }, { code: 'NT' }, { noNi: true }, { benefits: 4000 }, { blind: true },
    { loan: '2' }, { loan: '1', postgrad: true }, { postgrad: true }, { year: '2027/28', loan: '5' },
    ...['sacrifice', 'netpay', 'relief'].flatMap((pensionType) =>
      ['all', 'qualifying'].map((pensionBase) => ({ pensionType, pensionPct: 5, pensionBase, loan: '2' })),
    ),
  ];
  const sum = (rows, keep) => rows.filter((x) => !x[3] && keep(x[0])).reduce((a, x) => a + x[1], 0);
  for (const k of K)
    for (const gross of [0, 5000, 9000, 35000, 60000, 110000, 200000]) {
      const o = { ...C.DEFAULTS, ...k, gross },
        r = C.calculate(o),
        w = working(o),
        times = (x) => x.includes('×');
      if (!C.taxSteps(o).capped) near(sum(w.tax, times), r.tax);
      near(sum(w.ni, times), r.ni);
      near(sum(w.loan, times), r.loan);
      if (r.pension) near(sum(w.pension, (x) => times(x) || x.includes('relief')), r.pension);
      for (const [key, v] of [['tax', r.tax], ['ni', r.ni], ['loan', r.loan]]) near(w[key].at(-1)[1], v);
    }
});
