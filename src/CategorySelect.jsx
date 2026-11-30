const addOption = "@add-category";

export default function CategorySelect({ type, onSelect, onAddCategory, children, ...props }) {
  function change(event) {
    const { value } = event.currentTarget;
    if (value === addOption) {
      onAddCategory?.(type, onSelect, event.currentTarget);
    } else {
      onSelect(value);
    }
  }

  return (
    <select {...props} onChange={change}>
      {children}
      {onAddCategory && <option value={addOption}>+ Tambah kategori…</option>}
    </select>
  );
}
