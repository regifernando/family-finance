import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, runTransaction, where } from "firebase/firestore";
import { db } from "./firebase";
import { legacyBudgetPlan, readPlan } from "./monthlyPlan";

export default function useMonthlyPlan(familyRef, month) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const requestKey = `${month}:${attempt}`;
  const current = snapshot?.key === requestKey ? snapshot : { status: "loading" };

  useEffect(() => {
    let stopLegacy;
    const fail = (error) => setSnapshot({ key: requestKey, status: "error", error });
    const stopPlan = onSnapshot(doc(familyRef, "monthlyPlans", month), { includeMetadataChanges: true }, (plan) => {
      if (plan.metadata.hasPendingWrites || (plan.metadata.fromCache && !plan.exists())) return;
      if (plan.exists()) {
        stopLegacy?.();
        stopLegacy = undefined;
        const data = plan.data();
        setSnapshot({ key: requestKey, status: "ready", lines: readPlan(data), version: data.version });
        return;
      }
      if (stopLegacy) return;
      setSnapshot({ key: requestKey, status: "loading" });
      const budgets = query(collection(familyRef, "budgets"), where("month", "==", month));
      stopLegacy = onSnapshot(budgets, { includeMetadataChanges: true }, (result) => {
        if (result.metadata.fromCache && result.empty) return;
        const lines = legacyBudgetPlan(result.docs.map((entry) => ({ ...entry.data(), id: entry.id })));
        setSnapshot({ key: requestKey, status: "ready", lines, version: 0, legacy: lines.expense.length > 0 });
      }, fail);
    }, fail);

    return () => {
      stopPlan();
      stopLegacy?.();
    };
  }, [familyRef, month, requestKey]);

  async function save(lines, expectedVersion) {
    const reference = doc(familyRef, "monthlyPlans", month);
    const version = await runTransaction(db, async (transaction) => {
      const latest = await transaction.get(reference);
      const currentVersion = latest.data()?.version ?? 0;
      if (currentVersion !== expectedVersion) throw new Error("Anggaran sudah diubah anggota lain. Muat versi terbaru sebelum menyimpan.");
      const nextVersion = currentVersion + 1;
      transaction.set(reference, { ...lines, version: nextVersion });
      return nextVersion;
    });
    setSnapshot((previous) => previous?.key === requestKey && (previous.version ?? 0) <= version
      ? { key: requestKey, status: "ready", lines, version } : previous);
  }

  return { ...current, save, retry: () => setAttempt((value) => value + 1) };
}
