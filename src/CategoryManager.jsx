import { useState } from "react";
import { categoryNameLimit, transactionTypes } from "./categories";
import { firestoreErrorMessage } from "./firebase";

export default function CategoryManager({ categories, saveCategory }) {
  const [type, setType] = useState("expense");
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditing(null);
    setName("");
  }

  async function save(id, patch, success, clearForm) {
    setMessage(null);
    setSaving(true);
    try {
      await saveCategory(type, id, patch);
      if (clearForm) resetForm();
      setMessage({ text: success });
    } catch (error) {
      setMessage({ text: firestoreErrorMessage(error), error: true });
    } finally {
      setSaving(false);
    }
  }

  const sorted = [...categories[type]].sort((a, b) =>
    Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name, "id"),
  );

  return (
    <section className="panel category-manager">
      <h2>Kategori transaksi</h2>
      <div className="seg" role="group" aria-label="Jenis kategori">
        {Object.entries(transactionTypes).map(([key, label]) => (
          <button key={key} className={type === key ? "on" : ""} aria-pressed={type === key}
            disabled={saving} onClick={() => { setType(key); resetForm(); setMessage(null); }}>
            {label}
          </button>
        ))}
      </div>
      <form className="category-form" onSubmit={(event) => {
        event.preventDefault();
        void save(editing, { name }, editing ? "Nama kategori diperbarui." : "Kategori ditambahkan.", true);
      }}>
        <label>
          {editing ? "Ubah nama kategori" : "Nama kategori baru"}
          <input value={name} onChange={(event) => setName(event.target.value)}
            maxLength={categoryNameLimit} disabled={saving} required />
        </label>
        <button className="primary" disabled={saving}>{editing ? "Simpan nama" : "Tambah kategori"}</button>
        {editing && <button type="button" onClick={resetForm} disabled={saving}>Batal</button>}
      </form>
      {message && <p className={message.error ? "error" : "pos"} role={message.error ? "alert" : "status"}>{message.text}</p>}
      <ul className="list category-list">
        {sorted.map((category) => (
          <li key={category.id}>
            <span>
              {category.name}
              {category.archived && <small>Diarsipkan</small>}
            </span>
            <div className="category-actions">
              <button className="link" aria-label={`Ubah nama ${category.name}`} disabled={saving} onClick={() => {
                setEditing(category.id);
                setName(category.name);
                setMessage(null);
              }}>Ubah nama</button>
              <button className="link" aria-label={`${category.archived ? "Aktifkan" : "Arsipkan"} ${category.name}`}
                disabled={saving} onClick={() => void save(
                  category.id,
                  { archived: !category.archived },
                  category.archived ? "Kategori diaktifkan kembali." : "Kategori diarsipkan.",
                  editing === category.id,
                )}>
                {category.archived ? "Aktifkan kembali" : "Arsipkan"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
