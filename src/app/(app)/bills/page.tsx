"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  Bell,
  BellOff,
  CheckCircle2,
  CircleAlert,
  Pencil,
  Plus,
  Power,
  ReceiptText,
  SkipForward,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Dropdown } from "@/components/Dropdown";
import { CategoryIcon, Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./bills.module.css";
import {
  CATEGORY_MAP,
  FREQUENCY_LABELS,
  dateInputValue,
  formatDateLong,
  formatIDR,
  formatShortDay,
  type BillFrequency,
  type CategoryId,
  type RecurringBill,
} from "@/lib/finance";
import { createBill, markBillPaid, setBillStatus, skipBillPeriod, updateBill } from "@/lib/store";

type DueInfo = { tone: "danger" | "warning" | "neutral"; label: string; detail: string };

function dueInfo(bill: RecurringBill, now: Date): DueInfo {
  const dueDate = new Date(bill.nextDueAt);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
  const diff = Math.round((dueDay - today) / 86_400_000);
  if (diff < 0) return { tone: "danger", label: `Terlambat ${Math.abs(diff)} hari`, detail: formatDateLong(bill.nextDueAt) };
  if (diff === 0) return { tone: "danger", label: "Jatuh tempo hari ini", detail: formatDateLong(bill.nextDueAt) };
  if (diff <= 3) return { tone: "warning", label: `Jatuh tempo ${diff} hari lagi`, detail: formatDateLong(bill.nextDueAt) };
  return { tone: "neutral", label: `Jatuh tempo ${formatShortDay(bill.nextDueAt)}`, detail: formatDateLong(bill.nextDueAt) };
}

export default function BillsPage() {
  const { accounts, bills, billPayments, transactions, categories, refresh, notify } = useFinora();
  const now = new Date();
  const todayValue = dateInputValue(now);

  const [billModalOpen, setBillModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringBill | null>(null);
  const [name, setName] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [categoryId, setCategoryId] = useState<CategoryId>("others");
  const [frequency, setFrequency] = useState<BillFrequency>("monthly");
  const [nextDue, setNextDue] = useState(todayValue);
  const [accountId, setAccountId] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [payTarget, setPayTarget] = useState<RecurringBill | null>(null);
  const [payDate, setPayDate] = useState(todayValue);
  const [payCreate, setPayCreate] = useState(true);
  const [payAccountId, setPayAccountId] = useState("");
  const [payError, setPayError] = useState("");
  const [paying, setPaying] = useState(false);

  const connectedAccounts = accounts.filter((account) => account.status === "connected");
  const accountName = (id: string | null) => accounts.find((account) => account.id === id)?.displayName ?? "Tanpa akun";

  const activeBills = useMemo(
    () => bills.filter((bill) => bill.status === "active").sort((a, b) => new Date(a.nextDueAt).getTime() - new Date(b.nextDueAt).getTime()),
    [bills],
  );
  const inactiveBills = useMemo(
    () => bills.filter((bill) => bill.status !== "active").sort((a, b) => new Date(a.nextDueAt).getTime() - new Date(b.nextDueAt).getTime()),
    [bills],
  );
  const dueList = activeBills.map((bill) => dueInfo(bill, now));
  const attentionCount = dueList.filter((info) => info.tone !== "neutral").length;
  const nearestBill = activeBills[0] ?? null;
  const reminderCount = activeBills.filter((bill) => bill.reminderEnabled).length;
  const visiblePayments = billPayments.slice(0, 8);
  const txById = useMemo(() => new Map(transactions.map((tx) => [tx.id, tx])), [transactions]);

  function openCreate() {
    setEditing(null);
    setName("");
    setAmountRaw("");
    setCategoryId("others");
    setFrequency("monthly");
    const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    setNextDue(dateInputValue(week));
    setAccountId(connectedAccounts[0]?.id ?? "");
    setReminderEnabled(true);
    setError("");
    setBillModalOpen(true);
  }

  function openEdit(bill: RecurringBill) {
    setEditing(bill);
    setName(bill.name);
    setAmountRaw(String(bill.amount));
    setCategoryId(bill.categoryId);
    setFrequency(bill.frequency);
    setNextDue(dateInputValue(bill.nextDueAt));
    setAccountId(bill.accountId && connectedAccounts.some((account) => account.id === bill.accountId) ? bill.accountId : "");
    setReminderEnabled(bill.reminderEnabled);
    setError("");
    setBillModalOpen(true);
  }

  async function handleBillSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const amount = amountRaw ? Number(amountRaw) : 0;
    if (!name.trim()) {
      setError("Nama tagihan wajib diisi.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Nominal perkiraan harus lebih besar dari 0.");
      return;
    }
    if (!nextDue) {
      setError("Tanggal jatuh tempo berikutnya wajib diisi.");
      return;
    }
    const payload = {
      name,
      amount,
      categoryId,
      frequency,
      nextDueAt: nextDue,
      accountId: accountId || null,
      reminderEnabled,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateBill(editing.id, payload);
        notify("Tagihan berulang berhasil diperbarui.");
      } else {
        await createBill(payload);
        notify("Tagihan berulang baru berhasil ditambahkan.");
      }
      refresh();
      setBillModalOpen(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Tagihan belum berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function openPay(bill: RecurringBill) {
    setPayTarget(bill);
    setPayDate(todayValue);
    setPayCreate(true);
    setPayAccountId(bill.accountId && connectedAccounts.some((account) => account.id === bill.accountId) ? bill.accountId : "");
    setPayError("");
  }

  async function handlePaySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payTarget) return;
    setPayError("");
    setPaying(true);
    try {
      const result = await markBillPaid(payTarget.id, { paidOn: payDate, createTransaction: payCreate, accountId: payCreate ? payAccountId || null : null });
      refresh();
      notify(`Tagihan "${result.bill.name}" ditandai dibayar. Jatuh tempo berikutnya ${formatDateLong(result.bill.nextDueAt)}.`);
      setPayTarget(null);
    } catch (payErr) {
      setPayError(payErr instanceof Error ? payErr.message : "Tagihan belum berhasil ditandai dibayar.");
    } finally {
      setPaying(false);
    }
  }

  async function handleSkip(bill: RecurringBill) {
    try {
      const updated = await skipBillPeriod(bill.id);
      refresh();
      notify(`Satu periode "${updated.name}" dilewati. Jatuh tempo berikutnya ${formatDateLong(updated.nextDueAt)}.`, "info");
    } catch (skipError) {
      notify(skipError instanceof Error ? skipError.message : "Periode tagihan belum berhasil dilewati.", "error");
    }
  }

  async function handleStatus(bill: RecurringBill, status: "inactive" | "archived" | "active") {
    try {
      await setBillStatus(bill.id, status);
      refresh();
      const messages = {
        inactive: `Tagihan "${bill.name}" dinonaktifkan dan tidak memicu pengingat.`,
        archived: `Tagihan "${bill.name}" diarsipkan. Riwayat pembayaran tetap tersimpan.`,
        active: `Tagihan "${bill.name}" diaktifkan kembali.`,
      };
      notify(messages[status]);
    } catch (statusError) {
      notify(statusError instanceof Error ? statusError.message : "Status tagihan belum berhasil diubah.", "error");
    }
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Tagihan <em>berulang.</em>
          </h1>
          <p className={ui.pageSub}>Catat tagihan rutin, atur pengingat jatuh tempo, tandai pembayaran, dan kelola siklus tagihan tanpa debit otomatis.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={openCreate}>
            <Plus size={16} />
            Tambah tagihan
          </button>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.summaryPanel}`} aria-label="Ringkasan tagihan berulang">
        <div className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Tagihan aktif</span>
            <strong className={styles.summaryValue}>{activeBills.length} tagihan</strong>
            <span className={styles.summarySub}>{reminderCount} dengan pengingat aktif</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Jatuh tempo terdekat</span>
            <strong className={styles.summaryValue}>{nearestBill ? formatShortDay(nearestBill.nextDueAt) : "Tidak ada"}</strong>
            <span className={styles.summarySub}>{nearestBill ? nearestBill.name : "Belum ada tagihan aktif"}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Perlu perhatian</span>
            <strong className={`${styles.summaryValue} ${attentionCount > 0 ? styles.attentionValue : ""}`}>{attentionCount} tagihan</strong>
            <span className={styles.summarySub}>Jatuh tempo ≤3 hari atau terlambat</span>
          </div>
        </div>
      </section>

      {activeBills.length === 0 ? (
        <section className={`${ui.panel} ${ui.panelPad}`}>
          <div className={ui.empty}>
            <span className={ui.emptyIcon}>
              <ReceiptText size={20} />
            </span>
            <p className={ui.emptyTitle}>Belum ada tagihan aktif</p>
            <p className={ui.emptyText}>Tambahkan tagihan rutin seperti internet, listrik, atau langganan untuk mengatur pengingatnya.</p>
            <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={openCreate}>
              <Plus size={14} /> Tambah tagihan
            </button>
          </div>
        </section>
      ) : (
        <section className={styles.list} aria-label="Daftar tagihan aktif">
          {activeBills.map((bill) => {
            const meta = CATEGORY_MAP[bill.categoryId];
            const info = dueInfo(bill, now);
            const badgeClass = info.tone === "danger" ? ui.badgeDanger : info.tone === "warning" ? ui.badgeWarning : ui.badgeNeutral;
            return (
              <article key={bill.id} className={`${ui.panel} ${styles.billCard}`}>
                <div className={styles.billMain}>
                  <div className={styles.billIdentity}>
                    <span className={styles.billIcon} style={{ background: meta.soft, color: meta.color }}>
                      <CategoryIcon categoryId={bill.categoryId} size={18} />
                    </span>
                    <div className={styles.billNames}>
                      <h2>{bill.name}</h2>
                      <p>
                        {meta.label} · {FREQUENCY_LABELS[bill.frequency]} · {accountName(bill.accountId)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.billDue}>
                    <span className={`${ui.badge} ${badgeClass}`} title={info.detail}>
                      {info.label}
                    </span>
                    <span className={styles.reminderFlag}>
                      {bill.reminderEnabled ? <Bell size={12} /> : <BellOff size={12} />}
                      {bill.reminderEnabled ? "Pengingat aktif" : "Tanpa pengingat"}
                    </span>
                  </div>

                  <div className={styles.billAmountBlock}>
                    <span className={styles.amountLabel}>Estimasi nominal</span>
                    <p className={`${styles.billAmount} num`}>{formatIDR(bill.amount)}</p>
                    <span className={styles.dueDate}>Jatuh tempo {info.detail}</span>
                  </div>
                </div>

                <div className={styles.billActions}>
                  <button type="button" className={`${ui.button} ${ui.primary} ${ui.small}`} onClick={() => openPay(bill)}>
                    <CheckCircle2 size={13} />
                    Tandai dibayar
                  </button>
                  <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => handleSkip(bill)}>
                    <SkipForward size={13} />
                    Lewati periode
                  </button>
                  <button type="button" className={`${ui.iconButton} ${styles.actionIcon}`} onClick={() => openEdit(bill)} aria-label={`Ubah tagihan ${bill.name}`} title="Ubah tagihan">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className={`${ui.iconButton} ${styles.actionIcon}`} onClick={() => handleStatus(bill, "inactive")} aria-label={`Nonaktifkan tagihan ${bill.name}`} title="Nonaktifkan tagihan">
                    <Power size={14} />
                  </button>
                  <button type="button" className={`${ui.iconButton} ${styles.actionIcon}`} onClick={() => handleStatus(bill, "archived")} aria-label={`Arsipkan tagihan ${bill.name}`} title="Arsipkan tagihan">
                    <Archive size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {inactiveBills.length > 0 && (
        <section className={`${ui.panel} ${styles.inactivePanel}`} aria-labelledby="inactive-bills-title">
          <div className={styles.inactiveHead}>
            <h2 id="inactive-bills-title">Nonaktif &amp; arsip</h2>
            <p>Tagihan nonaktif atau diarsipkan tidak memicu notifikasi dan tidak masuk ringkasan aktif.</p>
          </div>
          <ul className={styles.inactiveList}>
            {inactiveBills.map((bill) => {
              const meta = CATEGORY_MAP[bill.categoryId];
              const info = dueInfo(bill, now);
              return (
                <li key={bill.id} className={styles.inactiveItem}>
                  <span className={styles.billIconSmall} style={{ background: meta.soft, color: meta.color }}>
                    <CategoryIcon categoryId={bill.categoryId} size={15} />
                  </span>
                  <span className={styles.inactiveInfo}>
                    <strong>
                      {bill.name}
                      <span className={`${ui.badge} ${bill.status === "archived" ? ui.badgeNeutral : ui.badgeWarning}`}>
                        {bill.status === "archived" ? "Diarsipkan" : "Nonaktif"}
                      </span>
                    </strong>
                    <span>
                      {formatIDR(bill.amount)} · {FREQUENCY_LABELS[bill.frequency]} · jatuh tempo {info.detail}
                    </span>
                  </span>
                  <span className={styles.inactiveActions}>
                    <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => handleStatus(bill, "active")}>
                      <Power size={13} />
                      Aktifkan kembali
                    </button>
                    <button type="button" className={`${ui.iconButton} ${styles.actionIcon}`} onClick={() => openEdit(bill)} aria-label={`Ubah tagihan ${bill.name}`} title="Ubah tagihan">
                      <Pencil size={14} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className={`${ui.panel} ${styles.historyPanel}`} aria-labelledby="bill-history-title">
        <div className={styles.inactiveHead}>
          <h2 id="bill-history-title">Riwayat pembayaran</h2>
          <p>Tanggal pembayaran dan transaksi referensi opsional yang tercatat saat tagihan ditandai dibayar.</p>
        </div>
        {visiblePayments.length === 0 ? (
          <p className={styles.historyEmpty}>Belum ada pembayaran tercatat. Tandai tagihan dibayar untuk mulai mengisi riwayat.</p>
        ) : (
          <ul className={styles.paymentList}>
            {visiblePayments.map((payment) => {
              const bill = bills.find((item) => item.id === payment.billId);
              const tx = payment.transactionId ? txById.get(payment.transactionId) : null;
              return (
                <li key={payment.id} className={styles.paymentItem}>
                  <span className={styles.paymentDate}>{formatDateLong(payment.paidAt)}</span>
                  <span className={styles.paymentInfo}>
                    <strong>{bill?.name ?? "Tagihan"}</strong>
                    <span>{tx ? `Transaksi referensi: ${tx.description}` : "Tanpa transaksi referensi"}</span>
                  </span>
                  <span className={`${styles.paymentAmount} num`}>{formatIDR(payment.amount)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {billModalOpen && (
        <Modal
          title={editing ? "Ubah tagihan berulang" : "Tambah tagihan berulang"}
          description="Tagihan hanya berupa pengingat dan pencatatan status — bukan debit otomatis."
          onClose={() => { if (!saving) setBillModalOpen(false); }}
          dismissible={!saving}
        >
          <form className={styles.form} onSubmit={handleBillSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="bill-name">
                Nama tagihan
              </label>
              <input id="bill-name" className={ui.input} type="text" placeholder="Contoh: Internet rumah" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className={styles.twoCols}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="bill-amount">
                  Nominal perkiraan
                </label>
                <div className={ui.inputWrap}>
                  <span className={ui.inputPrefix}>Rp</span>
                  <input
                    id="bill-amount"
                    className={`${ui.input} ${ui.inputWithPrefix} num`}
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={amountRaw ? Number(amountRaw).toLocaleString("id-ID") : ""}
                    onChange={(event) => setAmountRaw(event.target.value.replace(/\D/g, "").slice(0, 12))}
                    required
                  />
                </div>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="bill-category">
                  Kategori
                </label>
                <Dropdown
                  id="bill-category"
                  value={categoryId}
                  options={categories.filter((category) => category.type === "expense").map((category) => ({ value: category.id, label: category.label }))}
                  onChange={(value) => setCategoryId(value as CategoryId)}
                />
              </div>
            </div>
            <div className={styles.twoCols}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="bill-frequency">
                  Frekuensi
                </label>
                <Dropdown
                  id="bill-frequency"
                  value={frequency}
                  options={[
                    { value: "weekly", label: "Mingguan" },
                    { value: "monthly", label: "Bulanan" },
                    { value: "yearly", label: "Tahunan" },
                  ]}
                  onChange={(value) => setFrequency(value as BillFrequency)}
                />
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="bill-due">
                  Jatuh tempo berikutnya
                </label>
                <input id="bill-due" className={ui.input} type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} required />
              </div>
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="bill-account">
                Akun pembayaran <span className={ui.hint}>(opsional)</span>
              </label>
              <Dropdown
                id="bill-account"
                value={accountId}
                options={[{ value: "", label: "Tanpa akun" }, ...connectedAccounts.map((account) => ({ value: account.id, label: account.displayName + " · " + account.providerRef }))]}
                onChange={setAccountId}
              />
            </div>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={reminderEnabled} onChange={(event) => setReminderEnabled(event.target.checked)} />
              <span>
                <strong>Aktifkan pengingat jatuh tempo</strong>
                <small>Notifikasi in-app dibuat sesuai preferensi H- pengingat di Pengaturan.</small>
              </span>
            </label>
            {error && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {error}
              </p>
            )}
            <div className={ui.modalActions}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setBillModalOpen(false)} disabled={saving}>
                Batal
              </button>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
                {saving ? <Spinner size={14} /> : null}
                {saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan tagihan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {payTarget && (
        <Modal
          title="Tandai tagihan dibayar"
          description={`Catat pembayaran untuk "${payTarget.name}" sebesar ${formatIDR(payTarget.amount)}.`}
          onClose={() => { if (!paying) setPayTarget(null); }}
          dismissible={!paying}
        >
          <form className={styles.form} onSubmit={handlePaySubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="pay-date">
                Tanggal pembayaran
              </label>
              <input id="pay-date" className={ui.input} type="date" value={payDate} max={todayValue} onChange={(event) => setPayDate(event.target.value)} required />
            </div>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={payCreate} onChange={(event) => setPayCreate(event.target.checked)} />
              <span>
                <strong>Catat sebagai transaksi pengeluaran</strong>
                <small>Transaksi referensi akan dibuat dengan kategori {CATEGORY_MAP[payTarget.categoryId].label} dan disimpan di riwayat pembayaran.</small>
              </span>
            </label>
            {payCreate && (
              <div className={ui.field}>
                <label className={ui.label} htmlFor="pay-account">
                  Akun pembayaran <span className={ui.hint}>(opsional)</span>
                </label>
                <Dropdown
                  id="pay-account"
                  value={payAccountId}
                  options={[{ value: "", label: "Tanpa akun" }, ...connectedAccounts.map((account) => ({ value: account.id, label: account.displayName + " · " + account.providerRef }))]}
                  onChange={setPayAccountId}
                />
                <span className={ui.hint}>Jika akun dipilih, saldo akun terhubung ikut disesuaikan.</span>
              </div>
            )}
            <p className={styles.payNote}>Jatuh tempo berikutnya otomatis dimajukan sesuai frekuensi {FREQUENCY_LABELS[payTarget.frequency].toLowerCase()}.</p>
            {payError && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {payError}
              </p>
            )}
            <div className={ui.modalActions}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setPayTarget(null)} disabled={paying}>
                Batal
              </button>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={paying}>
                {paying ? <Spinner size={14} /> : <CheckCircle2 size={14} />}
                {paying ? "Menyimpan..." : "Tandai dibayar"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
