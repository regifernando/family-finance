import { emptyPlan, planTypes, summarizePlan } from "./monthlyPlan";

export function PlanNotice({ plan }) {
  if (plan.status === "loading") return <p className="muted" role="status">Memuat anggaran…</p>;
  if (plan.status !== "error") return null;
  return (
    <>
      <p role="alert" className="error">{plan.error.code === "permission-denied"
        ? "Akses anggaran belum diizinkan. Publikasikan firestore.rules terbaru di Firebase Console."
        : plan.error.message}</p>
      <button type="button" className="link" onClick={plan.retry}>Muat ulang anggaran</button>
    </>
  );
}

export default function PlanSummary({ lines, actual, formatAmount }) {
  const planned = summarizePlan(lines ?? emptyPlan);
  const difference = planned.income.total - planned.expense.total;
  const actualDifference = actual ? actual.income.total - actual.expense.total : null;
  const cards = [
    { key: "income", title: "Rencana pemasukan", value: planned.income.total, actualValue: actual?.income.total },
    { key: "expense", title: "Rencana pengeluaran", value: planned.expense.total, actualValue: actual?.expense.total },
    { key: "net", title: "Sisa rencana", value: difference, actualValue: actualDifference },
  ];
  return (
    <dl className="plan-totals" aria-label="Ringkasan rencana dan realisasi">
      {cards.map(({ key, title, value, actualValue }) => (
        <div key={key} className={`plan-total plan-total-${key}`}>
          <dt>{title}</dt>
          <dd className={value < 0 ? "neg" : ""}><strong>{formatAmount(value)}</strong></dd>
          <dd className="plan-actual"><span>{key === "net" ? "Selisih aktual" : "Aktual"}</span>
            <b>{actualValue == null ? "—" : formatAmount(actualValue)}</b></dd>
        </div>
      ))}
    </dl>
  );
}

export function PlanComparison({ lines, actual, categories, formatAmount }) {
  const planned = summarizePlan(lines);
  const rows = planTypes.flatMap((type) => {
    const names = new Map(categories[type].map(({ id, name }) => [id, name]));
    return Array.from(planned[type].categories, ([id, target]) => {
      const result = actual?.[type].categories.get(`id:${id}`);
      return { id, type, name: names.get(id) ?? result?.name ?? id, target, actual: actual ? result?.amount ?? 0 : null };
    });
  });
  if (!rows.length) return null;
  return (
    <section className="panel plan-comparison">
      <h2>Rencana dan aktual per kategori</h2>
      <div className="plan-comparison-rows">
        {rows.map((row) => {
          const gap = row.actual === null ? null : row.actual - row.target;
          const unfavorable = row.type === "income" ? gap < 0 : gap > 0;
          return (
            <article key={`${row.type}:${row.id}`} className="plan-compare-item">
              <div className="plan-compare-heading">
                <h3>{row.name}</h3>
                <small>{row.type === "income" ? "Pemasukan" : "Pengeluaran"}</small>
              </div>
              <dl>
                <div><dt>Rencana</dt><dd>{formatAmount(row.target)}</dd></div>
                <div><dt>Aktual</dt><dd>{row.actual === null ? "—" : formatAmount(row.actual)}</dd></div>
                <div><dt>Aktual − rencana</dt><dd className={unfavorable ? "neg" : "pos"}>{gap === null ? "—" : formatAmount(gap)}</dd></div>
              </dl>
              {row.actual !== null && (
                <progress className={unfavorable && row.type === "expense" ? "over-budget" : ""}
                  value={Math.max(0, Math.min(row.actual, row.target))} max={row.target}
                  aria-label={`Realisasi ${row.name}`} />
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
