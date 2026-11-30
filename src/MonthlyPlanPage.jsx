import { useRef, useState } from "react";
import CategorySelect from "./CategorySelect";
import { emptyPlan, planNameLimit, planTypes, summarizePlan, validatePlan } from "./monthlyPlan";
import PlanSummary, { PlanComparison, PlanNotice } from "./PlanSummary";

const planLabels = { income: "Pemasukan", expense: "Pengeluaran" };
const blankRow = (id) => ({ id, name: "", categoryId: "", amount: "" });
const displayedRows = (type, lines) => lines[type].length ? lines[type] : [blankRow(`blank-${type}`)];

export default function MonthlyPlanPage({ plan, actual, categories, label, formatAmount, setDirty, onAddCategory }) {
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const lines = draft?.lines ?? plan.lines ?? emptyPlan;
  const totals = summarizePlan(lines);
  const conflict = draft && plan.status === "ready" && draft.version !== plan.version;

  function changeRows(type, update) {
    setMessage(null);
    setDirty(true);
    setDraft((current) => {
      const source = current?.lines ?? plan.lines;
      return {
        version: current?.version ?? plan.version,
        lines: { ...source, [type]: update(displayedRows(type, source)) },
      };
    });
  }

  function changeRow(type, id, field, value) {
    changeRows(type, (items) => items.map((item) => item.id === id ? { ...item, [field]: value } : item));
  }

  function addRow(type) {
    const id = crypto.randomUUID();
    changeRows(type, (items) => [...items, blankRow(id)]);
    requestAnimationFrame(() => formRef.current?.elements.namedItem(`${type}-${id}-name`)?.focus());
  }

  function discard() {
    setDraft(null);
    setDirty(false);
    setMessage(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (!draft || saving || conflict) return;
    setMessage(null);
    const result = validatePlan(lines);
    if (result.error) {
      setMessage(result);
      if (result.rowId) formRef.current.elements.namedItem(`${result.type}-${result.rowId}-${result.field}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await plan.save(result.lines, draft.version);
      discard();
      setMessage({ text: "Anggaran bulanan disimpan." });
    } catch (error) {
      setMessage({ error: error.message });
    } finally {
      setSaving(false);
    }
  }

  if (plan.status !== "ready") return <section className="panel"><h2>Anggaran {label}</h2><PlanNotice plan={plan} /></section>;

  return (
    <div className="monthly-plan">
      <PlanSummary lines={lines} actual={actual} formatAmount={formatAmount} />
      {plan.legacy && <p className="muted plan-notice">Batas kategori dari anggaran lama sudah muncul sebagai pos pengeluaran. Simpan untuk memakai daftar ini sebagai anggaran bulanan.</p>}
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="plan-columns">
          {planTypes.map((type) => (
            <section className={`panel plan-list plan-list-${type}`} aria-labelledby={`plan-${type}`} key={type}>
              <div className="plan-list-heading">
                <h2 id={`plan-${type}`}>Rencana {planLabels[type].toLowerCase()}</h2>
                <strong>{formatAmount(totals[type].total)}</strong>
              </div>
              <div className="plan-row plan-row-head" aria-hidden="true">
                <span>Nama pos</span><span>Kategori</span><span>Nominal (Rp)</span>
              </div>
              <div className="plan-rows">
                {displayedRows(type, lines).map((item, index) => {
                  const position = `${planLabels[type].toLowerCase()} ${index + 1}`;
                  const options = categories[type].filter(({ id, archived }) => !archived || id === item.categoryId);
                  const hasCategory = !item.categoryId || options.some(({ id }) => id === item.categoryId);
                  const invalidField = message?.rowId === item.id && message?.type === type ? message.field : null;
                  const prefix = `${type}-${item.id}`;
                  return (
                    <div className="plan-row" key={item.id} role="group" aria-label={`Pos ${position}`}>
                      <label className="plan-name">
                        <span>Nama pos</span>
                        <input name={`${prefix}-name`} aria-label={`Nama pos ${position}`} aria-invalid={invalidField === "name"}
                          placeholder={type === "income" ? "Mis. Gaji" : "Mis. WiFi"} maxLength={planNameLimit}
                          value={item.name} disabled={saving} onChange={(event) => changeRow(type, item.id, "name", event.target.value)} />
                      </label>
                      <label className="plan-category">
                        <span>Kategori</span>
                        <CategorySelect type={type} aria-label={`Kategori ${position}`} value={item.categoryId} disabled={saving}
                          onAddCategory={onAddCategory} onSelect={(value) => changeRow(type, item.id, "categoryId", value)}>
                          <option value="">Tanpa kategori</option>
                          {!hasCategory && <option value={item.categoryId}>Kategori tersimpan</option>}
                          {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                        </CategorySelect>
                      </label>
                      <label className="plan-amount">
                        <span>Nominal (Rp)</span>
                        <input name={`${prefix}-amount`} type="number" min="1" step="1" inputMode="numeric" placeholder="0"
                          aria-label={`Nominal ${position}`} aria-invalid={invalidField === "amount"} value={item.amount} disabled={saving}
                          onChange={(event) => changeRow(type, item.id, "amount", event.target.value)} />
                      </label>
                      <button type="button" className="link plan-remove" aria-label={`Hapus pos ${position}`}
                        disabled={saving || (!item.name && !item.amount && !item.categoryId && lines[type].length === 0)}
                        onClick={() => changeRows(type, (items) => items.filter(({ id }) => id !== item.id))}>×</button>
                    </div>
                  );
                })}
              </div>
              <button type="button" className="plan-add" disabled={saving} onClick={() => addRow(type)}>
                + Tambah pos {planLabels[type].toLowerCase()}
              </button>
            </section>
          ))}
        </div>
        <div className="panel plan-save">
          <div>
            {message && <p className={message.error ? "error" : "pos"} role={message.error ? "alert" : "status"}>{message.error ?? message.text}</p>}
            {conflict && <p className="error" role="alert">Anggaran berubah di perangkat lain. Gunakan versi terbaru untuk melanjutkan.</p>}
            {!message && !conflict && <p className="muted">{draft ? "Ada perubahan yang belum disimpan." : "Pilih kategori untuk membandingkan rencana dengan transaksi aktual."}</p>}
          </div>
          <div className="ledger-actions">
            {draft && <button type="button" className="link" disabled={saving} onClick={discard}>
              {conflict ? "Gunakan versi terbaru" : "Batalkan perubahan"}
            </button>}
            <button className="primary" disabled={!draft || saving || !!conflict}>{saving ? "Menyimpan…" : "Simpan anggaran"}</button>
          </div>
        </div>
      </form>
      <PlanComparison lines={lines} actual={actual} categories={categories} formatAmount={formatAmount} />
    </div>
  );
}
