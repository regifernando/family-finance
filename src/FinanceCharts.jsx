import { useState } from "react";
import { cashFlowPeriods, cashFlowTicks } from "./chartData";
import { transactionTypes } from "./categories";

const compactRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", notation: "compact", maximumFractionDigits: 1,
});
const compactNumber = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const percentage = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const series = { income: "var(--chart-income)", expense: "var(--chart-expense)" };
const categoryColors = {
  income: ["#1b7a6b", "#577ac1", "#bb732a", "#855eaa", "#7b923a", "#ba526f", "#3c8596"],
  expense: ["#b54d63", "#577ac1", "#bb732a", "#855eaa", "#7b923a", "#1b7a6b", "#3c8596"],
};

const periodLabel = ({ start, end }) => start === end ? String(start) : `${start}–${end}`;

export default function FinanceCharts({ items, month, summary, formatAmount, accountChart }) {
  return (
    <>
      <div className="charts-row">
        <CashFlowChart key={month} items={items} month={month} formatAmount={formatAmount} />
        {accountChart}
      </div>
      <div className="breakdown-grid">
        <CategoryDonut key={`income-${month}`} type="income" summary={summary.income} formatAmount={formatAmount} />
        <CategoryDonut key={`expense-${month}`} type="expense" summary={summary.expense} formatAmount={formatAmount} />
      </div>
    </>
  );
}

function CashFlowChart({ items, month, formatAmount }) {
  const [selected, setSelected] = useState(null);
  const periods = cashFlowPeriods(month, items);
  const ticks = cashFlowTicks(periods);
  const current = periods.find((period) => period.start === selected)
    ?? [...periods].reverse().find((period) => period.income || period.expense) ?? periods[0];

  return (
    <section className="panel cash-flow">
      <div className="chart-heading">
        <h2>Arus kas bulanan</h2>
        {items.length > 0 && <ul className="series-legend">
          {Object.entries(series).map(([type, color]) => (
            <li key={type}><span className="chart-swatch" style={{ backgroundColor: color }} aria-hidden="true" />{transactionTypes[type]}</li>
          ))}
        </ul>}
      </div>
      {items.length === 0 ? <p className="muted chart-empty">Belum ada transaksi bulan ini.</p> : (
        <>
          <div className="flow-chart">
            <div className="flow-axis" aria-hidden="true">
              {ticks.map((tick) => <span key={tick}>{compactNumber.format(tick)}</span>)}
            </div>
            <div className="flow-plot">
              <div className="flow-grid" aria-hidden="true">{ticks.map((tick) => <i key={tick} />)}</div>
              <div className="flow-periods" role="group" aria-label="Arus kas per rentang tanggal">
                {periods.map((period) => (
                  <button type="button" className="flow-period" key={period.start} aria-pressed={period.start === current.start}
                    aria-label={`Tanggal ${periodLabel(period)}, pemasukan ${formatAmount(period.income)}, pengeluaran ${formatAmount(period.expense)}`}
                    onClick={() => setSelected(period.start)}>
                    <span className="flow-bars" aria-hidden="true">
                      {Object.entries(series).map(([type, color]) => (
                        <span key={type} style={{ height: `${period[type] / ticks[0] * 100}%`, backgroundColor: color }} />
                      ))}
                    </span>
                    <span className="flow-period-label" aria-hidden="true">{periodLabel(period)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flow-detail" aria-live="polite">
            <span>Tanggal {periodLabel(current)}</span>
            <span>Pemasukan <b className="pos">{formatAmount(current.income)}</b></span>
            <span>Pengeluaran <b className="neg">{formatAmount(current.expense)}</b></span>
          </div>
        </>
      )}
    </section>
  );
}

function CategoryDonut({ type, summary, formatAmount }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const rows = Array.from(summary.categories.values()).filter(({ amount }) => amount > 0).sort((a, b) => b.amount - a.amount);
  let offset = 0;
  const slices = rows.map((row, index) => {
    const share = row.amount / summary.total;
    const color = categoryColors[type][index] ?? `hsl(${(index * 137.5) % 360} 43% 48%)`;
    const start = offset;
    offset += share * 100;
    return { ...row, share, color, start, end: index === rows.length - 1 ? 100 : offset };
  });
  const selected = slices.find((slice) => slice.key === selectedKey);
  const background = slices.map(({ key, color, start, end }) =>
    `${selected && selected.key !== key ? "#e8eeeb" : color} ${start}% ${end}%`,
  ).join(", ");

  return (
    <section className="panel category-chart">
      <h2>{transactionTypes[type]} per kategori</h2>
      {slices.length === 0 ? <p className="muted chart-empty">Belum ada {transactionTypes[type].toLowerCase()} bulan ini.</p> : (
        <div className="donut-layout">
          <div className="donut-ring" style={{ backgroundImage: `conic-gradient(${background})` }} aria-hidden="true">
            <div className="donut-center">
              <span>{selected ? percentage.format(selected.share) : "Total"}</span>
              <strong>{compactRupiah.format(selected?.amount ?? summary.total)}</strong>
            </div>
          </div>
          <ul className="donut-legend" aria-label={`Rincian ${transactionTypes[type].toLowerCase()} per kategori`}>
            {slices.map(({ key, name, amount, color, share }) => (
              <li key={key}>
                <button type="button" aria-pressed={selected?.key === key}
                  onClick={() => setSelectedKey(selected?.key === key ? null : key)}>
                  <span className="chart-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                  <span className="donut-name">{name}<small>{percentage.format(share)}</small></span>
                  <b>{formatAmount(amount)}</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
