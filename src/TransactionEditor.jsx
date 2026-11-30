import { accountNames } from "./accounts";
import CategorySelect from "./CategorySelect";
import { ledgerTypes, originalCategoryId } from "./ledger";

export default function TransactionEditor({
  editing, form, setField, setType, activeCategories, selectedCategory, canUseCategories,
  saving, message, submit, cancel, onAddCategory,
}) {
  const isTransfer = form.type === "transfer";
  const keepCategory = !isTransfer && editing?.type === form.type && form.categoryId === originalCategoryId;
  const keepAccount = !isTransfer && editing?.type !== "transfer" && editing && !Object.hasOwn(accountNames, editing.account);
  const disabled = saving || (!isTransfer && !keepCategory && (!canUseCategories || !selectedCategory));
  const options = Object.entries(accountNames);

  return (
    <section className="panel transaction-panel" id="tambah-transaksi" tabIndex={-1}>
      <h2>{editing ? "Edit transaksi" : "Tambah transaksi"}</h2>
      <form onSubmit={submit}>
        <div className="seg transaction-types" role="group" aria-label="Jenis transaksi">
          {Object.entries(ledgerTypes).map(([type, name]) => (
            <button key={type} type="button" className={form.type === type ? "on" : ""}
              aria-pressed={form.type === type} disabled={saving} onClick={() => setType(type)}>{name}</button>
          ))}
        </div>
        <label>{isTransfer ? "Rekening asal" : "Rekening"}
          <select value={form.account} required={!keepAccount} disabled={saving}
            onChange={(event) => setField("account", event.target.value)}>
            <option value="" disabled={!keepAccount}>{keepAccount ? "Belum dipilih" : "Pilih rekening"}</option>
            {options.map(([account, name]) => <option key={account} value={account}>{name}</option>)}
          </select>
        </label>
        {isTransfer && (
          <label>Rekening tujuan
            <select value={form.toAccount} required disabled={saving}
              onChange={(event) => setField("toAccount", event.target.value)}>
              <option value="" disabled>Pilih rekening tujuan</option>
              {options.map(([account, name]) => <option key={account} value={account} disabled={account === form.account}>{name}</option>)}
            </select>
          </label>
        )}
        <label>Jumlah (Rp)
          <input type="number" min="0" step="any" value={form.amount} required disabled={saving}
            onChange={(event) => setField("amount", event.target.value)} />
        </label>
        {!isTransfer && (
          <label>Kategori
            <CategorySelect type={form.type} value={keepCategory ? originalCategoryId : selectedCategory?.id ?? ""}
              disabled={!canUseCategories || saving} onAddCategory={onAddCategory}
              onSelect={(value) => setField("categoryId", value)}>
              {!keepCategory && !selectedCategory && <option value="" disabled>
                {activeCategories.length ? "Pilih kategori aktif" : "Tidak ada kategori aktif"}
              </option>}
              {editing?.type === form.type && (
                <option value={originalCategoryId}>{editing.resolvedCategory?.name ?? editing.category ?? "Tanpa kategori"} (saat ini)</option>
              )}
              {activeCategories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </CategorySelect>
          </label>
        )}
        <label>Catatan (opsional)
          <input value={form.note} disabled={saving} onChange={(event) => setField("note", event.target.value)} />
        </label>
        <label>Tanggal
          <input type="date" min="0001-01-01" max="9999-12-31" value={form.date} required disabled={saving}
            onChange={(event) => setField("date", event.target.value)} />
        </label>
        {message && <p className={message.error ? "error" : "pos"} role={message.error ? "alert" : "status"}>{message.text}</p>}
        <button className="primary" disabled={disabled}>
          {saving ? "Menyimpan…" : editing ? "Simpan perubahan" : isTransfer ? "Simpan transfer" : "Simpan transaksi"}
        </button>
        {editing && <button type="button" className="link" disabled={saving} onClick={cancel}>Batal edit</button>}
      </form>
    </section>
  );
}
