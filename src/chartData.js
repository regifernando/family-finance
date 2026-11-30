export function cashFlowPeriods(month, items) {
  const lastDate = new Date(`${month}-01T00:00:00Z`);
  lastDate.setUTCMonth(lastDate.getUTCMonth() + 1, 0);
  const lastDay = lastDate.getUTCDate();
  const periods = [];
  for (let start = 1; start <= lastDay; start += 7) {
    periods.push({ start, end: Math.min(start + 6, lastDay), income: 0, expense: 0 });
  }
  for (const { date, type, amount } of items) {
    const day = Number(date.slice(8, 10));
    if (day >= 1 && day <= lastDay) periods[Math.floor((day - 1) / 7)][type] += amount;
  }
  return periods;
}

function axisStep(span, divisions) {
  const targetStep = Math.max(1, span / divisions);
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  return [1, 2, 2.5, 5, 10].map((value) => value * magnitude).find((value) => value >= targetStep);
}

export function cashFlowTicks(periods) {
  const divisions = 4;
  const highest = Math.max(0, ...periods.flatMap(({ income, expense }) => [income, expense]));
  const step = axisStep(highest, divisions);
  return Array.from({ length: divisions + 1 }, (_, index) => step * (divisions - index));
}

export function balanceScale(values) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const step = axisStep(max - min, 4);
  const lower = Math.floor(min / step);
  const upper = min === max ? 4 : Math.ceil(max / step);
  const ticks = Array.from({ length: upper - lower + 1 }, (_, index) => (upper - index) * step);
  const position = (value) => (upper - value / step) / (upper - lower) * 100;
  return { ticks, position };
}
