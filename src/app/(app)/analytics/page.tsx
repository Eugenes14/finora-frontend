"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChartPie, Wallet } from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { TransactionDetailModal } from "@/components/TransactionModals";
import { BalanceAreaChart, CashflowBars, DonutChart } from "@/components/charts";
import { CategoryIcon } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./analytics.module.css";
import {
  CATEGORY_MAP,
  RANGE_ORDER,
  RANGE_TEXT,
  balanceTrend,
  cashflowBuckets,
  expenseBreakdown,
  formatDateShort,
  formatIDR,
  formatPercent,
  formatShortDay,
  formatSignedIDR,
  percentChange,
  rangeWindow,
  sumConnectedBalance,
  totalsInRange,
  type CategoryId,
  type RangeKey,
} from "@/lib/finance";

export default function AnalyticsPage() {
  const { accounts, transactions } = useFinora();
  const [range, setRange] = useState<RangeKey>("1M");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(null);
  const [hoverCategory, setHoverCategory] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const now = new Date();
  const period = rangeWindow(range, now);
  const totals = totalsInRange(transactions, period.start, period.end);
  const previous = totalsInRange(transactions, period.prevStart, period.prevEnd, true);
  const incomeChange = percentChange(totals.income, previous.income);
  const expenseChange = percentChange(totals.expense, previous.expense);
  const netDiff = totals.net - previous.net;
  const buckets = cashflowBuckets(transactions, range, now);
  const totalBalance = sumConnectedBalance(accounts);
  const trend = balanceTrend(transactions, totalBalance, range, now);
  const trendDelta = trend.length > 1 ? trend[trend.length - 1].balance - trend[0].balance : 0;
  const trendPct = trend.length > 1 && trend[0].balance !== 0 ? Math.abs((trendDelta / trend[0].balance) * 100) : null;
  const breakdown = expenseBreakdown(transactions, period.start, period.end);
  const selectedBreakdown = breakdown.find((item) => item.categoryId === selectedCategory) ?? breakdown[0] ?? null;
  const highlightedId = hoverCategory ?? selectedBreakdown?.categoryId ?? null;

  const segments = breakdown.map((item) => {
    const meta = CATEGORY_MAP[item.categoryId];
    return { id: item.categoryId, label: meta.label, value: item.amount, percentage: item.percentage, color: meta.color };
  });

  const drillTransactions = selectedBreakdown
    ? transactions
        .filter((tx) => {
          if (tx.type !== "expense" || tx.categoryId !== selectedBreakdown.categoryId) return false;
          const ms = new Date(tx.occurredAt).getTime();
          return ms >= period.start.getTime() && ms <= period.end.getTime();
        })
        .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    : [];
  const accountName = (accountId: string | null) => accounts.find((account) => account.id === accountId)?.displayName ?? "Tanpa akun";

  function selectRange(nextRange: RangeKey) {
    setRange(nextRange);
    setHoverCategory(null);
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Analitik <em>keuangan.</em>
          </h1>
          <p className={ui.pageSub}>Pahami tren pemasukan, pengeluaran, dan komposisi kategori pada rentang waktu yang kamu pilih.</p>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.periodPanel}`} aria-label="Ringkasan periode">
        <div className={styles.periodHead}>
          <div>
            <span className={styles.periodLabel}>Periode terpilih</span>
            <p className={styles.periodRange}>
              {formatDateShort(period.start)} – {formatDateShort(period.end)}
            </p>
            <p className={styles.periodCompare}>
              Dibandingkan {formatShortDay(period.prevStart)} – {formatShortDay(period.prevEnd)}
            </p>
          </div>
          <div className={ui.segmented} role="group" aria-label="Rentang periode analitik">
            {RANGE_ORDER.map((key) => (
              <button key={key} type="button" className={range === key ? ui.segActive : ""} aria-pressed={range === key} onClick={() => selectRange(key)}>
                {key}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.statGrid}>
          <div className={styles.statBlock}>
            <span className={styles.statLabel}>
              <span className={`${styles.statIcon} ${styles.statIconUp}`}>
                <ArrowUpRight size={14} />
              </span>
              Total pemasukan
            </span>
            <p className={`${styles.statValue} ${styles.valueIncome} num`}>{formatIDR(totals.income)}</p>
            <p className={styles.statDelta}>
              {incomeChange === null ? (
                "Belum ada pembanding di periode sebelumnya"
              ) : (
                <>
                  <strong className={incomeChange >= 0 ? styles.good : styles.bad}>
                    {incomeChange >= 0 ? "▲" : "▼"} {formatPercent(Math.abs(incomeChange))}
                  </strong>{" "}
                  {incomeChange >= 0 ? "lebih tinggi" : "lebih rendah"} dari {formatIDR(previous.income)}
                </>
              )}
            </p>
          </div>

          <div className={styles.statBlock}>
            <span className={styles.statLabel}>
              <span className={`${styles.statIcon} ${styles.statIconDown}`}>
                <ArrowDownRight size={14} />
              </span>
              Total pengeluaran
            </span>
            <p className={`${styles.statValue} ${styles.valueExpense} num`}>{formatIDR(totals.expense)}</p>
            <p className={styles.statDelta}>
              {expenseChange === null ? (
                "Belum ada pembanding di periode sebelumnya"
              ) : (
                <>
                  <strong className={(expenseChange <= 0 ? styles.good : styles.bad) ?? ""}>
                    {expenseChange >= 0 ? "▲" : "▼"} {formatPercent(Math.abs(expenseChange))}
                  </strong>{" "}
                  {expenseChange >= 0 ? "lebih tinggi" : "lebih rendah"} dari {formatIDR(previous.expense)}
                </>
              )}
            </p>
          </div>

          <div className={styles.statBlock}>
            <span className={styles.statLabel}>
              <span className={`${styles.statIcon} ${styles.statIconNet}`}>
                <Wallet size={14} />
              </span>
              Arus kas bersih
            </span>
            <p className={`${styles.statValue} ${totals.net >= 0 ? styles.valueNet : styles.valueNegative} num`}>{formatSignedIDR(totals.net)}</p>
            <p className={styles.statDelta}>
              <strong className={netDiff >= 0 ? styles.good : styles.bad}>
                {netDiff >= 0 ? "+" : "-"}
                {formatIDR(Math.abs(netDiff))}
              </strong>{" "}
              vs periode sebelumnya ({formatSignedIDR(previous.net)})
            </p>
          </div>
        </div>
        <p className={styles.periodNote}>Total mencakup transaksi provider dan catatan manual dalam rentang tanggal; persentase memakai periode pembanding yang sama panjang.</p>
      </section>

      <section className={styles.trendGrid}>
        <article className={`${ui.panel} ${ui.panelPad}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Arus kas per periode</h2>
              <p className={ui.panelSub}>Pemasukan dan pengeluaran dibagi rata sepanjang {RANGE_TEXT[range]}</p>
            </div>
            <div className={styles.legend} aria-label="Legenda grafik">
              <span>
                <i className={styles.legendIncome} /> Pemasukan
              </span>
              <span>
                <i className={styles.legendExpense} /> Pengeluaran
              </span>
            </div>
          </div>
          <CashflowBars buckets={buckets} height={252} tone="light" />
          <p className={styles.chartNote}>Arahkan kursor ke salah satu rentang untuk melihat rincian pemasukan, pengeluaran, dan arus kas bersihnya.</p>
        </article>

        <article className={styles.trendPanel}>
          <div className={styles.trendHead}>
            <div>
              <h2 className={styles.trendTitle}>Tren saldo</h2>
              <p className={styles.trendSub}>{RANGE_TEXT[range]}</p>
            </div>
            <span className={styles.trendValueLabel}>Saldo terakhir</span>
          </div>
          <p className={`${styles.trendValue} num`}>{formatIDR(totalBalance)}</p>
          <p className={styles.trendDelta}>
            {trend.length > 1 && trendDelta !== 0 ? (
              <>
                <strong className={trendDelta > 0 ? styles.trendUp : styles.trendDown}>
                  {trendDelta > 0 ? "Naik" : "Turun"} {formatIDR(Math.abs(trendDelta))}
                </strong>
                {trendPct !== null ? ` (${formatPercent(trendPct)})` : ""} dalam periode ini.
              </>
            ) : (
              "Belum ada perubahan saldo pada periode ini."
            )}
          </p>
          <div className={styles.trendChart}>
            <BalanceAreaChart points={trend} height={208} tone="dark" />
          </div>
        </article>
      </section>

      <section className={styles.categoryGrid}>
        <article className={`${ui.panel} ${ui.panelPad}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Analisis kategori</h2>
              <p className={ui.panelSub}>Komposisi pengeluaran {RANGE_TEXT[range]} · {formatIDR(totals.expense)}</p>
            </div>
          </div>

          {segments.length === 0 ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <ChartPie size={20} />
              </span>
              <p className={ui.emptyTitle}>Belum ada pengeluaran</p>
              <p className={ui.emptyText}>Tidak ada transaksi pengeluaran pada periode ini. Coba pilih rentang waktu lain.</p>
            </div>
          ) : (
            <>
              <div className={styles.categoryBody}>
                <div className={styles.categoryDonut}>
                  <DonutChart
                    segments={segments}
                    total={totals.expense}
                    centerCaption="Total pengeluaran"
                    highlightId={highlightedId}
                    onHover={setHoverCategory}
                    onSelect={(id) => setSelectedCategory(id as CategoryId)}
                    size={182}
                  />
                </div>
                <div className={styles.legendList} role="group" aria-label="Pilih kategori untuk drill-down">
                  {breakdown.map((item) => {
                    const meta = CATEGORY_MAP[item.categoryId];
                    const isSelected = selectedBreakdown?.categoryId === item.categoryId;
                    return (
                      <button
                        key={item.categoryId}
                        type="button"
                        className={`${styles.categoryRow} ${isSelected ? styles.categoryRowActive : ""}`}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedCategory(item.categoryId)}
                        onPointerEnter={() => setHoverCategory(item.categoryId)}
                        onPointerLeave={() => setHoverCategory(null)}
                      >
                        <span className={styles.categoryDot} style={{ background: meta.color }} />
                        <span className={styles.categoryInfo}>
                          <span className={styles.categoryName}>{meta.label}</span>
                          <span className={`${styles.categoryAmount} num`}>{formatIDR(item.amount)}</span>
                        </span>
                        <span className={`${styles.categoryPct} num`}>{item.percentage}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={styles.percentNote}>Persentase dibulatkan ke bilangan bulat dengan metode sisa terbesar sehingga totalnya selalu 100%.</p>
            </>
          )}
        </article>

        <article className={`${ui.panel} ${ui.panelPad} ${styles.drillPanel}`}>
          <div className={ui.panelHead}>
            <div>
              <h2 className={ui.panelTitle}>Drill-down kategori</h2>
              <p className={ui.panelSub}>Transaksi pembentuk nilai kategori yang dipilih</p>
            </div>
            {selectedBreakdown && (
              <span className={`${ui.badge} ${ui.badgeNeutral}`}>
                <span className={styles.badgeDot} style={{ background: CATEGORY_MAP[selectedBreakdown.categoryId].color }} />
                {CATEGORY_MAP[selectedBreakdown.categoryId].label}
              </span>
            )}
          </div>

          {!selectedBreakdown ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <ChartPie size={20} />
              </span>
              <p className={ui.emptyTitle}>Belum ada kategori untuk ditelusuri</p>
              <p className={ui.emptyText}>Setelah ada pengeluaran pada periode ini, pilih kategori untuk melihat transaksi pembentuknya.</p>
            </div>
          ) : (
            <>
              <div className={styles.drillSummary}>
                <div>
                  <span className={styles.drillLabel}>Total kategori</span>
                  <p className={`${styles.drillAmount} num`}>{formatIDR(selectedBreakdown.amount)}</p>
                </div>
                <div className={styles.drillMeta}>
                  <span>
                    <strong>{selectedBreakdown.percentage}%</strong> dari pengeluaran
                  </span>
                  <span>{drillTransactions.length} transaksi</span>
                </div>
              </div>

              <ul className={styles.drillList}>
                {drillTransactions.slice(0, 5).map((tx) => {
                  const meta = CATEGORY_MAP[tx.categoryId];
                  return (
                    <li key={tx.id}>
                      <button type="button" className={styles.drillItem} onClick={() => setDetailId(tx.id)} aria-label={`Lihat detail transaksi ${tx.description}`}>
                        <span className={styles.drillIcon} style={{ background: meta.soft, color: meta.color }}>
                          <CategoryIcon categoryId={tx.categoryId} size={15} />
                        </span>
                        <span className={styles.drillInfo}>
                          <strong>{tx.description}</strong>
                          <span>
                            {formatDateShort(tx.occurredAt)} · {accountName(tx.accountId)}
                          </span>
                        </span>
                        <span className={`${styles.drillTxAmount} num`}>{formatSignedIDR(-tx.amount)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className={styles.drillFoot}>
                <span className={styles.drillFootNote}>
                  {drillTransactions.length > 5 ? `Menampilkan 5 dari ${drillTransactions.length} transaksi.` : "Menampilkan semua transaksi kategori ini."}
                </span>
                <Link href={`/transactions?category=${selectedBreakdown.categoryId}`} className={ui.panelLink}>
                  Lihat semua di Transaksi <ArrowRight size={13} />
                </Link>
              </div>
            </>
          )}
        </article>
      </section>

      {detailId && <TransactionDetailModal transactionId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
