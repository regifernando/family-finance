export const transactionTypes = {
  expense: "Pengeluaran",
  income: "Pemasukan",
};

const defaultCategories = {
  expense: {
    makanan: "Makanan",
    transportasi: "Transportasi",
    tagihan: "Tagihan",
    belanja: "Belanja",
    pendidikan: "Pendidikan",
    kesehatan: "Kesehatan",
    hiburan: "Hiburan",
    lainnya: "Lainnya",
  },
  income: {
    gaji: "Gaji",
    usaha: "Usaha",
    bonus: "Bonus",
    hadiah: "Hadiah",
    lainnya: "Lainnya",
  },
};

export const categoryNameLimit = 60;
const normalizeName = (name) => name.trim().toLocaleLowerCase("id-ID");

export function categoryList(type, entries = {}) {
  const defaults = defaultCategories[type];
  const ids = new Set([...Object.keys(defaults), ...Object.keys(entries)]);
  return Array.from(ids, (id) => {
    const entry = entries[id];
    const name = typeof entry?.name === "string" && entry.name.trim() ? entry.name : defaults[id];
    return { id, name, archived: entry?.archived === true };
  }).filter(({ name }) => typeof name === "string");
}

export function updateCategories(type, entries, id, patch) {
  const categories = categoryList(type, entries);
  const current = categories.find((category) => category.id === id);
  const name = (patch.name ?? current?.name ?? "").trim();
  const archived = patch.archived ?? current?.archived ?? false;

  if (!name || name.length > categoryNameLimit) {
    throw new Error(`Nama kategori harus berisi 1–${categoryNameLimit} karakter.`);
  }
  if (!archived && categories.some((category) =>
    category.id !== id && !category.archived && normalizeName(category.name) === normalizeName(name)
  )) {
    throw new Error("Kategori aktif dengan nama ini sudah ada. Gunakan nama lain.");
  }
  return { ...entries, [id]: { name, archived } };
}

export function transactionCategory(item, categories) {
  const fallbackName = item.category || "Tanpa kategori";
  // Older transactions store only the original category name.
  const id = item.categoryId ?? Object.keys(defaultCategories[item.type] ?? {}).find(
    (key) => normalizeName(defaultCategories[item.type][key]) === normalizeName(fallbackName),
  );
  const current = categories.find((category) => category.id === id);
  return { key: id ? `id:${id}` : `name:${fallbackName}`, name: current?.name ?? fallbackName };
}

export function summarizeTransactions(items) {
  const summaries = {
    expense: { total: 0, categories: new Map() },
    income: { total: 0, categories: new Map() },
  };
  for (const item of items) {
    const summary = summaries[item.type];
    const { key, name } = item.resolvedCategory;
    const previous = summary.categories.get(key)?.amount ?? 0;
    summary.total += item.amount;
    summary.categories.set(key, { key, name, amount: previous + item.amount });
  }
  return summaries;
}
