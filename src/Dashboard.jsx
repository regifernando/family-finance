import { useEffect, useMemo, useState } from "react";
import { signOut } from "firebase/auth";
import { collection, deleteDoc, deleteField, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import AccountBalances from "./AccountBalances";
import AccountBalanceChart from "./AccountBalanceChart";
import AddCategoryDialog from "./AddCategoryDialog";
import BrandMark from "./BrandMark";
import CategoryManager from "./CategoryManager";
import FinanceCharts from "./FinanceCharts";
import MonthlyPlanPage from "./MonthlyPlanPage";
import OpeningBalanceEditor from "./OpeningBalanceEditor";
import PlanSummary, { PlanNotice } from "./PlanSummary";
import QuickSimulation from "./QuickSimulation";
import TransactionEditor from "./TransactionEditor";
import { categoryList, summarizeTransactions, transactionCategory, transactionTypes, updateCategories } from "./categories";
import { accountNames, isLedgerDate, openingBalanceId, recentAccountBalances } from "./accounts";
import { auth, db, firestoreErrorMessage } from "./firebase";
import { ledgerTypes, originalCategoryId, transactionChanged, validateTransaction } from "./ledger";
import useMonthlyPlan from "./useMonthlyPlan";

const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const monthFormatter = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const localDate = (date) => new Date(`${date}T00:00:00`);
const formatMonth = (month) => monthFormatter.format(localDate(`${month}-01`));
const views = { dashboard: "Dashboard", plan: "Anggaran bulanan", simulation: "Simulasi cepat", categories: "Kelola kategori" };

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function emptyTransaction() {
  return { type: "expense", account: "", toAccount: "", amount: "", categoryId: "", note: "", date: today() };
}

export default function Dashboard({ user, familyId }) {
  const [family, setFamily] = useState(null);
  const [items, setItems] = useState(null);
  const [settings, setSettings] = useState(null);
  const [categoryError, setCategoryError] = useState(null);
  const [categoryLoadAttempt, setCategoryLoadAttempt] = useState(0);
  const [categoryRequest, setCategoryRequest] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [transactionError, setTransactionError] = useState("");
  const [editorMessage, setEditorMessage] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingAccount, setSavingAccount] = useState(null);
  const [view, setView] = useState("dashboard");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [planDirty, setPlanDirty] = useState(false);
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [form, setForm] = useState(emptyTransaction);

  const familyRef = useMemo(() => doc(db, "families", familyId), [familyId]);
  const transactionCollection = useMemo(() => collection(familyRef, "transactions"), [familyRef]);
  const categorySettings = useMemo(() => collection(familyRef, "categorySettings"), [familyRef]);
  const plan = useMonthlyPlan(familyRef, month);

  useEffect(() => onSnapshot(familyRef, (snapshot) => setFamily(snapshot.data()),
    (error) => setHistoryError(firestoreErrorMessage(error))), [familyRef]);

  useEffect(() => onSnapshot(query(transactionCollection, orderBy("date", "desc")), (snapshot) => {
    setItems(snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })));
  }, (error) => setHistoryError(firestoreErrorMessage(error))), [transactionCollection]);

  useEffect(() => onSnapshot(categorySettings, { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache || !snapshot.empty) {
      setSettings(Object.fromEntries(snapshot.docs.map((entry) => [entry.id, entry.data().entries])));
    }
  }, setCategoryError), [categorySettings, categoryLoadAttempt]);

  const categories = useMemo(() => ({
    expense: categoryList("expense", settings?.expense),
    income: categoryList("income", settings?.income),
  }), [settings]);
  const canUseCategories = !!settings && !categoryError;
  const onAddCategory = canUseCategories
    ? (type, onCreated, trigger) => setCategoryRequest({ type, onCreated, trigger })
    : undefined;
  const monthItems = useMemo(() => (items ?? [])
    .filter((item) => Object.hasOwn(transactionTypes, item.type) && typeof item.date === "string" && item.date.startsWith(month))
    .map((item) => ({
      ...item,
      resolvedCategory: transactionCategory(item, categories[item.type]),
    })), [items, month, categories]);
  const monthTransfers = useMemo(() => (items ?? []).filter((item) =>
    item.type === "transfer" && typeof item.date === "string" && item.date.startsWith(month)), [items, month]);
  const summary = useMemo(() => summarizeTransactions(monthItems), [monthItems]);
  const opening = items?.find((item) => item.id === openingBalanceId && item.type === "opening" && isLedgerDate(item.date));
  const accountHistory = useMemo(() => items ? recentAccountBalances(items, month, opening) : [], [items, month, opening]);
  const accountBalances = accountHistory.at(-1)?.balances;
  const balance = summary.income.total - summary.expense.total;
  const label = formatMonth(month);
  const activeCategories = (categories[form.type] ?? []).filter((category) => !category.archived);
  const selectedCategory = form.categoryId
    ? activeCategories.find((category) => category.id === form.categoryId)
    : activeCategories[0];
  const filteredByType = typeFilter === "transfer" ? [] : typeFilter ? monthItems.filter((item) => item.type === typeFilter) : monthItems;
  const historyCategories = new Map(filteredByType.map((item) => [
    `${item.type}:${item.resolvedCategory.key}`,
    typeFilter ? item.resolvedCategory.name : `${item.resolvedCategory.name} · ${transactionTypes[item.type]}`,
  ]));
  const selectedFilter = historyCategories.has(categoryFilter) ? categoryFilter : "";
  const filteredHistory = selectedFilter ? filteredByType.filter(
    (item) => `${item.type}:${item.resolvedCategory.key}` === selectedFilter,
  ) : filteredByType;
  const history = !selectedFilter && (!typeFilter || typeFilter === "transfer")
    ? [...filteredHistory, ...monthTransfers].sort((a, b) => b.date.localeCompare(a.date))
    : filteredHistory;

  function setField(key, value) {
    setEditorMessage(null);
    setForm((current) => ({
      ...current, [key]: value,
      ...(key === "account" && value === current.toAccount && { toAccount: "" }),
    }));
  }

  function setType(type) {
    if (form.type === type) return;
    setEditorMessage(null);
    setForm((current) => ({ ...current, type, categoryId: editing?.type === type ? originalCategoryId : "" }));
  }

  function editTransaction(item) {
    setEditing(item);
    setEditorMessage(null);
    setForm({
      type: item.type, amount: String(item.amount), date: item.date, note: item.note ?? "",
      account: Object.hasOwn(accountNames, item.account) ? item.account : "",
      toAccount: item.toAccount ?? "", categoryId: originalCategoryId,
    });
    document.getElementById("tambah-transaksi")?.focus();
  }

  function cancelEdit() {
    setEditing(null);
    setForm(emptyTransaction());
    setEditorMessage(null);
  }

  function navigate(nextView) {
    if (view === nextView) return;
    setView(nextView);
    window.scrollTo(0, 0);
  }

  function changeMonth(nextMonth) {
    if (!/^\d{4}-\d{2}$/.test(nextMonth) || nextMonth === month) return;
    if (planDirty && !window.confirm("Batalkan perubahan anggaran yang belum disimpan dan pindah bulan?")) return;
    setPlanDirty(false);
    setMonth(nextMonth);
    setCategoryFilter("");
  }

  async function saveCategory(type, id, patch) {
    const settingsRef = doc(categorySettings, type);
    const categoryId = id ?? doc(categorySettings).id;
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(settingsRef);
      const entries = updateCategories(type, snapshot.data()?.entries ?? {}, categoryId, patch);
      transaction.set(settingsRef, { entries });
    });
    return categoryId;
  }

  async function saveTransaction(event) {
    event.preventDefault();
    setEditorMessage(null);
    const isTransfer = form.type === "transfer";
    const keepCategory = !isTransfer && editing?.type === form.type && form.categoryId === originalCategoryId;
    const keepUnassigned = !isTransfer && editing && !Object.hasOwn(accountNames, editing.account) && form.account === "";
    setSaving(true);
    try {
      const amount = validateTransaction(form, keepUnassigned);
      if (!isTransfer && !keepCategory && (!settings || categoryError || !selectedCategory)) {
        throw new Error("Pilih kategori transaksi yang aktif.");
      }
      const transactionRef = editing ? doc(transactionCollection, editing.id) : doc(transactionCollection);
      await runTransaction(db, async (transaction) => {
        if (editing) {
          const current = (await transaction.get(transactionRef)).data();
          if (transactionChanged(editing, current)) throw new Error("Transaksi sudah berubah. Buka kembali dari Riwayat.");
        }
        const data = { type: form.type, amount, account: form.account, note: form.note, date: form.date };
        if (isTransfer) {
          data.toAccount = form.toAccount;
        } else if (!keepCategory) {
          const snapshot = await transaction.get(doc(categorySettings, form.type));
          const category = categoryList(form.type, snapshot.data()?.entries)
            .find((entry) => entry.id === selectedCategory.id && !entry.archived);
          if (!category) throw new Error("Kategori sudah diarsipkan. Pilih kategori lain.");
          data.category = category.name;
          data.categoryId = category.id;
        }
        if (editing) {
          if (keepUnassigned) delete data.account;
          if (!isTransfer) data.toAccount = deleteField();
          if (isTransfer) {
            data.category = deleteField();
            data.categoryId = deleteField();
          }
          transaction.update(transactionRef, data);
        } else {
          transaction.set(transactionRef, {
            ...data, by: user.displayName || user.email || user.uid, uid: user.uid, createdAt: serverTimestamp(),
          });
        }
      });
      setEditorMessage({ text: editing ? "Perubahan disimpan." : isTransfer ? "Transfer disimpan." : "Transaksi disimpan." });
      setForm((current) => editing ? emptyTransaction() : { ...current, amount: "", note: "" });
      setEditing(null);
      if (!planDirty) setMonth(form.date.slice(0, 7));
      setTypeFilter("");
      setCategoryFilter("");
    } catch (error) {
      setEditorMessage({ error: true, text: firestoreErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  function saveOpening(value) {
    const reference = doc(transactionCollection, openingBalanceId);
    return value ? setDoc(reference, value) : deleteDoc(reference);
  }

  async function removeTransaction(id) {
    if (!window.confirm("Hapus transaksi ini?")) return;
    setTransactionError("");
    try {
      await deleteDoc(doc(transactionCollection, id));
      if (editing?.id === id) cancelEdit();
    } catch (error) {
      setTransactionError(firestoreErrorMessage(error));
    }
  }

  async function changeAccount(id, account) {
    if (!Object.hasOwn(accountNames, account)) return;
    setTransactionError("");
    setSavingAccount(id);
    try {
      await updateDoc(doc(transactionCollection, id), { account });
    } catch (error) {
      setTransactionError(firestoreErrorMessage(error));
    } finally {
      setSavingAccount(null);
    }
  }

  function reloadCategories() {
    setCategoryError(null);
    setSettings(null);
    setCategoryLoadAttempt((attempt) => attempt + 1);
  }

  return (
    <div className="app">
      <aside className="app-sidebar">
        <div className="app-brand">
          <BrandMark />
          <span>Keuangan <br />Keluarga</span>
        </div>
        <nav className="dashboard-nav" aria-label="Halaman keluarga">
          {Object.entries(views).map(([key, name]) => (
            <button key={key} className={view === key ? "on" : ""} aria-current={view === key ? "page" : undefined}
              type="button" onClick={() => navigate(key)}>
              <span className={`nav-icon nav-icon-${key}`} aria-hidden="true" />{name}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          {user.displayName && <span className="sidebar-user" title={user.displayName}>{user.displayName}</span>}
          <button type="button" className="link" onClick={() => signOut(auth)}>Keluar</button>
        </div>
      </aside>
      <main className="workspace">
        <header className="workspace-header">
          <div>
            <p className="workspace-family">{family?.name || "Keuangan Keluarga"}</p>
            <h1>{views[view]}</h1>
            <p className="workspace-meta">Kode keluarga <b>{familyId}</b> · {family?.members?.length ?? 1} anggota</p>
          </div>
          {(view === "dashboard" || view === "plan") && (
            <div className="workspace-actions">
              <label className="period-control">
                <span>Bulan</span>
                <input type="month" value={month} onChange={(event) => changeMonth(event.target.value)} />
              </label>
              {view === "dashboard" && <a className="primary-action" href="#tambah-transaksi">+ Catat transaksi</a>}
            </div>
          )}
        </header>

        <div hidden={view !== "simulation"}>
          <QuickSimulation categories={categories} today={today} formatMonth={formatMonth} formatAmount={currency.format}
            onAddCategory={onAddCategory} />
        </div>
        <div hidden={view !== "plan"}>
          <MonthlyPlanPage key={month} plan={plan} actual={items ? summary : null} categories={categories} label={label}
            formatAmount={currency.format} setDirty={setPlanDirty} onAddCategory={onAddCategory} />
        </div>

        {view !== "simulation" && categoryError && (
          <div className="panel category-warning">
            <p className="error" role="alert">
              {categoryError.code === "permission-denied"
                ? "Firestore menolak akses kategori. Publikasikan firestore.rules terbaru untuk mengizinkan akses anggota keluarga."
                : `Kategori keluarga gagal dimuat. ${firestoreErrorMessage(categoryError)}`}
            </p>
            {categoryError.code === "permission-denied" && (
              <a href={`https://console.firebase.google.com/project/${db.app.options.projectId}/firestore/databases/-default-/security/rules`}
                target="_blank" rel="noreferrer">Buka Firestore Rules</a>
            )}
            <button className="link" onClick={reloadCategories}>Muat ulang kategori</button>
          </div>
        )}
        {view === "categories" ? (
          settings && !categoryError ? <CategoryManager categories={categories} saveCategory={saveCategory} />
            : !categoryError && <p role="status">Memuat kategori keluarga…</p>
        ) : view === "dashboard" && (
          <>
            {historyError && <p className="error" role="alert">Data keluarga gagal dimuat. {historyError}</p>}
            <section className="account-overview">
              <div className="section-heading">
                <h2>Saldo rekening</h2>
                <p className="muted">Hingga {label}</p>
              </div>
              <AccountBalances balances={accountBalances} formatAmount={currency.format} label={`Saldo rekening hingga ${label}`} />
              {!!accountBalances?.unassignedCount && (
                <p className="muted account-note">
                  Total mencakup {accountBalances.unassignedCount} transaksi tanpa rekening dengan selisih {currency.format(accountBalances.unassigned)}.
                  {" "}Pilih rekening pada transaksi tersebut di Riwayat.
                </p>
              )}
              {items && <OpeningBalanceEditor opening={opening} today={today} saveOpening={saveOpening} />}
            </section>
            <section className="balance month-balances" aria-label={`Arus kas ${label}`}>
              <div><span className="balance-marker marker-income" aria-hidden="true">↘</span><span className="muted">Pemasukan bulan ini</span><strong className="pos">{items ? currency.format(summary.income.total) : "—"}</strong></div>
              <div><span className="balance-marker marker-expense" aria-hidden="true">↗</span><span className="muted">Pengeluaran bulan ini</span><strong className="neg">{items ? currency.format(summary.expense.total) : "—"}</strong></div>
              <div><span className="balance-marker marker-net" aria-hidden="true">=</span><span className="muted">Selisih bulan ini</span><strong className={balance < 0 ? "neg" : "pos"}>{items ? currency.format(balance) : "—"}</strong></div>
            </section>
            {items && (
              <FinanceCharts items={monthItems} month={month} summary={summary} formatAmount={currency.format}
                accountChart={<AccountBalanceChart points={items.length ? accountHistory : []} formatMonth={formatMonth} formatAmount={currency.format} />} />
            )}
            <section className="panel plan-dashboard">
              <div className="section-heading">
                <h2>Anggaran bulanan</h2>
                <button type="button" className="link" onClick={() => navigate("plan")}>Buka anggaran →</button>
              </div>
              {plan.status === "ready" ? (
                plan.lines.income.length || plan.lines.expense.length
                  ? <PlanSummary lines={plan.lines} actual={items ? summary : null} formatAmount={currency.format} />
                  : <p className="muted">Belum ada rencana untuk {label}.</p>
              ) : <PlanNotice plan={plan} />}
            </section>

            {transactionError && <p className="error" role="alert">{transactionError}</p>}
            <div className="cols">
              <TransactionEditor editing={editing} form={form} setField={setField} setType={setType}
                activeCategories={activeCategories} selectedCategory={selectedCategory} canUseCategories={canUseCategories}
                onAddCategory={onAddCategory} saving={saving} message={editorMessage} submit={saveTransaction} cancel={cancelEdit} />
              <section className="panel history-panel">
                <h2>Riwayat {label}</h2>
                <div className="history-filters">
                  <label>Jenis
                    <select value={typeFilter} onChange={(event) => {
                      setTypeFilter(event.target.value);
                      setCategoryFilter("");
                    }}>
                      <option value="">Semua jenis</option>
                      {Object.entries(ledgerTypes).map(([type, name]) => <option key={type} value={type}>{name}</option>)}
                    </select>
                  </label>
                  <label>Kategori
                    <select value={selectedFilter} disabled={typeFilter === "transfer"} onChange={(event) => setCategoryFilter(event.target.value)}>
                      <option value="">Semua kategori</option>
                      {Array.from(historyCategories, ([key, name]) => <option key={key} value={key}>{name}</option>)}
                    </select>
                  </label>
                </div>
                {!items && !historyError && <p className="muted" role="status">Memuat transaksi…</p>}
                {items && history.length === 0 && <p className="muted">Belum ada transaksi untuk pilihan ini.</p>}
                <ul className="list">
                  {history.map((item) => (
                    <li key={item.id}>
                      <div>
                        <b>{item.type === "transfer" ? "Transfer" : item.resolvedCategory.name}</b>
                        {item.note && <span className="muted"> · {item.note}</span>}
                        <small>{dayFormatter.format(localDate(item.date))} oleh {item.by}</small>
                        {item.type === "transfer" ? (
                          <small>{accountNames[item.account]} → {accountNames[item.toAccount]}</small>
                        ) : (
                          <label className="transaction-account">Rekening
                            <select value={Object.hasOwn(accountNames, item.account) ? item.account : ""}
                              disabled={savingAccount !== null || saving}
                              onChange={(event) => void changeAccount(item.id, event.target.value)}>
                              <option value="" disabled>Belum dipilih</option>
                              {Object.entries(accountNames).map(([account, name]) => <option key={account} value={account}>{name}</option>)}
                            </select>
                          </label>
                        )}
                      </div>
                      <div className="amt">
                        <strong className={item.type === "income" ? "pos" : item.type === "expense" ? "neg" : ""}>
                          {item.type === "income" ? "+" : item.type === "expense" ? "−" : ""}{currency.format(item.amount)}
                        </strong>
                        <div className="ledger-actions history-actions">
                          <button type="button" className="link" disabled={saving || savingAccount === item.id}
                            aria-label={`Edit ${item.resolvedCategory?.name ?? "transfer"}`} onClick={() => editTransaction(item)}>Edit</button>
                          <button type="button" className="link" disabled={saving || savingAccount === item.id}
                            onClick={() => removeTransaction(item.id)}>Hapus</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </main>
      {categoryRequest && <AddCategoryDialog request={categoryRequest} saveCategory={saveCategory} close={() => setCategoryRequest(null)} />}
    </div>
  );
}
