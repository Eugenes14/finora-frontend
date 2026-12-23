"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  ChartPie,
  CircleAlert,
  LayoutGrid,
  Plus,
  ScanLine,
  Send,
  Wallet,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { AddTransactionModal, TransactionDetailModal } from "@/components/TransactionModals";
import { BalanceAreaChart, DonutChart } from "@/components/charts";
import { CategoryIcon, Modal } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./dashboard.module.css";
import {
  CATEGORY_MAP,
  PROVIDER_MAP,
  RANGE_ORDER,
  RANGE_TEXT,
  balanceTrend,
  currentMonthWindow,
  expenseBreakdown,
  formatDateLong,
  formatDateTime,
  formatIDR,
  formatPercent,
  formatRelativeTime,
  formatSignedIDR,
  percentChange,
  sumConnectedBalance,
  totalsInRange,
  type RangeKey,
  type Transaction,
} from "@/lib/finance";

function greeting(hour: number): string {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

const ATTENTION_TEXT: Record<string, string> = {
  pending: "menunggu penyelesaian sinkronisasi awal",
  needs_reauth: "perlu dihubungkan ulang",
  error: "gagal terhubung ke provider",
  disconnected: "sudah diputuskan",
};

export default function DashboardPage() {
  const { user, accounts, transactions } = useFinora();
  const router = useRouter();
  const [range, setRange] = useState<RangeKey>("1M");
  const [showAdd, setShowAdd] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [donutHover, setDonutHover] = useState<string | null>(null);
  const [quickModal, setQuickModal] = useState<{ kind: "soon" | "more"; title: string } | null>(null);

  const now = new Date();
  const totalBalance = sumConnectedBalance(accounts);
  const connectedAccounts = accounts.filter((account) => account.status === "connected");
  const attentionAccounts = accounts.filter((account) => ["pending", "needs_reauth", "error"].includes(account.status));
  const month = currentMonthWindow(now);
  const current = totalsInRange(transactions, month.start, month.end);
  const previous = totalsInRange(transactions, month.prevStart, month.prevEnd, true);
  const incomeChange = percentChange(current.income, previous.income);
  const expenseChange = percentChange(current.expense, previous.expense);
  const expenseRatio = current.income > 0 ? (current.expense / current.income) * 100 : null;
  const breakdown = expenseBreakdown(transactions, month.start, month.end);
  const trend = balanceTrend(transactions, totalBalance, range, now);
  const trendDelta = trend.length > 1 ? trend[trend.length - 1].balance - trend[0].balance : 0;
  const trendPct = trend.length > 1 && trend[0].balance !== 0 ? Math.abs((trendDelta / trend[0].balance) * 100) : null;
  const lastSync = connectedAccounts
    .map((account) => account.lastSyncedAt)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null;

  const recent = useMemo(
    () => [...transactions].sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()).slice(0, 6),
    [transactions],
  );
  const accountName = (accountId: string | null) => accounts.find((account) => account.id === accountId)?.displayName ?? "Tanpa akun";
  const accountLabel = (tx: Transaction) =>
    tx.type === "transfer" ? `${accountName(tx.accountId)} → ${accountName(tx.counterAccountId ?? null)}` : accountName(tx.accountId);
  const firstName = user.displayName.trim().split(/\s+/)[0] || user.displayName;

  const segments = breakdown.map((item) => {
    const meta = CATEGORY_MAP[item.categoryId];
    return { id: item.categoryId, label: meta.label, value: item.amount, percentage: item.percentage, color: meta.color };
  });

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            {greeting(now.getHours())}, <em>{firstName}.</em>
          </h1>
          <p className={ui.pageSub}>Ringkasan keuanganmu per {formatDateLong(now)} — semua akun terhubung dalam satu tampilan.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => setShowAdd(true)}>
            <Plus size={16} />
            Tambah transaksi
          </button>
        </div>
      </header>

      <div className={styles.quickActions} aria-label="Aksi cepat">
        <button type="button" className={styles.quickAction} onClick={() => setQuickModal({ kind: "soon", title: "Send" })}>
          <span className={styles.quickIcon}>
            <Send size={16} />
          </span>
          Send
        </button>
        <button type="button" className={styles.quickAction} onClick={() => setQuickModal({ kind: "soon", title: "Top Up" })}>
          <span className={styles.quickIcon}>
            <ArrowDownToLine size={16} />
          </span>
          Top Up
        </button>
        <button type="button" className={styles.quickAction} onClick={() => setQuickModal({ kind: "soon", title: "Scan" })}>
          <span className={styles.quickIcon}>
            <ScanLine size={16} />
          </span>
          Scan
        </button>
        <button type="button" className={styles.quickAction} onClick={() => setQuickModal({ kind: "more", title: "More" })}>
          <span className={styles.quickIcon}>
            <LayoutGrid size={16} />
          </span>
          More
        </button>
      </div>

      {attentionAccounts.length > 0 && (
        <Link href="/accounts" className={styles.attention}>
          <CircleAlert size={16} />
          <span>
            <strong>{attentionAccounts.length} akun perlu perhatian:</strong>{" "}
            {attentionAccounts.map((account) => `${account.displayName} ${ATTENTION_TEXT[account.status] ?? "perlu diperiksa"}`).join(", ")}.
          </span>
          <span className={styles.attentionLink}>
            Perbaiki di Akun <ArrowRight size={14} />
          </span>
        </Link>
      )}

      <section className={styles.heroGrid} aria-label="Ringkasan saldo dan kategori">
        <article className={styles.balancePanel}>
          <div className={styles.balanceHead}>
            <span className={styles.metricLabel}>Total Balance</span>
            <span className={styles.syncPill} title={lastSync ? formatDateTime(lastSync) : undefined}>
              <span className={styles.syncDot} />
              {lastSync ? `Diperbarui ${formatRelativeTime(lastSync, now)}` : "Belum ada sinkronisasi"}
            </span>
          </div>

          <div className={styles.balanceRow}>
            <p className={`${styles.balanceValue} num`}>{formatIDR(totalBalance)}</p>
            <div className={styles.rangeSwitch} role="group" aria-label="Rentang tren saldo">
              {RANGE_ORDER.map((key) => (
                <button key={key} type="button" className={range === key ? styles.rangeActive : ""} aria-pressed={range === key} onClick={() => setRange(key)}>
                  {key}
                </button>
              ))}
            </div>
          </div>

          <p className={styles.balanceDelta}>
            {trend.length > 1 ? (
              trendDelta === 0 ? (
                <>Saldo cenderung stabil dalam {RANGE_TEXT[range]}.</>
              ) : (
                <>
                  <strong className={trendDelta > 0 ? styles.deltaUp : styles.deltaDown}>
                    {trendDelta > 0 ? "Naik" : "Turun"} {formatIDR(Math.abs(trendDelta))}
                  </strong>{" "}
                  {trendPct !== null ? `(${formatPercent(trendPct)}) ` : ""}dalam {RANGE_TEXT[range]}.
                </>
              )
            ) : (
              "Tren saldo belum tersedia."
            )}
          </p>

          <div className={styles.chartShell}>
            <BalanceAreaChart points={trend} height={224} tone="dark" />
          </div>

          <div className={styles.balanceFoot}>
            <span className={styles.accountsLine}>
              <Wallet size={13} />
              {connectedAccounts.length > 0 ? `${connectedAccounts.length} akun terhubung` : "Belum ada akun terhubung"}
              {connectedAccounts.length > 0 && (
                <span className={styles.accountMarks} aria-hidden="true">
                  {connectedAccounts.slice(0, 4).map((account) => {
                    const provider = PROVIDER_MAP[account.provider];
                    return (
                      <span key={account.id} className={styles.accountMark} style={{ background: provider.soft, color: provider.color }}>
                        {provider.mark}
                      </span>
                    );
                  })}
                </span>
              )}
            </span>
            <Link href="/accounts" className={styles.balanceLink}>
              {connectedAccounts.length > 0 ? "Kelola akun" : "Hubungkan akun"} <ArrowRight size={13} />
            </Link>
          </div>
        </article>

        <article className={`${ui.panel} ${ui.panelPad} ${styles.categoryPanel}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Expense by Category</h2>
              <p className={ui.panelSub}>Pengeluaran bulan ini · {formatIDR(current.expense)}</p>
            </div>
            <Link href="/analytics" className={ui.panelLink}>
              Analitik <ArrowRight size={13} />
            </Link>
          </div>

          {segments.length === 0 ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <ChartPie size={20} />
              </span>
              <p className={ui.emptyTitle}>Belum ada pengeluaran</p>
              <p className={ui.emptyText}>Catat transaksi pengeluaran untuk melihat komposisi kategori bulan ini.</p>
            </div>
          ) : (
            <>
              <div className={styles.donutArea}>
                <DonutChart
                  segments={segments}
                  total={current.expense}
                  centerCaption="Total bulan ini"
                  highlightId={donutHover}
                  onHover={setDonutHover}
                  onSelect={(id) => router.push(`/transactions?category=${id}`)}
                  size={188}
                />
              </div>
              <ul className={styles.legendList}>
                {segments.map((segment) => {
                  const meta = CATEGORY_MAP[segment.id as keyof typeof CATEGORY_MAP];
                  return (
                    <li key={segment.id}>
                      <Link
                        href={`/transactions?category=${segment.id}`}
                        className={styles.legendRow}
                        onPointerEnter={() => setDonutHover(segment.id)}
                        onPointerLeave={() => setDonutHover(null)}
                      >
                        <span className={styles.legendDot} style={{ background: meta.color }} />
                        <span className={styles.legendInfo}>
                          <span className={styles.legendLabel}>{meta.label}</span>
                          <span className={`${styles.legendAmount} num`}>{formatIDR(segment.value)}</span>
                        </span>
                        <span className={`${styles.legendPct} num`}>{segment.percentage}%</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </article>
      </section>

      <section className={styles.lowerGrid} aria-label="Arus kas dan transaksi terbaru">
        <article className={`${ui.panel} ${ui.panelPad} ${styles.cashflowPanel}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Arus kas bulan ini</h2>
              <p className={ui.panelSub}>Pemasukan dan pengeluaran {formatDateLong(month.start).replace(/^\d+\s/, "")}</p>
            </div>
            <Link href="/analytics" className={ui.panelLink}>
              Buka analitik <ArrowRight size={13} />
            </Link>
          </div>

          <div className={styles.flowStats}>
            <div className={styles.flowStat}>
              <span className={styles.flowLabel}>
                <ArrowUpRight size={14} /> Pemasukan
              </span>
              <p className={`${styles.flowAmount} ${styles.flowIncome} num`}>{formatIDR(current.income)}</p>
              <p className={styles.flowDelta}>
                {incomeChange === null ? (
                  "Baru bulan ini"
                ) : (
                  <>
                    <strong className={incomeChange >= 0 ? styles.deltaGood : styles.deltaBad}>{formatPercent(Math.abs(incomeChange))}</strong>{" "}
                    {incomeChange >= 0 ? "naik" : "turun"} vs bulan lalu
                  </>
                )}
              </p>
            </div>
            <div className={styles.flowStat}>
              <span className={styles.flowLabel}>
                <ArrowDownRight size={14} /> Pengeluaran
              </span>
              <p className={`${styles.flowAmount} ${styles.flowExpense} num`}>{formatIDR(current.expense)}</p>
              <p className={styles.flowDelta}>
                {expenseChange === null ? (
                  "Baru bulan ini"
                ) : (
                  <>
                    <strong className={expenseChange <= 0 ? styles.deltaGood : styles.deltaBad}>{formatPercent(Math.abs(expenseChange))}</strong>{" "}
                    {expenseChange <= 0 ? "turun" : "naik"} vs bulan lalu
                  </>
                )}
              </p>
            </div>
            <div className={styles.flowStat}>
              <span className={styles.flowLabel}>Arus kas bersih</span>
              <p className={`${styles.flowAmount} ${current.net >= 0 ? styles.flowNet : styles.flowNegative} num`}>{formatSignedIDR(current.net)}</p>
              <p className={styles.flowDelta}>Bulan lalu {formatSignedIDR(previous.net)}</p>
            </div>
          </div>

          <div className={styles.flowBarWrap}>
            <div
              className={styles.flowBar}
              role="img"
              aria-label={expenseRatio !== null ? `Pengeluaran memakai ${formatPercent(expenseRatio)} dari pemasukan bulan ini.` : "Belum ada pemasukan bulan ini."}
            >
              <span className={styles.flowBarFill} style={{ width: `${expenseRatio === null ? 0 : Math.min(100, expenseRatio)}%` }} />
            </div>
            <p className={styles.flowCaption}>
              {expenseRatio !== null
                ? `${formatPercent(expenseRatio)} dari pemasukan bulan ini terpakai untuk pengeluaran.`
                : "Belum ada pemasukan bulan ini, jadi rasio pemakaian belum bisa dihitung."}
            </p>
          </div>

          <p className={styles.cashNote}>Dibandingkan dengan bulan kalender sebelumnya; transaksi manual dan hasil sinkronisasi sama-sama dihitung.</p>
        </article>

        <article className={`${ui.panel} ${ui.panelPad} ${styles.recentPanel}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Transaksi terbaru</h2>
              <p className={ui.panelSub}>Aktivitas terakhir di semua akunmu</p>
            </div>
            <Link href="/transactions" className={ui.panelLink}>
              Lihat semua <ArrowRight size={13} />
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <Plus size={20} />
              </span>
              <p className={ui.emptyTitle}>Belum ada transaksi</p>
              <p className={ui.emptyText}>Transaksi dari akun terhubung atau catatan manual akan tampil di sini.</p>
              <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={() => setShowAdd(true)}>
                <Plus size={14} /> Catat transaksi
              </button>
            </div>
          ) : (
            <ul className={styles.txList}>
              {recent.map((tx) => {
                const meta = CATEGORY_MAP[tx.categoryId];
                const income = tx.type === "income";
                const transfer = tx.type === "transfer";
                return (
                  <li key={tx.id}>
                    <button type="button" className={styles.txRow} onClick={() => setDetailId(tx.id)}>
                      <span className={styles.txIcon} style={{ background: meta.soft, color: meta.color }}>
                        <CategoryIcon categoryId={tx.categoryId} size={16} />
                      </span>
                      <span className={styles.txInfo}>
                        <strong>{tx.description}</strong>
                        <span>
                          {meta.label} · {accountLabel(tx)}
                        </span>
                      </span>
                      <span className={styles.txRight}>
                        <span className={`${styles.txAmount} ${income ? styles.txIncome : transfer ? styles.txTransfer : ""} num`}>
                          {transfer ? formatIDR(tx.amount) : formatSignedIDR(income ? tx.amount : -tx.amount)}
                        </span>
                        <span className={styles.txTime}>{formatRelativeTime(tx.occurredAt, now)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </section>

      {quickModal && (
        <Modal
          title={quickModal.kind === "more" ? "Menu lainnya" : `Aksi cepat: ${quickModal.title}`}
          description={
            quickModal.kind === "more"
              ? "Buka modul Finora lainnya dari tampilan mobile."
              : "Pintasan tersedia sebagai entry point; eksekusi perpindahan dana di luar cakupan baseline FSD."
          }
          onClose={() => setQuickModal(null)}
          size="sm"
        >
          {quickModal.kind === "more" ? (
            <nav className={styles.moreList} aria-label="Menu lainnya">
              {[
                { href: "/transactions", label: "Transaksi" },
                { href: "/budgets", label: "Anggaran" },
                { href: "/goals", label: "Target tabungan" },
                { href: "/bills", label: "Tagihan berulang" },
                { href: "/reports", label: "Laporan" },
                { href: "/accounts", label: "Akun terhubung" },
                { href: "/notifications", label: "Notifikasi" },
                { href: "/settings", label: "Pengaturan" },
              ].map((item) => (
                <Link key={item.href} href={item.href} className={styles.moreLink} onClick={() => setQuickModal(null)}>
                  {item.label}
                  <ArrowRight size={14} />
                </Link>
              ))}
            </nav>
          ) : (
            <p className={styles.quickNote}>
              Fitur <strong>{quickModal.title}</strong> akan dihubungkan ke provider resmi pada tahap integrasi berikutnya. Untuk sementara, kamu tetap bisa mencatat perpindahan saldo antar akun lewat transaksi manual bertipe Transfer.
            </p>
          )}
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setQuickModal(null)}>
              Tutup
            </button>
          </div>
        </Modal>
      )}

      {showAdd && <AddTransactionModal onClose={() => setShowAdd(false)} />}
      {detailId && <TransactionDetailModal transactionId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
