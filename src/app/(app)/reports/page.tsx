"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, FileText, Printer, RefreshCw } from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { BalanceAreaChart } from "@/components/charts";
import { Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./reports.module.css";
import {
  CATEGORY_MAP,
  formatDateLong,
  formatDateShort,
  formatDateTime,
  formatIDR,
  formatSignedIDR,
  monthKey,
  type Report,
} from "@/lib/finance";
import { ensureMonthlyReports, fetchReportCsv, refreshReport } from "@/lib/store";

export default function ReportsPage() {
  const { notify } = useFinora();
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await ensureMonthlyReports();
        if (cancelled) return;
        setReports(list);
        setSelectedId(list[0]?.id ?? null);
      } catch (error) {
        if (!cancelled) {
          notify(error instanceof Error ? error.message : "Laporan belum berhasil dimuat.", "error");
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notify]);

  const selected = reports.find((report) => report.id === selectedId) ?? reports[0] ?? null;
  const currentKey = monthKey(new Date());
  const isCurrentMonth = selected ? monthKey(selected.periodStart) === currentKey : false;

  async function handleRefresh() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const updated = await refreshReport(selected.id);
      setReports((list) => list.map((report) => (report.id === updated.id ? updated : report)));
      notify("Laporan berhasil diperbarui dari data terbaru.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Laporan belum berhasil diperbarui.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleCsv() {
    if (!selected) return;
    try {
      const csv = await fetchReportCsv(selected.id);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `finora-laporan-${monthKey(selected.periodStart)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("CSV laporan berhasil diunduh.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "CSV laporan belum berhasil diunduh.", "error");
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>Laporan keuangan</h1>
          <p className={ui.pageSub}>Ringkasan otomatis per bulan berisi pemasukan, pengeluaran, arus kas bersih, kategori, dan tren saldo.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setHelpOpen(true)}>
            <FileText size={15} />
            Cara kerja laporan
          </button>
        </div>
      </header>

      <div className={styles.layout}>
        <aside className={`${ui.panel} ${styles.listPanel} no-print`} aria-label="Daftar laporan bulanan">
          <div className={styles.listHead}>
            <h2 className={styles.listTitle}>Laporan bulanan</h2>
            <p className={styles.listSub}>{loaded ? `${reports.length} periode tersimpan` : "Memuat periode..."}</p>
          </div>
          {loaded && reports.length > 0 && (
            <ul className={styles.reportList}>
              {reports.map((report) => {
                const active = report.id === selected?.id;
                return (
                  <li key={report.id}>
                    <button type="button" className={`${styles.reportItem} ${active ? styles.reportItemActive : ""}`} onClick={() => setSelectedId(report.id)} aria-current={active ? "true" : undefined}>
                      <span className={styles.reportMonth}>{report.label}</span>
                      <span className={`${styles.reportNet} ${report.payload.netCashFlow >= 0 ? styles.netPositive : styles.netNegative} num`}>
                        {formatSignedIDR(report.payload.netCashFlow)}
                      </span>
                      <span className={styles.reportMeta}>
                        {report.payload.transactionCount} transaksi · dibuat {formatDateShort(report.generatedAt)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className={`${ui.panel} ${styles.sheet} print-area`} aria-label="Isi laporan keuangan">
          {!loaded ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <FileText size={20} />
              </span>
              <p className={ui.emptyTitle}>Menyiapkan laporan...</p>
              <p className={ui.emptyText}>Sistem merangkum transaksi per bulan menjadi laporan otomatis.</p>
            </div>
          ) : !selected ? (
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <FileText size={20} />
              </span>
              <p className={ui.emptyTitle}>Belum ada laporan</p>
              <p className={ui.emptyText}>Laporan terbentuk otomatis setelah ada transaksi tercatat. Catat transaksi manual atau hubungkan akun terlebih dahulu.</p>
              <Link href="/transactions" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`}>
                Lihat transaksi <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <>
              <header className={styles.sheetHead}>
                <div className={styles.sheetHeadText}>
                  <span className={styles.sheetLabel}>Laporan keuangan bulanan</span>
                  <h2 className={styles.sheetTitle}>{selected.label}</h2>
                  <p className={styles.sheetPeriod}>
                    {formatDateLong(selected.periodStart)} – {formatDateLong(selected.periodEnd)}
                    <span> · Dibuat {formatDateTime(selected.generatedAt)}</span>
                  </p>
                </div>
                <div className={`${styles.sheetActions} no-print`}>
                  <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={handleRefresh} disabled={busy}>
                    {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
                    {busy ? "Memperbarui..." : "Perbarui"}
                  </button>
                  <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={handleCsv}>
                    <Download size={13} />
                    CSV
                  </button>
                  <button type="button" className={`${ui.button} ${ui.primary} ${ui.small}`} onClick={handlePrint}>
                    <Printer size={13} />
                    Cetak / PDF
                  </button>
                </div>
              </header>

              {isCurrentMonth && (
                <p className={styles.snapshotNote}>
                  Ini laporan bulan berjalan dan tersimpan sebagai snapshot. Selesaikan transaksi baru, lalu tekan <strong>Perbarui</strong> agar angka bulan ini mengikuti data terbaru.
                </p>
              )}

              <div className={styles.totalsGrid}>
                <div className={styles.totalBlock}>
                  <span className={styles.totalLabel}>Total pemasukan</span>
                  <p className={`${styles.totalValue} ${styles.incomeColor} num`}>{formatIDR(selected.payload.totalIncome)}</p>
                </div>
                <div className={styles.totalBlock}>
                  <span className={styles.totalLabel}>Total pengeluaran</span>
                  <p className={`${styles.totalValue} num`}>{formatIDR(selected.payload.totalExpense)}</p>
                </div>
                <div className={styles.totalBlock}>
                  <span className={styles.totalLabel}>Arus kas bersih</span>
                  <p className={`${styles.totalValue} ${selected.payload.netCashFlow >= 0 ? styles.netColor : styles.negativeColor} num`}>{formatSignedIDR(selected.payload.netCashFlow)}</p>
                </div>
              </div>

              <div className={styles.reportGrid}>
                <section className={styles.reportSection} aria-labelledby="report-categories-title">
                  <div className={styles.sectionHead}>
                    <h3 className={styles.sectionTitle} id="report-categories-title">
                      Kategori pengeluaran
                    </h3>
                    <span className={styles.sectionMeta}>Total {formatIDR(selected.payload.totalExpense)}</span>
                  </div>
                  {selected.payload.categories.length === 0 ? (
                    <p className={styles.sectionEmpty}>Tidak ada pengeluaran pada periode ini.</p>
                  ) : (
                    <ul className={styles.categoryList}>
                      {selected.payload.categories.map((item) => {
                        const meta = CATEGORY_MAP[item.categoryId];
                        return (
                          <li key={item.categoryId} className={styles.categoryItem}>
                            <div className={styles.categoryLine}>
                              <span className={styles.categoryName}>
                                <span className={styles.categoryDot} style={{ background: meta.color }} />
                                {meta.label}
                              </span>
                              <span className={styles.categoryNumbers}>
                                <span className="num">{formatIDR(item.amount)}</span>
                                <strong className="num">{item.percentage}%</strong>
                              </span>
                            </div>
                            <div className={styles.categoryTrack} aria-hidden="true">
                              <span style={{ width: `${item.percentage}%`, background: meta.color }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className={styles.percentFoot}>Persentase dibulatkan dan berjumlah 100%.</p>
                </section>

                <section className={styles.reportSection} aria-labelledby="report-trend-title">
                  <div className={styles.sectionHead}>
                    <h3 className={styles.sectionTitle} id="report-trend-title">
                      Tren saldo
                    </h3>
                    <span className={styles.sectionMeta}>Sepanjang periode</span>
                  </div>
                  <div className={styles.trendChart}>
                    <BalanceAreaChart
                      points={selected.payload.trend}
                      height={206}
                      tone="light"
                      ariaLabel={`Grafik tren saldo ${selected.label}.`}
                    />
                  </div>
                  <p className={styles.trendNote}>Saldo dihitung dari total akun terhubung saat ini dikurangi arus kas setelah tiap titik.</p>
                </section>
              </div>

              <footer className={styles.sheetFoot}>
                <span>{selected.payload.transactionCount} transaksi tercatat dalam periode ini</span>
                <span>Finora · laporan otomatis</span>
              </footer>
            </>
          )}
        </section>
      </div>

      {helpOpen && (
        <Modal title="Cara kerja laporan otomatis" description="Ringkasan singkat aturan laporan bulanan Finora." onClose={() => setHelpOpen(false)}>
          <ul className={styles.helpList}>
            <li>Laporan dibuat otomatis untuk setiap bulan yang memiliki transaksi, lalu disimpan sebagai snapshot historis.</li>
            <li>Isi laporan: total pemasukan, total pengeluaran, arus kas bersih (pemasukan − pengeluaran), kategori pengeluaran, dan tren saldo.</li>
            <li>Tekan <strong>Perbarui</strong> untuk membentuk ulang snapshot bulan terpilih dari data terbaru.</li>
            <li>Ekspor CSV mengunduh angka ringkasan, kategori, dan tren saldo. Cetak / PDF memakai dialog cetak browser.</li>
            <li>Persentase kategori dibulatkan ke bilangan bulat dengan metode sisa terbesar agar totalnya 100%.</li>
          </ul>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setHelpOpen(false)}>
              Tutup
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
