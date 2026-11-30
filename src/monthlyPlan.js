export const planTypes = ["income", "expense"];
export const planNameLimit = 100;
export const emptyPlan = { income: [], expense: [] };

export function readPlan(data) {
  return Object.fromEntries(planTypes.map((type) => {
    const items = Array.isArray(data[type]) ? data[type] : [];
    const ids = new Set();
    const lines = items.filter((item) => {
      if (!item || typeof item.id !== "string" || ids.has(item.id) || typeof item.name !== "string" ||
          !Number.isSafeInteger(item.amount) || item.amount <= 0 || typeof item.categoryId !== "string") return false;
      ids.add(item.id);
      return true;
    });
    return [type, lines];
  }));
}

export function legacyBudgetPlan(budgets) {
  return {
    income: [],
    expense: budgets
      .filter((budget) => Number.isSafeInteger(budget.amount) && budget.amount > 0)
      .map((budget) => ({
        id: `legacy-${budget.id}`,
        name: budget.categoryName || budget.categoryId,
        amount: budget.amount,
        categoryId: budget.categoryId,
      })),
  };
}

export function validatePlan(lines) {
  const result = { income: [], expense: [] };
  for (const type of planTypes) {
    let total = 0;
    for (const [index, item] of lines[type].entries()) {
      const name = item.name.trim();
      if (!name && String(item.amount) === "" && !item.categoryId) continue;

      const label = type === "income" ? "Pemasukan" : "Pengeluaran";
      if (!name || name.length > planNameLimit) {
        return { error: `${label}, pos ${index + 1}: isi nama, maksimal ${planNameLimit} karakter.`, rowId: item.id, type, field: "name" };
      }
      const amount = Number(item.amount);
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        return { error: `${label}, pos ${index + 1}: masukkan nominal rupiah bulat di atas nol.`, rowId: item.id, type, field: "amount" };
      }
      total += amount;
      if (!Number.isSafeInteger(total)) return { error: `Total ${label.toLowerCase()} terlalu besar.` };
      result[type].push({ id: item.id, name, amount, categoryId: item.categoryId });
    }
  }
  return { lines: result };
}

export function summarizePlan(lines) {
  return Object.fromEntries(planTypes.map((type) => {
    let total = 0;
    const categories = new Map();
    for (const { amount, categoryId } of lines[type]) {
      const value = Number(amount);
      if (!Number.isSafeInteger(value) || value <= 0) continue;
      total += value;
      if (categoryId) categories.set(categoryId, (categories.get(categoryId) ?? 0) + value);
    }
    return [type, { total, categories }];
  }));
}
