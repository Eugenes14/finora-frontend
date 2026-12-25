"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, CircleAlert, Pencil, PiggyBank, Plus, Power, Wallet } from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Dropdown } from "@/components/Dropdown";
import { CategoryIcon, Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./budgets.module.css";
import {
  CATEGORY_MAP,
  budgetUsage,
  formatDateLong,
  formatIDR,
  formatMonthYear,
  formatPercent,
  monthKey,
  parseDateInput,
  type Budget,
  type CategoryId,
} from "@/lib/finance";
import { createBudget, setBudgetStatus, updateBudget } from "@/lib/store";

function monthKeyDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

export default function BudgetsPage() {
  const { budgets, transactions, categories, refresh, notify } = useFinora();
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const activeKey = monthKey(viewMonth);
  const monthBudgets = useMemo(
    () => budgets.filter((budget) => monthKey(budget.periodStart) === activeKey).sort((a, b) => (a.status === b.status ? 0 : a.status === "active" ? -1 : 1)),
    [budgets, activeKey],
  );
  const activeBudgets = monthBudgets.filter((budget) => budget.status === "active");
  const usages = useMemo(() => new Map(budgets.map((budget) => [budget.id, budgetUsage(budget, transactions)])), [budgets, transactions]);
  const totalLimit = activeBudgets.reduce((sum, budget) => sum + budget.amountLimit, 0);
  const overCount = activeBudgets.filter((budget) => (usages.get(budget.id)?.percent ?? 0) >= 100).length;
  const history = useMemo(
    () =>
      [...budgets]
        .sort((a, b) => new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime() || a.name.localeCompare(b.name))
        .slice(0, showAllHistory ? budgets.length : 7),
    [budgets, showAllHistory],
  );
  const historyTotal = budgets.length;

  function openCreate() {
    setEditing(null);
    setName("");
    setCategoryId("");
    setAmountRaw("");
    setMonth(activeKey);
    setError("");
    setModalOpen(true);
  }

  function openEdit(budget: Budget) {
    setEditing(budget);
    setName(budget.name);
    setCategoryId(budget.categoryId ?? "");
    setAmountRaw(String(budget.amountLimit));
    setMonth(monthKey(budget.periodStart));
    setError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const amount = amountRaw ? Number(amountRaw) : 0;
    if (!name.trim()) {
      setError("Nama anggaran wajib diisi.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Batas anggaran harus lebih besar dari 0.");
      return;
    }
    if (!parseDateInput(`${month}-01`)) {
      setError("Periode anggaran tidak valid.");
      return;
    }
    const payload = { name, categoryId: (categoryId || null) as CategoryId | null, amountLimit: amount, month };
    setSaving(true);
    try {
      if (editing) {
        await updateBudget(editing.id, payload);
        notify("Anggaran berhasil diperbarui.");
      } else {
        await createBudget(payload);
        notify("Anggaran baru berhasil dibuat.");
      }
      refresh();
      setViewMonth(monthKeyDate(month));
      setModalOpen(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Anggaran belum berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(budget: Budget) {
    setBusyId(budget.id);
    try {
      const next = await setBudgetStatus(budget.id, budget.status === "active" ? "inactive" : "active");
      refresh();
      notify(next.status === "active" ? `Anggaran "${next.name}" diaktifkan kembali.` : `Anggaran "${next.name}" dinonaktifkan.`);
    } catch (statusError) {
      notify(statusError instanceof Error ? statusError.message : "Status anggaran belum berhasil diubah.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function shiftMonth(delta: number) {
    setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Anggaran <em>bulanan.</em>
          </h1>
          <p className={ui.pageSub}>Tetapkan batas pengeluaran per kategori atau total keseluruhan, pantau pemakaian, dan bandingkan dengan periode sebelumnya.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={openCreate}>
            <Plus size={16} />
            Buat anggaran
          </button>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.periodBar}`} aria-label="Pilih periode anggaran">
        <div className={styles.monthNav}>
          <button type="button" className={ui.iconButton} onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya">
            <ChevronLeft size={16} />
          </button>
          <div className={styles.monthLabel}>
            <span className={styles.monthCaption}>Periode anggaran</span>
            <strong>{formatMonthYear(viewMonth)}</strong>
          </div>
          <button type="button" className={ui.iconButton} onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya">
            <ChevronRight size={16} />
          </button>
          {activeKey !== monthKey(new Date()) && (
            <button type="button" className={`${ui.button} ${ui.ghost} ${ui.small}`} onClick={() => { const now = new Date(); setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1)); }}>
              Bulan ini
            </button>
          )}
        </div>
        <div className={styles.periodStats}>
          <div>
            <span>Anggaran aktif</span>
            <strong>{activeBudgets.length}</strong>
          </div>
          <div>
            <span>Total batas aktif</span>
            <strong className="num">{formatIDR(totalLimit)}</strong>
          </div>
          <div>
            <span>Melewati batas</span>
            <strong className={overCount > 0 ? styles.overText : ""}>{overCount}</strong>
          </div>
        </div>
      </section>

      {monthBudgets.length === 0 ? (
        <section className={`${ui.panel} ${ui.panelPad} ${styles.emptyPanel}`}>
          <div className={ui.empty}>
            <span className={ui.emptyIcon}>
              <PiggyBank size={20} />
            </span>
            <p className={ui.emptyTitle}>Belum ada anggaran untuk {formatMonthYear(viewMonth)}</p>
            <p className={ui.emptyText}>Buat batas pengeluaran bulanan per kategori atau total keseluruhan agar pemakaian mudah dipantau.</p>
            <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={openCreate}>
              <Plus size={14} /> Buat anggaran bulan ini
            </button>
          </div>
        </section>
      ) : (
        <section className={styles.grid} aria-label="Daftar anggaran bulan terpilih">
          {monthBudgets.map((budget) => {
            const usage = usages.get(budget.id) ?? { spent: 0, remaining: budget.amountLimit, percent: 0 };
            const meta = budget.categoryId ? CATEGORY_MAP[budget.categoryId] : null;
            const inactive = budget.status !== "active";
            const over = usage.percent >= 100;
            const near = usage.percent >= 80 && !over;
            const statusLabel = inactive ? "Nonaktif" : over ? "Melewati batas" : near ? "Hampir penuh" : "Aman";
            const statusClass = inactive ? ui.badgeNeutral : over ? ui.badgeDanger : near ? ui.badgeWarning : ui.badgeSuccess;
            const fillColor = inactive ? "#93a398" : over ? "var(--danger)" : near ? "var(--gold)" : meta?.color ?? "var(--sage)";
            const busy = busyId === budget.id;
            return (
              <article key={budget.id} className={`${ui.panel} ${styles.budgetCard} ${inactive ? styles.budgetInactive : ""}`}>
                <div className={styles.cardHead}>
                  <div className={styles.cardIdentity}>
                    <span className={styles.cardIcon} style={{ background: meta?.soft ?? "var(--sage-soft)", color: meta?.color ?? "var(--forest)" }}>
                      {meta ? <CategoryIcon categoryId={meta.id} size={17} /> : <Wallet size={17} />}
                    </span>
                    <div className={styles.cardNames}>
                      <h2>{budget.name}</h2>
                      <p>{meta ? meta.label : "Semua pengeluaran"}</p>
                    </div>
                  </div>
                  <span className={`${ui.badge} ${statusClass}`}>
                    <span className={ui.badgeDot} />
                    {statusLabel}
                  </span>
                </div>

                <div className={styles.amountsRow}>
                  <div>
                    <span className={styles.amountLabel}>Terpakai</span>
                    <p className={`${styles.amountMain} num`}>{formatIDR(usage.spent)}</p>
                  </div>
                  <div className={styles.amountRight}>
                    <span className={styles.amountLabel}>Batas</span>
                    <p className={`${styles.amountLimit} num`}>{formatIDR(budget.amountLimit)}</p>
                  </div>
                </div>

                <div
                  className={styles.progressTrack}
                  role="img"
                  aria-label={`Pemakaian anggaran ${budget.name}: ${formatPercent(usage.percent)} dari batas ${formatIDR(budget.amountLimit)}`}
                >
                  <span className={styles.progressFill} style={{ width: `${Math.min(100, usage.percent)}%`, background: fillColor }} />
                  <span className={styles.progressMark} title="Ambang peringatan 80%" />
                </div>

                <div className={styles.progressMeta}>
                  <strong className={`${over ? styles.overText : near ? styles.nearText : ""} num`}>{formatPercent(usage.percent)} terpakai</strong>
                  <span className={`${usage.remaining < 0 ? styles.overText : ""} num`}>
                    {usage.remaining >= 0 ? `Sisa ${formatIDR(usage.remaining)}` : `Melebihi ${formatIDR(Math.abs(usage.remaining))}`}
                  </span>
                </div>

                <div className={styles.cardFoot}>
                  <span className={styles.periodNote}>
                    {formatDateLong(budget.periodStart)} – {formatDateLong(budget.periodEnd)}
                  </span>
                  <div className={styles.cardActions}>
                    <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => openEdit(budget)}>
                      <Pencil size={13} />
                      Ubah
                    </button>
                    <button type="button" className={`${ui.button} ${ui.ghost} ${ui.small}`} onClick={() => toggleStatus(budget)} disabled={busy}>
                      {busy ? <Spinner size={13} /> : <Power size={13} />}
                      {budget.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section className={`${ui.panel} ${styles.historyPanel}`} aria-labelledby="budget-history-title">
        <div className={styles.historyHead}>
          <div>
            <h2 className={styles.historyTitle} id="budget-history-title">
              Riwayat &amp; perbandingan
            </h2>
            <p className={styles.historySub}>Batas anggaran dibandingkan realisasi pengeluaran tiap periode. Peringatan otomatis dibuat pada pemakaian 80% dan 100%.</p>
          </div>
          {historyTotal > 7 && (
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => setShowAllHistory((value) => !value)}>
              {showAllHistory ? "Tampilkan lebih sedikit" : `Tampilkan semua (${historyTotal})`}
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className={styles.historyEmpty}>Belum ada riwayat anggaran. Anggaran yang dibuat akan tercatat di sini.</p>
        ) : (
          <div className={styles.historyScroll}>
            <table className={styles.historyTable}>
              <caption className={ui.srOnly}>Riwayat anggaran dan realisasi per periode</caption>
              <thead>
                <tr>
                  <th scope="col">Periode</th>
                  <th scope="col">Anggaran</th>
                  <th scope="col">Kategori</th>
                  <th scope="col" className={styles.right}>Batas</th>
                  <th scope="col" className={styles.right}>Realisasi</th>
                  <th scope="col" className={styles.right}>Selisih</th>
                </tr>
              </thead>
              <tbody>
                {history.map((budget) => {
                  const usage = usages.get(budget.id) ?? { spent: 0, remaining: budget.amountLimit, percent: 0 };
                  const meta = budget.categoryId ? CATEGORY_MAP[budget.categoryId] : null;
                  const diff = usage.spent - budget.amountLimit;
                  return (
                    <tr key={budget.id}>
                      <td className={styles.historyPeriod}>{formatMonthYear(budget.periodStart)}</td>
                      <td className={styles.historyName}>{budget.name}</td>
                      <td>{meta ? meta.label : "Semua pengeluaran"}</td>
                      <td className={`${styles.right} num`}>{formatIDR(budget.amountLimit)}</td>
                      <td className={`${styles.right} num`}>{formatIDR(usage.spent)}</td>
                      <td className={`${styles.right} num ${diff > 0 ? styles.overText : styles.underText}`}>
                        {diff > 0 ? `+${formatIDR(diff)}` : formatIDR(diff)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <Modal
          title={editing ? "Ubah anggaran" : "Buat anggaran"}
          description="Anggaran dihitung dari transaksi pengeluaran valid pada periode dan kategori yang dipilih."
          onClose={() => { if (!saving) setModalOpen(false); }}
          dismissible={!saving}
        >
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="budget-name">
                Nama anggaran
              </label>
              <input id="budget-name" className={ui.input} type="text" placeholder="Contoh: Belanja harian" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className={styles.twoCols}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="budget-month">
                  Periode bulanan
                </label>
                <input id="budget-month" className={ui.input} type="month" value={month} onChange={(event) => setMonth(event.target.value)} required />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="budget-category">
                  Kategori
                </label>
                <Dropdown
                  id="budget-category"
                  value={categoryId}
                  options={[
                    { value: "", label: "Semua pengeluaran (total)" },
                    ...categories.filter((category) => category.type === "expense").map((category) => ({ value: category.id, label: category.label })),
                  ]}
                  onChange={setCategoryId}
                />
              </div>
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="budget-limit">
                Batas anggaran
              </label>
              <div className={ui.inputWrap}>
                <span className={ui.inputPrefix}>Rp</span>
                <input
                  id="budget-limit"
                  className={`${ui.input} ${ui.inputWithPrefix} num`}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={amountRaw ? Number(amountRaw).toLocaleString("id-ID") : ""}
                  onChange={(event) => setAmountRaw(event.target.value.replace(/\D/g, "").slice(0, 12))}
                  required
                />
              </div>
              <span className={ui.hint}>Kombinasi periode dan kategori yang sama tidak dapat dibuat dua kali.</span>
            </div>
            {error && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {error}
              </p>
            )}
            <div className={ui.modalActions}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setModalOpen(false)} disabled={saving}>
                Batal
              </button>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
                {saving ? <Spinner size={14} /> : null}
                {saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan anggaran"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
