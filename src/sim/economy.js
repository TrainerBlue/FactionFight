import { ECON } from '../rules.js';

// Extra share of gross income from n Treasure Boxes: the first adds 25%,
// each later box adds 15% less than the one before.
export function boxMultiplier(n) {
  let rate = ECON.box.first, sum = 0;
  for (let i = 0; i < n; i++) { sum += rate; rate -= rate * ECON.box.decay; }
  return sum;
}

// Progressive tax in 25-gold bands: 0%, 10%, 20% ... capped at 80%.
export function afterTax(gross) {
  const { band, step, max } = ECON.tax;
  let sum = 0, rate = 0;
  while (gross > 0) {
    const part = Math.min(band, gross);
    sum += part * (1 - rate);
    gross -= band;
    rate = Math.min(max, rate + step);
  }
  return sum;
}

export function grossIncome(p) { return p.baseIncome * (1 + boxMultiplier(p.boxes)); }
export function netIncome(p) { return afterTax(grossIncome(p)); }

export function incomeGain(def) {
  return (def.cost.gold || 0) * (ECON.incomePct[def.kind] ?? 0);
}

// Unit and siege trainers pay out lumber equal to their gold cost when finished.
export function lumberGain(def) {
  return def.kind === 'trainer' || def.kind === 'siege' ? def.cost.gold || 0 : 0;
}
