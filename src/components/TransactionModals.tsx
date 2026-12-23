"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowUpRight, CircleAlert, Info } from "lucide-react";
import {
  CATEGORY_MAP,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  dateInputValue,
  formatDateTime,
  formatIDR,
  formatSignedIDR,
  parseDateInput,
  type CategoryId,
  type TxType,
} from "@/lib/finance";
import { addManualTransaction, listTransactionAudits, updateTransaction } from "@/lib/store";
import { useFinora } from "./FinoraProvider";
import { CategoryIcon, Modal } from "./ui";
import ui from "./ui.module.css";
import styles from "./transactionModals.module.css";

function formatAmountInput(raw: string): string {
  if (!raw) return "";
  return Number(raw).toLocaleString("id-ID");
}

export function AddTransactionModal({ onClose }: { onClose: () => void }) {
  const { accounts, refresh, notify } = useFinora();
  const todayValue = dateInputValue(new Date());
  const [type, setType] = useState<TxType>("expense");
  const [amountRaw, setAmountRaw] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<CategoryId>("food");
  const [occurredOn, setOccurredOn] = useState(todayValue);
  const [accountId, setAccountId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const connectedAccounts = accounts.filter((account) => account.status === "connected");
  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  function switchType(nextType: TxType) {
    setType(nextType);
    setCategoryId(nextType === "expense" ? "food" : "salary");
    setError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const amount = amountRaw ? Number(amountRaw) : 0;
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nominal harus berupa angka lebih dari 0.");
      return;
    }
    const parsedDate = parseDateInput(occurredOn);
    if (!parsedDate) {
      setError("Tanggal transaksi tidak valid.");
      return;
    }
    if (occurredOn > todayValue) {
      setError("Tanggal transaksi tidak boleh di masa depan.");
      return;
    }
    if (description.trim().length < 2) {
      setError("Deskripsi transaksi minimal 2 karakter.");
      return;
    }
    const occurredAt = occurredOn === todayValue ? new Date() : new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate(), 12, 0, 0);
    setSubmitting(true);
    try {
      addManualTransaction({
        type,
        amount,
        categoryId,
        description,
        occurredAt,
        accountId: accountId || null,
      });
      refresh();
      notify("Transaksi manual berhasil dicatat.");
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Transaksi belum berhasil dicatat.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Catat transaksi manual" description="Tambahkan pemasukan atau pengeluaran yang tidak tersedia dari provider." onClose={onClose}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.typeSwitch} role="group" aria-label="Tipe transaksi">
          <button type="button" className={`${styles.typeOption} ${type === "expense" ? styles.typeExpenseActive : ""}`} aria-pressed={type === "expense"} onClick={() => switchType("expense")}>
            <ArrowDownRight size={15} />
            Pengeluaran
          </button>
          <button type="button" className={`${styles.typeOption} ${type === "income" ? styles.typeIncomeActive : ""}`} aria-pressed={type === "income"} onClick={() => switchType("income")}>
            <ArrowUpRight size={15} />
            Pemasukan
          </button>
        </div>

        <div className={styles.grid}>
          <div className={`${ui.field} ${styles.span2}`}>
            <label className={ui.label} htmlFor="manual-amount">
              Nominal
            </label>
            <div className={ui.inputWrap}>
              <span className={ui.inputPrefix}>Rp</span>
              <input
                id="manual-amount"
                className={`${ui.input} ${ui.inputWithPrefix} num`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={formatAmountInput(amountRaw)}
                onChange={(event) => setAmountRaw(event.target.value.replace(/\D/g, "").slice(0, 12))}
                required
              />
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="manual-date">
              Tanggal
            </label>
            <input id="manual-date" className={ui.input} type="date" value={occurredOn} max={todayValue} onChange={(event) => setOccurredOn(event.target.value)} required />
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="manual-category">
              Kategori
            </label>
            <select id="manual-category" className={ui.select} value={categoryId} onChange={(event) => setCategoryId(event.target.value as CategoryId)}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div className={`${ui.field} ${styles.span2}`}>
            <label className={ui.label} htmlFor="manual-description">
              Deskripsi
            </label>
            <input
              id="manual-description"
              className={ui.input}
              type="text"
              placeholder="Contoh: Makan siang tim"
              minLength={2}
              maxLength={120}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </div>

          <div className={`${ui.field} ${styles.span2}`}>
            <label className={ui.label} htmlFor="manual-account">
              Akun <span className={ui.hint}>(opsional)</span>
            </label>
            <select id="manual-account" className={ui.select} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              <option value="">Tanpa akun</option>
              {connectedAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.displayName} · {account.providerRef}
                </option>
              ))}
            </select>
            <span className={ui.hint}>
              {connectedAccounts.length === 0
                ? "Belum ada akun terhubung. Transaksi tetap bisa dicatat tanpa akun."
                : "Jika akun dipilih, saldo akun terhubung ikut disesuaikan."}
            </span>
          </div>
        </div>

        {error && (
          <p className={ui.errorText} role="alert">
            <CircleAlert size={14} />
            {error}
          </p>
        )}

        <p className={styles.note}>
          <Info size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />
          Transaksi manual bertanda “Manual”, tidak diambil dari provider, dan tidak terpengaruh sinkronisasi.
        </p>

        <div className={ui.modalActions}>
          <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={onClose}>
            Batal
          </button>
          <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan transaksi"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function auditValue(field: "category" | "description", value: string): string {
  if (field === "category") return CATEGORY_MAP[value as CategoryId]?.label ?? value;
  return `"${value}"`;
}

export function TransactionDetailModal({ transactionId, onClose }: { transactionId: string; onClose: () => void }) {
  const { transactions, accounts, refresh, notify } = useFinora();
  const tx = transactions.find((candidate) => candidate.id === transactionId) ?? null;
  const [audits, setAudits] = useState(() => listTransactionAudits(transactionId));
  const [description, setDescription] = useState(tx?.description ?? "");
  const [categoryId, setCategoryId] = useState<CategoryId>(tx?.categoryId ?? "food");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => (tx?.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES), [tx?.type]);

  if (!tx) return null;

  const meta = CATEGORY_MAP[tx.categoryId];
  const account = tx.accountId ? accounts.find((candidate) => candidate.id === tx.accountId) : null;
  const dirty = description.trim() !== tx.description || categoryId !== tx.categoryId;

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tx) return;
    setError("");
    setSaving(true);
    try {
      updateTransaction(tx.id, { categoryId, description });
      refresh();
      setAudits(listTransactionAudits(transactionId));
      setDescription(description.trim());
      notify("Koreksi transaksi tersimpan.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Koreksi belum berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Detail transaksi" description="Lihat informasi lengkap dan koreksi kategori atau deskripsi." onClose={onClose} size="lg">
      <div className={styles.detailTop}>
        <span className={styles.detailIcon} style={{ background: meta.soft, color: meta.color }}>
          <CategoryIcon categoryId={tx.categoryId} size={20} />
        </span>
        <div className={styles.detailTitleWrap}>
          <h3 className={styles.detailDesc}>{tx.description}</h3>
          <div className={styles.detailTags}>
            <span className={`${ui.badge} ${ui.badgeNeutral}`}>{meta.label}</span>
            <span className={`${ui.badge} ${tx.type === "income" ? ui.badgeSuccess : ui.badgeCoral}`}>{tx.type === "income" ? "Pemasukan" : "Pengeluaran"}</span>
            <span className={`${ui.badge} ${ui.badgeInfo}`}>{tx.source === "provider" ? "Sinkronisasi provider" : "Catatan manual"}</span>
            {tx.edited && <span className={`${ui.badge} ${ui.badgeWarning}`}>Dikoreksi</span>}
          </div>
        </div>
      </div>

      <div>
        <p className={`${styles.detailAmount} ${tx.type === "income" ? styles.amountIncome : styles.amountExpense}`}>
          {tx.type === "income" ? formatSignedIDR(tx.amount) : formatSignedIDR(-tx.amount)}
        </p>
        <p className={styles.detailDate}>{formatDateTime(tx.occurredAt)}</p>
      </div>

      <dl className={styles.metaList}>
        <div className={styles.metaItem}>
          <dt>Kategori</dt>
          <dd>{meta.label}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt>Tipe</dt>
          <dd>{tx.type === "income" ? "Income / pemasukan" : "Expense / pengeluaran"}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt>Akun</dt>
          <dd>{account ? `${account.displayName} · ${account.providerRef}` : "Tanpa akun"}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt>Tanggal transaksi</dt>
          <dd>{formatDateTime(tx.occurredAt)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt>Nominal</dt>
          <dd className="num">{formatIDR(tx.amount)}</dd>
        </div>
        <div className={styles.metaItem}>
          <dt>Terakhir diperbarui</dt>
          <dd>{formatDateTime(tx.updatedAt)}</dd>
        </div>
        {tx.providerTxnId && (
          <div className={`${styles.metaItem} ${styles.metaFull}`}>
            <dt>ID transaksi provider</dt>
            <dd>{tx.providerTxnId}</dd>
          </div>
        )}
      </dl>

      <section className={styles.editBox} aria-labelledby="correction-title">
        <div className={styles.editHead}>
          <h3 className={styles.editTitle} id="correction-title">
            Koreksi data
          </h3>
          <p className={styles.editSub}>Ubah kategori atau deskripsi tanpa mengubah data di provider. Setiap perubahan tercatat di jejak audit.</p>
        </div>
        <form onSubmit={handleSave} className={styles.form}>
          <div className={styles.editGrid}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="edit-description">
                Deskripsi
              </label>
              <input id="edit-description" className={ui.input} type="text" minLength={2} maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} required />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="edit-category">
                Kategori
              </label>
              <select id="edit-category" className={ui.select} value={categoryId} onChange={(event) => setCategoryId(event.target.value as CategoryId)}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {error && (
            <p className={ui.errorText} role="alert">
              <CircleAlert size={14} />
              {error}
            </p>
          )}
          <div className={styles.editActions}>
            <span className={styles.unsaved}>{dirty ? "Ada perubahan yang belum disimpan." : "Belum ada perubahan."}</span>
            <button type="submit" className={`${ui.button} ${ui.primary} ${ui.small}`} disabled={!dirty || saving}>
              {saving ? "Menyimpan..." : "Simpan koreksi"}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.auditBlock} aria-labelledby="audit-title">
        <h3 className={styles.auditTitle} id="audit-title">
          Riwayat koreksi
        </h3>
        {audits.length === 0 ? (
          <p className={styles.auditEmpty}>Belum ada koreksi. Jejak audit akan muncul di sini setelah data diubah.</p>
        ) : (
          <ul className={styles.auditList}>
            {audits.map((audit) => (
              <li className={styles.auditItem} key={audit.id}>
                <span className={styles.auditTime}>{formatDateTime(audit.changedAt)}</span>
                {audit.changes.map((change) => (
                  <span className={styles.auditChange} key={`${audit.id}-${change.field}`}>
                    <strong>{change.field === "category" ? "Kategori" : "Deskripsi"}:</strong> {auditValue(change.field, change.from)} → {auditValue(change.field, change.to)}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={ui.modalActions}>
        <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={onClose}>
          Tutup
        </button>
      </div>
    </Modal>
  );
}
