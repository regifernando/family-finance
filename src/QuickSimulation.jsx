import { useRef, useState } from "react";
import AccountBalances from "./AccountBalances";
import AccountBalanceChart from "./AccountBalanceChart";
import CategorySelect from "./CategorySelect";
import { accountKeys, accountNames, accountValues, balanceLabels } from "./accounts";
import { transactionTypes } from "./categories";
import { simulateMonths } from "./simulation";

const fields = [
  ["date", "Tanggal"],
  ["type", "Jenis"],
  ["account", "Rekening"],
  ["categoryId", "Kategori"],
  ["note", "Catatan"],
  ["amount", "Nominal (Rp)"],
];
const balanceKeys = [...accountKeys, "total"];

function makeRow(id, date, type = "expense", account = "cash") {
  return { id, date, type, account, categoryId: "", note: "", amount: "" };
}

export default function QuickSimulation({ categories, today, formatMonth, formatAmount, onAddCategory }) {
  const [rows, setRows] = useState(() => [makeRow(1, today())]);
  const [opening, setOpening] = useState(() => accountValues(""));
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const nextId = useRef(2);
  const focusNext = useRef(null);
  const formRef = useRef(null);
  const activeCategories = Object.fromEntries(Object.entries(categories).map(([type, list]) => [
    type, list.filter((category) => !category.archived),
  ]));

  function updateRow(id, field, value) {
    setError(null);
    setRows((current) => current.map((row) => row.id === id
      ? { ...row, [field]: value, ...(field === "type" && { categoryId: "" }) }
      : row));
  }

  function addRow() {
    const id = nextId.current++;
    focusNext.current = id;
    setError(null);
    setRows((current) => {
      const previous = current.at(-1);
      return [...current, makeRow(id, previous.date || today(), previous.type, previous.account)];
    });
  }

  function removeRow(id) {
    setError(null);
    setRows((current) => current.filter((row) => row.id !== id));
  }

  function runSimulation(event) {
    event.preventDefault();
    const outcome = simulateMonths(rows, opening);
    if (outcome.error) {
      setError(outcome);
      const name = outcome.rowId ? `${outcome.field}-${outcome.rowId}` : outcome.field ?? `amount-${rows[0].id}`;
      formRef.current.elements.namedItem(name)?.focus();
      return;
    }
    setError(null);
    setResult({ ...outcome, rows, opening });
  }

  return (
    <div className="simulation">
      <section className="panel">
        <div className="simulation-heading">
          <h2>Rencana transaksi</h2>
          <p className="muted">Hitung rencana bulanan dari baris di bawah. Data simulasi bersifat sementara.</p>
        </div>
        <form ref={formRef} onSubmit={runSimulation} noValidate>
          <fieldset className="simulation-opening">
            <legend>Saldo awal (opsional)</legend>
            {Object.entries(accountNames).map(([account, name]) => (
              <label key={account}>{name} (Rp)
                <input type="number" min="0" step="1" inputMode="numeric" placeholder="0" name={`opening-${account}`}
                  aria-invalid={error?.field === `opening-${account}`} value={opening[account]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setError(null);
                    setOpening((current) => ({ ...current, [account]: value }));
                  }} />
              </label>
            ))}
          </fieldset>
          <table className="simulation-inputs" aria-label="Rencana transaksi" role="table">
            <thead role="rowgroup">
              <tr role="row">
                {fields.map(([field, label]) => <th key={field} scope="col" role="columnheader">{label}</th>)}
                <th scope="col" role="columnheader">Aksi</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map((row, index) => {
                const options = activeCategories[row.type];
                const categoryExists = options.some((category) => category.id === row.categoryId);
                const invalidField = error?.rowId === row.id ? error.field : null;
                const label = (field) => `${field} baris ${index + 1}`;
                return (
                  <tr key={row.id} role="row">
                    <td role="cell"><span className="simulation-mobile-label" aria-hidden="true">Tanggal</span>
                      <input type="date" min="0001-01-01" max="9999-12-31" aria-label={label("Tanggal")}
                      aria-invalid={invalidField === "date"} name={`date-${row.id}`} value={row.date}
                      ref={(input) => {
                        if (input && focusNext.current === row.id) {
                          focusNext.current = null;
                          input.focus();
                        }
                      }}
                      onChange={(event) => updateRow(row.id, "date", event.target.value)} /></td>
                    <td role="cell"><span className="simulation-mobile-label" aria-hidden="true">Jenis</span>
                      <select aria-label={label("Jenis")} name={`type-${row.id}`} value={row.type}
                      onChange={(event) => updateRow(row.id, "type", event.target.value)}>
                      {Object.entries(transactionTypes).map(([type, name]) => <option key={type} value={type}>{name}</option>)}
                    </select></td>
                    <td role="cell"><span className="simulation-mobile-label" aria-hidden="true">Rekening</span>
                      <select aria-label={label("Rekening")} name={`account-${row.id}`} value={row.account}
                        aria-invalid={invalidField === "account"} onChange={(event) => updateRow(row.id, "account", event.target.value)}>
                        {Object.entries(accountNames).map(([account, name]) => <option key={account} value={account}>{name}</option>)}
                      </select></td>
                    <td role="cell"><span className="simulation-mobile-label" aria-hidden="true">Kategori</span>
                      <CategorySelect type={row.type} aria-label={label("Kategori")} value={categoryExists ? row.categoryId : ""}
                        onAddCategory={onAddCategory} onSelect={(value) => updateRow(row.id, "categoryId", value)}>
                      <option value="">Tanpa kategori</option>
                      {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                      </CategorySelect></td>
                    <td role="cell" className="simulation-note"><span className="simulation-mobile-label" aria-hidden="true">Catatan</span>
                      <input aria-label={label("Catatan")} placeholder="Opsional" value={row.note}
                      onChange={(event) => updateRow(row.id, "note", event.target.value)} /></td>
                    <td role="cell"><span className="simulation-mobile-label" aria-hidden="true">Nominal (Rp)</span>
                      <input type="number" min="1" step="1" inputMode="numeric" aria-label={label("Nominal")}
                      aria-invalid={invalidField === "amount"} placeholder="0" name={`amount-${row.id}`} value={row.amount}
                      onChange={(event) => updateRow(row.id, "amount", event.target.value)} /></td>
                    <td role="cell" className="simulation-row-action"><button type="button" className="link" aria-label={label("Hapus")} disabled={rows.length === 1}
                      onClick={() => removeRow(row.id)}>Hapus</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {error && <p className="error simulation-error" role="alert">{error.error}</p>}
          <div className="simulation-actions">
            <button type="button" onClick={addRow}>+ Tambah baris</button>
            <button type="submit" className="primary">Jalankan simulasi</button>
          </div>
        </form>
      </section>

      <section className="panel simulation-results" aria-labelledby="simulation-totals">
        <h2 id="simulation-totals">Total per bulan</h2>
        {!result && <p className="muted">Jalankan simulasi untuk melihat total pemasukan dan pengeluaran.</p>}
        {result && (result.rows !== rows || result.opening !== opening) && <p className="muted" role="status">Input berubah. Jalankan ulang untuk memperbarui total.</p>}
        {result && (
          <AccountBalances balances={result.closing} formatAmount={formatAmount} label="Saldo akhir simulasi" />
        )}
        {result?.months.length > 0 && (
          <AccountBalanceChart points={result.months} formatMonth={formatMonth} formatAmount={formatAmount} />
        )}
        {result?.months.length > 0 && (
          <table className="simulation-totals" aria-label="Hasil simulasi per bulan" role="table">
            <thead role="rowgroup">
              <tr role="row">
                {["Bulan", "Pemasukan", "Pengeluaran", "Selisih", ...balanceKeys.map((key) => balanceLabels[key])].map((label) => (
                  <th key={label} scope="col" role="columnheader">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody aria-live="polite" role="rowgroup">
              {result.months.map(({ month, income, expense, balances }) => (
                <tr key={month} role="row">
                  <th scope="row" role="rowheader">{formatMonth(month)}</th>
                  <td role="cell"><span className="simulation-mobile-label">Pemasukan</span><span className="pos">{formatAmount(income)}</span></td>
                  <td role="cell"><span className="simulation-mobile-label">Pengeluaran</span><span className="neg">{formatAmount(expense)}</span></td>
                  <td role="cell">
                    <span className="simulation-mobile-label">Selisih</span>
                    <span className={income < expense ? "neg" : "pos"}>{formatAmount(income - expense)}</span>
                  </td>
                  {balanceKeys.map((account) => (
                    <td key={account} role="cell">
                      <span className="simulation-mobile-label">{balanceLabels[account]}</span>
                      <span className={balances[account] < 0 ? "neg" : "pos"}>{formatAmount(balances[account])}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
