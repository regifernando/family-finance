import { useState } from "react";
import { accountNames } from "./accounts";
import { balanceScale } from "./chartData";

const compactNumber = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const shortMonth = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "UTC" });

function lineBand(positions) {
  // Center each vertex in the same column as its month button.
  const edge = (offset) => positions.map((y, index) => {
    const x = (index + 0.5) / positions.length * 100;
    return `${x}% calc(${y}% ${offset} 1.5px)`;
  });
  return `polygon(${[...edge("-"), ...edge("+").reverse()].join(", ")})`;
}

export default function AccountBalanceChart({ points, formatMonth, formatAmount }) {
  const [account, setAccount] = useState("savings");
  const [selectedMonth, setSelectedMonth] = useState(null);
  const recent = points.slice(-6);
  const current = recent.find(({ month }) => month === selectedMonth) ?? recent.at(-1);
  const scale = balanceScale(recent.map(({ balances }) => balances[account]));
  const zero = scale.position(0);
  const positions = recent.map(({ balances }) => scale.position(balances[account]));
  const isLine = account === "savings";

  return (
    <section className="panel account-chart">
      <div className="chart-heading">
        <h2>Perkembangan saldo</h2>
        <div className="account-chart-tabs" role="group" aria-label="Rekening pada grafik">
          {Object.entries(accountNames).map(([key, name]) => (
            <button key={key} type="button" aria-pressed={account === key} onClick={() => setAccount(key)}>{name}</button>
          ))}
        </div>
      </div>
      {current ? (
        <>
          <div className="account-plot" data-account={account}>
            <div className="account-axis" aria-hidden="true">
              {scale.ticks.map((tick) => (
                <span key={tick} style={{ top: `${scale.position(tick)}%` }}>{compactNumber.format(tick)}</span>
              ))}
            </div>
            <div className="flow-plot">
              <div className="account-grid" aria-hidden="true">
                {scale.ticks.map((tick) => (
                  <i key={tick} className={tick === 0 ? "zero" : ""} style={{ top: `${scale.position(tick)}%` }} />
                ))}
              </div>
              {isLine && positions.length > 1 && (
                <div className="account-trend" style={{ clipPath: lineBand(positions) }} aria-hidden="true" />
              )}
              <div className="flow-periods" role="group" aria-label={`Saldo bulanan ${accountNames[account]}`}>
                {recent.map(({ month, balances }, index) => {
                  const value = balances[account];
                  const position = positions[index];
                  return (
                    <button key={month} type="button" className="flow-period" aria-pressed={month === current.month}
                      aria-label={`${formatMonth(month)}, ${accountNames[account]} ${formatAmount(value)}`}
                      onClick={() => setSelectedMonth(month)}>
                      <span className="account-column" aria-hidden="true">
                        {isLine ? (
                          <span className="account-point" style={{ top: `${position}%` }} />
                        ) : (
                          <span className={value < 0 ? "negative" : ""} style={{
                            top: `${value === 0 ? Math.min(99, zero) : Math.min(position, zero)}%`,
                            height: value === 0 ? "2px" : `${Math.abs(position - zero)}%`,
                          }} />
                        )}
                      </span>
                      <span className="flow-period-label" aria-hidden="true">
                        {shortMonth.format(new Date(`${month}-01T00:00:00Z`))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flow-detail" aria-live="polite">
            <span>{formatMonth(current.month)}</span>
            <span>{accountNames[account]} <b className={current.balances[account] < 0 ? "neg" : "pos"}>{formatAmount(current.balances[account])}</b></span>
            {points.length > recent.length && <span className="muted">Menampilkan 6 bulan terakhir</span>}
          </div>
        </>
      ) : <p className="muted chart-empty">Tambahkan transaksi untuk melihat perkembangan saldo.</p>}
    </section>
  );
}
