import { useEffect, useRef, useState } from "react";
import { categoryNameLimit, transactionTypes } from "./categories";
import { firestoreErrorMessage } from "./firebase";

export default function AddCategoryDialog({ request, saveCategory, close }) {
  const dialogRef = useRef(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { type, onCreated, trigger } = request;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger.isConnected) trigger.focus();
    };
  }, [trigger]);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const id = await saveCategory(type, null, { name });
      onCreated(id);
      close();
    } catch (failure) {
      setError(firestoreErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="category-dialog" aria-labelledby="new-category-title"
      aria-describedby="new-category-description" onCancel={(event) => {
        event.preventDefault();
        if (!saving) close();
      }}>
      <form onSubmit={submit}>
        <h2 id="new-category-title">Tambah kategori {transactionTypes[type].toLowerCase()}</h2>
        <p id="new-category-description" className="muted">Kategori tersimpan untuk anggota keluarga.</p>
        <label>Nama kategori
          <input autoFocus required maxLength={categoryNameLimit} disabled={saving} value={name}
            onChange={(event) => { setName(event.target.value); setError(""); }} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="ledger-actions">
          <button type="button" className="link" disabled={saving} onClick={close}>Batal</button>
          <button className="primary" disabled={saving}>{saving ? "Menyimpan…" : "Tambah kategori"}</button>
        </div>
      </form>
    </dialog>
  );
}
