import { transactionTypes } from "./categories.js";
import { accountKeys, accountNames, accountValues, isLedgerDate } from "./accounts.js";

export function simulateMonths(rows, opening = {}) {
  let balances = accountValues();
  const hasOpening = accountKeys.some((account) => String(opening[account] ?? "") !== "");
  for (const [account, name] of Object.entries(accountNames)) {
    const amount = Number(opening[account] ?? 0);
    if (!Number.isSafeInteger(amount) || amount < 0) {
      return { error: `Saldo awal ${name} harus berupa rupiah bulat dan minimal nol.`, field: `opening-${account}` };
    }
    balances[account] = amount;
  }

  const months = new Map();
  for (const [index, row] of rows.entries()) {
    if (!row.amount && !row.categoryId && !row.note.trim()) continue;

    const amount = Number(row.amount);
    if (!isLedgerDate(row.date)) {
      return { error: `Baris ${index + 1}: masukkan tanggal yang valid.`, rowId: row.id, field: "date" };
    }
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return { error: `Baris ${index + 1}: masukkan nominal rupiah bulat lebih dari nol.`, rowId: row.id, field: "amount" };
    }
    if (!Object.hasOwn(transactionTypes, row.type)) {
      return { error: `Baris ${index + 1}: pilih jenis transaksi.`, rowId: row.id, field: "type" };
    }
    if (!Object.hasOwn(accountNames, row.account)) {
      return { error: `Baris ${index + 1}: pilih rekening.`, rowId: row.id, field: "account" };
    }

    const month = row.date.slice(0, 7);
    const totals = months.get(month) ?? { month, income: 0, expense: 0, ...accountValues() };
    const total = totals[row.type] + amount;
    if (!Number.isSafeInteger(total)) {
      return { error: `Baris ${index + 1}: total bulan ini terlalu besar.`, rowId: row.id, field: "amount" };
    }
    const movement = row.type === "income" ? amount : -amount;
    months.set(month, { ...totals, [row.type]: total, [row.account]: totals[row.account] + movement });
  }

  if (!months.size && !hasOpening) return { error: "Isi saldo awal atau nominal minimal satu transaksi." };

  let total = accountKeys.reduce((sum, account) => sum + balances[account], 0);
  if (!Number.isSafeInteger(total)) return { error: "Total saldo awal terlalu besar.", field: "opening-cash" };
  const results = [];
  const ordered = Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month));
  for (const entry of ordered) {
    balances = Object.fromEntries(accountKeys.map((account) => [account, balances[account] + entry[account]]));
    total = accountKeys.reduce((sum, account) => sum + balances[account], 0);
    if (![...Object.values(balances), total].every(Number.isSafeInteger)) {
      return { error: "Saldo akhir terlalu besar. Periksa nominal pada simulasi." };
    }
    results.push({ month: entry.month, income: entry.income, expense: entry.expense, balances: { ...balances, total } });
  }
  return { months: results, closing: { ...balances, total } };
}
