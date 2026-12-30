/* Runway Lab: deterministic, dependency-free cash model. */
(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.RunwayEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const money = v => Math.round((v + Number.EPSILON) * 100) / 100;
  const LIMIT = 1e9;
  const currencies = ['USD','INR','EUR','GBP','AED'];
  const fields = {
    revenue: [0,LIMIT], costs: [0,LIMIT], revenueGrowth: [-95,25],
    costGrowth: [-95,25], oneOff: [0,LIMIT], oneOffMonth: [1,36],
    funding: [0,LIMIT], fundingMonth: [1,36]
  };
  const clone = data => JSON.parse(JSON.stringify(data));
  const defaults = () => ({
    version: 1, currency: 'USD', cash: 240000, horizon: 18, selected: 0,
    scenarios: [
      { name: 'Base case', revenue: 18000, costs: 39000, revenueGrowth: 5, costGrowth: 1.5, oneOff: 15000, oneOffMonth: 4, funding: 0, fundingMonth: 6 },
      { name: 'Upside', revenue: 18000, costs: 39000, revenueGrowth: 10, costGrowth: 1, oneOff: 10000, oneOffMonth: 4, funding: 0, fundingMonth: 6 },
      { name: 'Downside', revenue: 14000, costs: 40000, revenueGrowth: 0, costGrowth: 2, oneOff: 25000, oneOffMonth: 4, funding: 0, fundingMonth: 6 }
    ]
  });
  const finite = (v, min, max, fallback, int) => {
    if (v === '' || v === null || typeof v === 'boolean' || !Number.isFinite(Number(v))) return fallback;
    const out = Math.max(min, Math.min(max, Number(v)));
    return int ? Math.round(out) : money(out);
  };
  function normalize(data) {
    const d = defaults(), input = data && typeof data === 'object' ? data : {};
    d.currency = currencies.includes(input.currency) ? input.currency : d.currency;
    d.cash = finite(input.cash,0,LIMIT,d.cash);
    d.horizon = finite(input.horizon,3,36,d.horizon,true);
    d.selected = finite(input.selected,0,2,d.selected,true);
    d.scenarios = d.scenarios.map((s, i) => {
      const src = Array.isArray(input.scenarios) && input.scenarios[i] && typeof input.scenarios[i] === 'object' ? input.scenarios[i] : {};
      Object.keys(fields).forEach(k => {
        s[k] = finite(src[k],fields[k][0],fields[k][1],s[k],k.endsWith('Month'));
      });
      return s;
    });
    return d;
  }
  function simulate(input, scenarioIndex) {
    const d = normalize(input), s = d.scenarios[scenarioIndex] || d.scenarios[0];
    let balance = d.cash;
    let depletion = balance <= 0 ? 0 : null, breakEven = null;
    const rows = [{month:0,opening:balance,revenue:0,costs:0,oneOff:0,funding:0,net:0,closing:balance}];
    for (let m = 1; m <= d.horizon; m++) {
      const revenue = money(s.revenue * Math.pow(1 + s.revenueGrowth / 100, m - 1));
      const costs = money(s.costs * Math.pow(1 + s.costGrowth / 100, m - 1));
      const oneOff = m === s.oneOffMonth ? s.oneOff : 0;
      const funding = m === s.fundingMonth ? s.funding : 0;
      const net = money(revenue - costs - oneOff + funding);
      const closing = money(balance + net);
      rows.push({month:m,opening:balance,revenue,costs,oneOff,funding,net,closing});
      if (depletion === null && closing <= 0) depletion = m;
      if (breakEven === null && revenue >= costs) breakEven = m;
      balance = closing;
    }
    return {name:s.name, rows, depletion, breakEven, firstMonthBurn:money(rows[1].costs-rows[1].revenue), ending:balance,
      lowest:Math.min(...rows.map(r=>r.closing)), firstThreeNet:money(rows.slice(1,4).reduce((a,r)=>a+r.net,0))};
  }
  const compare = d => normalize(d).scenarios.map((_,i)=>simulate(d,i));
  const csvEscape = value => '"' + String(value).replace(/"/g,'""') + '"';
  function csv(d) {
    const input = normalize(d);
    const lines = [['Scenario','Currency','Month','Opening cash','Revenue','Recurring costs','One-off cost','Financing inflow','Net cash change','Closing cash']];
    compare(input).forEach(s=>s.rows.forEach(r=>lines.push([s.name,input.currency,r.month,r.opening,r.revenue,r.costs,r.oneOff,r.funding,r.net,r.closing])));
    return lines.map(row=>row.map(csvEscape).join(',')).join('\r\n');
  }
  return {money,defaults,normalize,simulate,compare,csv,clone,fields,currencies};
});
