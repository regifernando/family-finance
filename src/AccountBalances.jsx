import { accountKeys, balanceLabels } from "./accounts";

const cards = ["total", ...accountKeys];

export default function AccountBalances({ balances, formatAmount, label }) {
  return (
    <section className="balance account-balances" aria-label={label}>
      {cards.map((key) => (
        <div key={key} className={`account-card account-card-${key}`}>
          {key !== "total" && <span className="account-symbol" aria-hidden="true" />}
          <span className="muted">{balanceLabels[key]}</span>
          <strong className={balances?.[key] < 0 ? "neg" : "pos"}>
            {balances ? formatAmount(balances[key]) : "—"}
          </strong>
        </div>
      ))}
    </section>
  );
}
