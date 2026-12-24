// The fact sheet of a company, as plain text: everything an analyst, human or AI, may rely on, each figure with its source
// (decision 061). Pure: no DOM, no network. What is not known is said, so nobody fills it from memory.
const inBn = (x) => (x == null ? 'not given' : `${(x / 1e9).toFixed(2)} bn`), inMn = (x) => (x == null ? 'not given' : `${(x / 1e6).toFixed(1)} mn`);
const pc = (x) => (x == null || !Number.isFinite(x) ? 'not given' : `${(x * 100).toFixed(1)}%`);
/** Free cash flow over the quarters that give it, 12 at most: { margin, n }, or null. */
export function cashOver(quarters) {
  const xs = quarters.slice(-12).filter((x) => Number.isFinite(x.fcf)), sales = xs.reduce((s, x) => s + x.revenue, 0);
  return sales > 0 ? { margin: xs.reduce((s, x) => s + x.fcf, 0) / sales, n: xs.length } : null;
}
/** The free cash flow of a fiscal year, from its four quarters; null when one is missing. */
export function cashOfYear(quarters, end) {
  const i = quarters.findIndex((x) => x.end === end), xs = i < 3 ? [] : quarters.slice(i - 3, i + 1);
  return xs.length === 4 && xs.every((x) => Number.isFinite(x.fcf)) ? { fcf: xs.reduce((s, x) => s + x.fcf, 0), capex: xs.every((x) => Number.isFinite(x.capex)) ? xs.reduce((s, x) => s + x.capex, 0) : null } : null;
}
/**
 * The return a company's price pays, beside that of the others (decision 083). own: { id, spread }; all: [{ id, name, sales, spread }], only companies whose
 * price is met by a return. Returns { others, low, middle, high, below, far }: `below` how many pay less; `far` 'low' or 'high' outside the middle
 * half of the others. Null with fewer than five others.
 */
export function returnBeside(own, all) {
  const others = all.filter((x) => x.id !== own.id && Number.isFinite(x.spread)).sort((a, b) => a.spread - b.spread), n = others.length;
  if (n < 5 || !Number.isFinite(own.spread)) return null;
  const at = (p) => { const i = (n - 1) * p, lo = Math.floor(i); return others[lo].spread + (others[Math.ceil(i)].spread - others[lo].spread) * (i - lo); };
  return { others, low: others[0].spread, middle: at(0.5), high: others[n - 1].spread, below: others.filter((x) => x.spread < own.spread).length, far: own.spread < at(0.25) ? 'low' : own.spread > at(0.75) ? 'high' : null };
}
/** o: { c: company, levels: [names], bench: { level, growth, margin, n } | null, guidance, curve: { date, par }, market: start summary | null, facts } */
export function factSheet({ c, levels, bench, guidance, curve, market, facts, peers = [], beside = null }) {
  const out = [], add = (...x) => out.push(...x), L = c.latest, q = c.quarters, over = cashOver(q), bank = q.some((x) => x.kept != null), utility = bank && q.some((x) => x.capex != null), pref = !bank && q.some((x) => x.preferred > 0), bn = facts.ttm < 3e9 ? inMn : inBn; // a small company in millions
  add(`FACT SHEET: ${c.name} (${c.ticker})`, `Figures in US dollars. Source: the company's filings with the SEC, read on ${c.extractedAt}.`, '');
  add('HOW TO READ IT', utility ? 'This is a regulated utility. It builds with borrowed money as a rule. Free cash flow = net profit - dividends of preferred shares - what it keeps as own funds (their growth, without gains and losses on paper). Cash from operations less investments is given apart: it leaves out what it borrows.' : bank ? 'This is a bank or an insurer. Free cash flow = net profit - dividends of preferred shares - what it keeps as own funds (their growth, without gains and losses on paper). Its cash from operations and its debt are its raw material: they do not measure its health as they do for another company.' : 'Free cash flow = cash from operations - investments in equipment and buildings - pay given in shares' + (pref ? ' - what goes to the holders of preferred shares (their dividends and their part of the profit)' : '') + '. A company\'s own "free cash flow" usually leaves the pay in shares in, so its target is not directly comparable.', 'It is already after interest, so cash and debt are not added to a value: they only bear on the risk.', `Year 1 of a forecast is the four quarters after ${q.at(-1).end}. Quarters may differ in length.`, '');
  add('WHAT IT DOES', `Industry, by the SEC's code: ${levels?.length ? levels.join(' > ') : 'not given'}`, 'Its own description of its business: not given here. Do not fill it from memory.', '');
  add('LAST 12 MONTHS', `Sales ${bn(facts.ttm)}, growth ${pc(facts.ttmGrowth)}${facts.pace ? `; the last two quarters together ${pc(facts.pace.two)}` : ''}`, `Net profit margin ${pc(facts.ttmMargin)}; usual (middle of the last 8 quarters) ${pc(facts.medianMargin)}${pref ? ', after what goes to preferred shares' : ''}`, `Free cash flow margin ${pc(facts.cashMargin)}`, `Free cash flow margin over the last ${over?.n ?? 0} quarters ${pc(over?.margin)}`, `What its money earns a year (usual profit over own funds${bank ? '' : ' and debt'}) ${pc(facts.earns)}`);
  if (Math.abs(facts.ttmMargin - facts.medianMargin) > 0.05) add('WARNING: the profit of the last 12 months is far from the usual one. It may hold a one-off gain or loss; the filings read here do not say which.');
  if (facts.pace?.slowed) add('NOTE: sales have clearly slowed. The start below takes the growth of the last two quarters, not of the last 12 months, and goes halfway from it to the typical company of its industry, as for every company. It takes the free cash flow margin of the last years, never above the usual net profit margin.');
  add('', `QUARTERS (sales | growth on a year | net profit | ${bank ? `kept as own funds | preferred dividends${utility ? ' | cash from operations | investments' : ''}` : `cash from operations | investments | pay in shares${pref ? ' | to preferred shares' : ''}`} | free cash flow)`);
  q.forEach((x, i) => add(`${x.end}: ${bn(x.revenue)} | ${i >= 4 ? pc(x.revenue / q[i - 4].revenue - 1) : 'not given'} | ${bn(x.netIncome)} | ${bank ? `${bn(x.kept)} | ${bn(x.preferred)}${utility ? ` | ${bn(x.cfo)} | ${bn(x.capex)}` : ''}` : `${bn(x.cfo)} | ${bn(x.capex)} | ${bn(x.stockPay)}${pref ? ` | ${bn(x.preferred ?? 0)}` : ''}`} | ${bn(x.fcf)}`));
  add('', 'FISCAL YEARS (sales | operating profit | net profit | net profit margin | investments | free cash flow | free cash flow margin)');
  c.years.forEach((y) => { const k = cashOfYear(q, y.fiscalYearEnd); add(`${y.fiscalYearEnd}: ${bn(y.revenue)} | ${bn(y.operatingIncome)} | ${bn(y.netIncome)} | ${pc(y.netIncome / y.revenue)} | ${bn(k?.capex)} | ${bn(k?.fcf)} | ${pc(k ? k.fcf / y.revenue : null)}`); });
  const odd = over && facts.cashMargin != null && Math.abs(facts.cashMargin - over.margin) > Math.max(0.05, Math.abs(over.margin) * 0.25);
  if (odd) add('WARNING: the free cash flow of the last 12 months is far from that of the last years. The filings read here do not say why.');
  add('', 'BALANCE', `Cash and securities ${bn(L.cash)}, debt ${bn(L.debt)}, own funds ${bn(L.equity)}, at ${L.fiscalYearEnd}, the end of its last fiscal year`, `Shares ${bn(L.shares)} (${L.sharesSource}, ${L.sharesAsOf})${L.sharesDiluted ? `; diluted ${bn(L.sharesDiluted)}` : ''}`, '');
  add('WHAT THE COMPANY EXPECTS');
  if (guidance?.periods?.length) { for (const p of guidance.periods) { add(p.title); for (const r of p.rows) add(`- ${r.item}: ${r.text}`); } }
  if (guidance?.quotes?.length) for (const x of guidance.quotes) add(`- "${typeof x === 'string' ? x : x.text}"`);
  if (!guidance?.periods?.length && !guidance?.quotes?.length) add(guidance ? 'Not given in its last results release.' : 'Not read yet: its last results release has not been looked at here.');
  if (guidance?.url) add(`Source: ${guidance.url} (${guidance.filed})`);
  add('', 'ITS INDUSTRY', bench ? `The typical company among ${bench.n}: sales growth ${pc(bench.growth)}, net profit margin ${pc(bench.margin)} (net profit, not free cash flow), in its latest fiscal year` : 'Not given.');
  if (peers.length > 1) add('The largest listed companies of its narrowest industry (sales | sales growth | net profit margin), yearly figures:', ...peers.map((p) => `- ${p.name}${p.cik === c.cik ? ' (this company)' : ''}: ${bn(p.sales)} | ${pc(p.growth)} | ${pc(p.margin)}`));
  add('');
  add(`GOVERNMENT RATES (${curve.date})`, curve.par.filter((p) => [1, 5, 10, 20, 30].includes(p.years)).map((p) => `${p.years} ${p.years === 1 ? 'year' : 'years'} ${(p.rate * 100).toFixed(2)}%`).join(', '), '');
  add('WHAT THE MARKET PRICE SAYS');
  if (market?.unmet) add(`Price ${market.price}. Neither growth, return nor margin alone brings our start to it.`);
  else if (market) add(`Price ${market.price}${market.live ? '' : ' (a sample, not a real price)'}. It is met with, on average: sales growth ${pc(market.growth)} a year over 10 years, then ${pc(market.farGrowth)} for ever; a free cash flow margin of ${pc(market.margin)} over 10 years, then ${pc(market.farMargin)}; a return ${pc(market.spread)} above the government rate.`, ...(market.loss ? [`This company loses money today, and no company is taken to lose money for ever. The long-term margin above is that of a good company of its industry, reached in year 5. The sales growth is then the one the price needs: it says what the price hopes for, not what is likely. Growth and margin go together: a higher margin needs less growth.${market.cash ? ` On the way, the average case uses ${bn(market.cash.need)} in all, up to year ${market.cash.year}. It held ${bn(L.cash)} at ${L.fiscalYearEnd}. What is missing has to be borrowed or raised with new shares, which lowers the value of each: that is not counted here.` : ''}`] : []), 'Start from these, then say where you disagree and why.');
  else add('No price here.');
  if (beside) add('', 'THE RETURN OTHER PRICES PAY, above the government rate, worked out in the same way', `The ${beside.others.length} other companies followed here: lowest ${pc(beside.low)}, middle ${pc(beside.middle)}, highest ${pc(beside.high)}. ${beside.below} of them pay less than ${c.name}. A larger or steadier company often pays less, a riskier one more.`,
    ...(beside.far ? [`NOTE: this return is ${beside.far === 'low' ? 'low beside the others. Either the market sees little risk here, or it counts on more growth or a better margin than the start.' : 'high beside the others. Either the market sees more risk here, or it counts on less growth or a lower margin than the start.'} The price does not say which.`] : []), 'Company | sales of its last 12 months | return', ...beside.others.map((x) => `- ${x.name} | ${inBn(x.sales)} | ${pc(x.spread)}`));
  return out.join('\n');
}
