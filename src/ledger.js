import { accountKeys, accountNames, isLedgerDate } from "./accounts.js";
import { transactionTypes } from "./categories.js";

export const ledgerTypes = { ...transactionTypes, transfer: "Transfer" };
export const originalCategoryId = "@original";

const mutableFields = ["type", "account", "toAccount", "amount", "category", "categoryId", "note", "date"];

export function transactionChanged(original, current) {
  return !current || mutableFields.some((field) => original[field] !== current[field]);
}

export function validateTransaction(form, keepUnassigned) {
  const amount = Number(form.amount);
  if (!Object.hasOwn(ledgerTypes, form.type)) throw new Error("Pilih jenis transaksi.");
  if (!isLedgerDate(form.date)) throw new Error("Pilih tanggal transaksi yang valid.");
  if (!Number.isFinite(amount) || amount <= 0 || amount > Number.MAX_SAFE_INTEGER) {
    throw new Error("Masukkan nominal transaksi yang valid dan lebih dari nol.");
  }
  if (!Object.hasOwn(accountNames, form.account) && !keepUnassigned) throw new Error("Pilih rekening transaksi.");
  if (form.type === "transfer" && (!Object.hasOwn(accountNames, form.toAccount) || form.toAccount === form.account)) {
    throw new Error("Pilih rekening asal dan tujuan yang berbeda.");
  }
  return amount;
}

export function validateOpening(date, entries) {
  if (!isLedgerDate(date)) throw new Error("Pilih tanggal mulai yang valid.");
  const balances = {};
  for (const account of accountKeys) {
    const amount = Number(entries[account] ?? 0);
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Saldo awal harus berupa rupiah bulat, minimal nol.");
    balances[account] = amount;
  }
  if (!Number.isSafeInteger(Object.values(balances).reduce((total, amount) => total + amount, 0))) {
    throw new Error("Total saldo awal terlalu besar.");
  }
  return { type: "opening", date, balances };
}
