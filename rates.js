// From the government's par yield curve to one yearly rate per quarter (decision 021). Pure functions.
// A par yield is what a bond of that maturity pays over its whole life. The engine discounts quarter after quarter, so
// it needs the rate of each quarter: discounting with them gives back the curve's own prices.
export const CURVE_QUARTERS = 120; // the government publishes its curve to 30 years

/** The curve between its published maturities: a smooth line that stays between its neighbours (PCHIP). */
export function parAt(par, t) {
  const n = par.length;
  if (t <= par[0].years) return par[0].rate;
  if (t >= par[n - 1].years) return par[n - 1].rate;
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) { h.push(par[i + 1].years - par[i].years); d.push((par[i + 1].rate - par[i].rate) / h[i]); }
  const slope = (i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    return (a + b) / (a / d[i - 1] + b / d[i]);
  };
  let i = 0;
  while (t >= par[i + 1].years) i++;
  const s = (t - par[i].years) / h[i];
  return par[i].rate * (1 + 2 * s) * (1 - s) ** 2 + h[i] * slope(i) * s * (1 - s) ** 2
    + par[i + 1].rate * s * s * (3 - 2 * s) + h[i] * slope(i + 1) * s * s * (s - 1);
}
/** Discount factors every half year to 30 years. Par yields are paid twice a year. */
export function halfYearFactors(par) {
  const df = [1];
  let annuity = 0;
  for (let k = 1; k <= CURVE_QUARTERS / 2; k++) {
    const c = parAt(par, k / 2) / 2;
    df.push((1 - c * annuity) / (1 + c));
    annuity += df[k];
  }
  return df;
}
/** The yearly rate of each quarter, 120 of them. Both quarters of a half year share one rate. */
export function quarterRates(par) {
  const df = halfYearFactors(par);
  return Array.from({ length: CURVE_QUARTERS }, (_, q) => { const k = Math.floor(q / 2); return (df[k] / df[k + 1]) ** 2 - 1; });
}
