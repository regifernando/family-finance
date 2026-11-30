export const accountNames = { cash: "Tunai", atm: "ATM", savings: "Tabungan" };
export const accountKeys = Object.keys(accountNames);
export const balanceLabels = { cash: "Saldo tunai", atm: "Saldo ATM", savings: "Saldo tabungan", total: "Total saldo" };
export const accountValues = (initial = 0) => Object.fromEntries(accountKeys.map((key) => [key, initial]));
export const openingBalanceId = "opening-balances";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isLedgerDate(value) {
  if (typeof value !== "string" || !datePattern.test(value) || value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function summarizeAccounts(transactions, throughMonth, opening) {
  const balances = { ...accountValues(), total: 0, unassigned: 0, unassignedCount: 0 };
  const start = isLedgerDate(opening?.date) && opening.date.slice(0, 7) <= throughMonth ? opening.date : "";
  if (start) {
    for (const account of accountKeys) {
      const amount = opening.balances?.[account];
      if (!Number.isFinite(amount)) continue;
      balances[account] = amount;
      balances.total += amount;
    }
  }
  for (const { date, type, amount, account, toAccount } of transactions) {
    if (typeof date !== "string" || !datePattern.test(date) || date < start ||
        date.slice(0, 7) > throughMonth || !Number.isFinite(amount)) continue;
    if (type === "transfer") {
      if (amount > 0 && account !== toAccount && Object.hasOwn(accountNames, account) && Object.hasOwn(accountNames, toAccount)) {
        balances[account] -= amount;
        balances[toAccount] += amount;
      }
      continue;
    }
    if (type !== "income" && type !== "expense") continue;

    const movement = type === "income" ? amount : -amount;
    balances.total += movement;
    if (Object.hasOwn(accountNames, account)) {
      balances[account] += movement;
    } else {
      balances.unassigned += movement;
      balances.unassignedCount++;
    }
  }
  return balances;
}

export function recentAccountBalances(transactions, throughMonth, opening) {
  const [year, month] = throughMonth.split("-").map(Number);
  const end = year * 12 + month - 1;
  const months = [];
  for (let index = Math.max(12, end - 5); index <= end; index++) {
    const yearLabel = String(Math.floor(index / 12)).padStart(4, "0");
    const monthLabel = String(index % 12 + 1).padStart(2, "0");
    const period = `${yearLabel}-${monthLabel}`;
    months.push({ month: period, balances: summarizeAccounts(transactions, period, opening) });
  }
  return months;
}
