import { useState } from "react";
import { accountNames } from "./accounts";
import { firestoreErrorMessage } from "./firebase";
import { validateOpening } from "./ledger";

export default function OpeningBalanceEditor({ opening, today, saveOpening }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const formKey = opening ? JSON.stringify([opening.date, opening.balances]) : "new";

  async function commit(value) {
    setBusy(true);
    setMessage(null);
    try {
      await saveOpening(value);
      setMessage({ text: value ? "Saldo awal disimpan." : "Saldo awal dihapus." });
    } catch (error) {
      setMessage({ error: true, text: firestoreErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      void commit(validateOpening(values.date, values));
    } catch (error) {
      setMessage({ error: true, text: error.message });
    }
  }

  return (
    <details className="panel opening-editor">
      <summary>Atur saldo awal {opening && <span className="muted">· sejak {opening.date.split("-").reverse().join("/")}</span>}</summary>
      <p className="muted">Isi saldo sebelum transaksi pada tanggal mulai. Riwayat sebelum tanggal itu tetap tersedia di laporan bulanannya.</p>
      <form key={formKey} onSubmit={submit}>
        <div className="opening-fields">
          <label>Tanggal mulai
            <input name="date" type="date" min="0001-01-01" max="9999-12-31" required disabled={busy}
              defaultValue={opening?.date ?? today()} />
          </label>
          {Object.entries(accountNames).map(([account, name]) => (
            <label key={account}>{name} (Rp)
              <input name={account} type="number" min="0" step="1" inputMode="numeric" placeholder="0" disabled={busy}
                defaultValue={opening?.balances?.[account] ?? ""} />
            </label>
          ))}
        </div>
        <div className="ledger-actions">
          <button className="primary" disabled={busy}>Simpan saldo awal</button>
          {opening && <button type="button" className="link" disabled={busy}
            onClick={() => window.confirm("Hapus pengaturan saldo awal keluarga?") && void commit(null)}>Hapus saldo awal</button>}
        </div>
      </form>
      {message && <p className={message.error ? "error" : "pos"} role={message.error ? "alert" : "status"}>{message.text}</p>}
    </details>
  );
}
