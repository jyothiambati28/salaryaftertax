// Pure calculation functions. No page code here, so the tests can run it in Node.
import { RATES } from './rates.js';

const PERIODS = { day: 260, year: 1, month: 12, fourweek: 13, week: 52 };

const DEFAULTS = {
  gross: 0,
  year: '2026/27',
  region: 'uk',
  pensionType: 'none',
  pensionPct: 0,
  pensionBase: 'all',
  loan: '0',
  postgrad: false,
  code: '',
  noNi: false,
  blind: false,
  benefits: 0,
  deductions: 0,
};

function toYearly(amount, period, hours) {
  return period === 'hour' ? amount * hours * 52 : amount * PERIODS[period];
}

function bandTax(taxable, bands, extend = 0) {
  let tax = 0,
    from = 0;
  for (const [top, rate] of bands) {
    const to = top + extend;
    if (taxable > from) tax += (Math.min(taxable, to) - from) * rate;
    from = to;
  }
  return tax;
}

// Returns null for a blank code, {error} for one we can't read.
function parseCode(raw) {
  let c = String(raw || '')
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!c) return null;
  const label = c;
  const emergency = /(W1\/M1|W1|M1|X)$/.test(c);
  c = c.replace(/(W1\/M1|W1|M1|X)$/, '');
  if (c === 'NT') return { label, flat: 0, emergency };
  let region = 'uk';
  if (c[0] === 'S') {
    region = 'scotland';
    c = c.slice(1);
  } else if (c[0] === 'C') c = c.slice(1);
  const flat =
    region === 'scotland'
      ? { BR: 0.2, D0: 0.21, D1: 0.42, D2: 0.45, D3: 0.48 }
      : { BR: 0.2, D0: 0.4, D1: 0.45 };
  if (c in flat) return { label, flat: flat[c], region, emergency };
  let m;
  if ((m = c.match(/^K(\d{1,5})$/))) return { label, allowance: -10 * m[1], region, emergency };
  if ((m = c.match(/^(\d{1,5})[LTMN]$/))) return { label, allowance: 10 * m[1], region, emergency };
  return { error: "We can't read that tax code. It should look like 1257L, S1257L, BR or K100." };
}

function calculate(input) {
  const o = { ...DEFAULTS, ...input };
  const r = RATES[o.year];
  const gross = Math.max(0, o.gross);
  const parsed = parseCode(o.code);
  const code = parsed && !parsed.error ? parsed : null;
  const region = code && code.region ? code.region : o.region;
  const bands = r[region];

  const base =
    o.pensionBase === 'qualifying'
      ? Math.max(0, Math.min(gross, r.qualifying.to) - r.qualifying.from)
      : gross;
  const contribution = o.pensionType === 'none' ? 0 : (base * o.pensionPct) / 100;
  const sacrifice = o.pensionType === 'sacrifice' ? contribution : 0;
  const netPay = o.pensionType === 'netpay' ? contribution : 0;
  const relief = o.pensionType === 'relief' ? contribution * 0.8 : 0;

  const niPay = gross - sacrifice;
  // A typed code already has benefits and Blind Person's Allowance built in by HMRC.
  const benefits = code ? 0 : Math.max(0, o.benefits);
  const cashPay = niPay - netPay;
  const taxPay = cashPay + benefits;

  const taper = (income) => Math.max(0, r.allowance - Math.max(0, income - r.taperFrom) / 2);
  // A code the user typed is used as it stands, the way payroll would use it.
  const allowance = code ? (code.allowance ?? 0) : taper(taxPay) + (o.blind ? r.blind : 0);
  let tax;
  if (code && code.flat !== undefined) tax = taxPay * code.flat;
  else tax = bandTax(Math.max(0, taxPay - allowance), bands);
  if (allowance < 0) tax = Math.min(tax, cashPay / 2); // K codes can't take over half of pay

  const n = r.ni;
  const ni = o.noNi
    ? 0
    : Math.max(0, Math.min(niPay, n.to) - n.from) * n.main + Math.max(0, niPay - n.to) * n.upper;

  const plan = r.loans[o.loan];
  let loan = plan ? Math.max(0, niPay - plan[0]) * plan[1] : 0;
  if (o.postgrad) loan += Math.max(0, niPay - r.postgrad[0]) * r.postgrad[1];

  const pension = sacrifice + netPay + relief;
  const deductions = Math.max(0, o.deductions);
  const net = gross - pension - tax - ni - loan - deductions;

  // Relief at source above basic rate is claimed from HMRC, so it never shows on the payslip.
  let claimable = 0;
  if (o.pensionType === 'relief' && region === 'uk' && !code) {
    claimable = Math.max(
      0,
      tax -
        bandTax(
          Math.max(0, taxPay - taper(taxPay - contribution) - (o.blind ? r.blind : 0)),
          bands,
          contribution,
        ),
    );
  }
  return {
    gross,
    niPay,
    cashPay,
    taxPay,
    pension,
    contribution,
    tax,
    ni,
    loan,
    deductions,
    net,
    allowance,
    region,
    claimable,
    codeError: parsed && parsed.error,
    code,
    kept: gross ? net / gross : 0,
  };
}

// The same sums as calculate(), one line at a time, for "How your tax is worked out".
function taxSteps(input) {
  const o = { ...DEFAULTS, ...input },
    r = RATES[o.year],
    c = calculate(o),
    code = c.code;
  const taxPay = c.taxPay,
    before = c.gross - c.cashPay,
    benefits = taxPay - c.cashPay;
  const split = (amount, bands) => {
    const out = [];
    let from = 0;
    for (const [top, rate] of bands) {
      if (amount > from) out.push({ rate, amount: Math.min(amount, top) - from });
      from = top;
    }
    return out.map((x) => ({ ...x, tax: x.amount * x.rate }));
  };
  const flat = code && code.flat !== undefined;
  const taxable = flat ? taxPay : Math.max(0, taxPay - c.allowance);
  const tax = flat ? [{ rate: code.flat, amount: taxPay, tax: taxPay * code.flat }] : split(taxable, r[c.region]);
  const ni = o.noNi
    ? []
    : split(Math.max(0, c.niPay - r.ni.from), [
        [r.ni.to - r.ni.from, r.ni.main],
        [Infinity, r.ni.upper],
      ]);
  return {
    gross: c.gross,
    before,
    benefits,
    allowance: flat ? 0 : c.allowance,
    taxable,
    tax,
    taxTotal: c.tax,
    capped: tax.reduce((s, x) => s + x.tax, 0) > c.tax + 0.01,
    ni,
    niTotal: c.ni,
  };
}

function marginal(input) {
  const a = calculate(input),
    b = calculate({ ...input, gross: input.gross + 100 });
  return 1 - (b.net - a.net) / 100;
}

// Gross pay at which the tax-free allowance starts to shrink, and where it is gone.
function taperBand(input) {
  const o = { ...input, code: '' },
    full = RATES[o.year].allowance;
  const find = (hit) => {
    let lo = 0,
      hi = 1e7;
    if (!hit(hi)) return null;
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (hit(m)) hi = m;
      else lo = m;
    }
    return hi;
  };
  const from = find((g) => calculate({ ...o, gross: g }).allowance < full);
  const to = find((g) => calculate({ ...o, gross: g }).allowance <= 0);
  return from && to ? [from, to] : null;
}

function grossFromNet(targetNet, input) {
  let lo = 0,
    hi = Math.max(1000, targetNet * 4);
  while (calculate({ ...input, gross: hi }).net < targetNet && hi < 1e9) hi *= 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (calculate({ ...input, gross: mid }).net < targetNet) lo = mid;
    else hi = mid;
  }
  return Math.round(hi * 100) / 100;
}

// slip: monthly {net, tax, ni, pension}; any field except net may be null.
function checkPayslip(slip, input) {
  const lines = ['net', 'tax', 'ni', 'pension'].filter((k) => slip[k] !== null && slip[k] !== undefined);
  const score = (o) => {
    const c = calculate(o);
    return lines.reduce((s, k) => s + Math.abs(c[k] / 12 - slip[k]), 0);
  };
  const now = calculate(input);
  const gap = slip.net - now.net / 12;
  const before = score(input);
  const matched = lines.every((k) => Math.abs(now[k] / 12 - slip[k]) <= 3);
  if (matched) return { gap, matched, causes: [], implied: null };

  const tries = [];
  const add = (key, change) => tries.push({ key, change });
  if (input.pensionType !== 'none' && input.pensionPct > 0) {
    for (const t of ['sacrifice', 'netpay', 'relief'])
      if (t !== input.pensionType) add('pension-' + t, { pensionType: t });
    add(input.pensionBase === 'all' ? 'base-qualifying' : 'base-all', {
      pensionBase: input.pensionBase === 'all' ? 'qualifying' : 'all',
    });
    add('pension-none', { pensionType: 'none' });
  } else {
    for (const t of ['sacrifice', 'netpay', 'relief'])
      add('auto-' + t, { pensionType: t, pensionPct: 5, pensionBase: 'qualifying' });
  }
  const scot = now.region === 'scotland';
  if (!input.code) {
    add(scot ? 'region-uk' : 'region-scotland', { region: scot ? 'uk' : 'scotland' });
    add('code-BR', { code: scot ? 'SBR' : 'BR' });
    add('code-0T', { code: scot ? 'S0T' : '0T' });
  } else add('code-standard', { code: '', region: now.region });
  for (const p of ['1', '2', '4', '5']) if (p !== input.loan) add('loan-' + p, { loan: p });
  if (input.loan !== '0') add('loan-none', { loan: '0' });
  add(input.postgrad ? 'pg-off' : 'pg-on', { postgrad: !input.postgrad });

  const causes = tries
    .map((t) => ({ ...t, left: score({ ...input, ...t.change }) }))
    .map((t) => ({ ...t, closes: before ? 1 - t.left / before : 0 }))
    .filter((t) => t.closes >= 0.4)
    .sort((a, b) => b.closes - a.closes)
    .filter((t, _, all) => t.closes >= all[0].closes * 0.7)
    .slice(0, 3);

  // If the tax line is known, work out which allowance would give it.
  let implied = null;
  if (
    slip.tax !== null &&
    slip.tax !== undefined &&
    Math.abs(now.tax / 12 - slip.tax) > 3 &&
    !(causes[0] && causes[0].closes > 0.85)
  ) {
    const prefix = scot ? 'S' : '';
    let lo = 0,
      hi = 5000;
    const taxAt = (x) => calculate({ ...input, code: prefix + x + 'L' }).tax / 12;
    if (slip.tax <= taxAt(0) + 1 && slip.tax > 0) {
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (taxAt(m) > slip.tax) lo = m + 1;
        else hi = m;
      }
      implied = prefix + lo + 'L';
    }
  }
  return { gap, matched, causes, implied, taxHigher: slip.tax != null ? slip.tax > now.tax / 12 + 3 : null };
}

export {
  calculate,
  taperBand,
  marginal,
  taxSteps,
  grossFromNet,
  checkPayslip,
  parseCode,
  toYearly,
  bandTax,
  DEFAULTS,
  PERIODS,
};
