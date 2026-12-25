"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, RotateCcw, Search, SearchX } from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { AddTransactionModal, TransactionDetailModal } from "@/components/TransactionModals";
import { Dropdown } from "@/components/Dropdown";
import { CategoryIcon } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./transactions.module.css";
import {
  CATEGORY_MAP,
  dateInputValue,
  formatDateShort,
  formatIDR,
  formatSignedIDR,
  formatTime,
  type Transaction,
  type TxType,
} from "@/lib/finance";

type TypeFilter = "all" | TxType;

const PAGE_SIZE = 10;

export default function TransactionsPage() {
  const { accounts, transactions, categories } = useFinora();
  const [showAdd, setShowAdd] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const category = params.get("category");
      if (category && category in CATEGORY_MAP) setCategoryFilter(category);
      const account = params.get("account");
      if (account) setAccountFilter(account);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const accountName = (accountId: string | null) => (accountId ? accountById.get(accountId)?.displayName ?? "Akun tidak ditemukan" : "Tanpa akun");
  const accountLabel = (tx: Transaction) =>
    tx.type === "transfer" ? `${accountName(tx.accountId)} → ${accountName(tx.counterAccountId ?? null)}` : accountName(tx.accountId);
  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const activeFilters =
    (query.trim() ? 1 : 0) +
    (typeFilter !== "all" ? 1 : 0) +
    (accountFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (minAmount ? 1 : 0) +
    (maxAmount ? 1 : 0);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    const min = minAmount ? Number(minAmount) : null;
    const max = maxAmount ? Number(maxAmount) : null;
    return [...transactions]
      .filter((tx) => {
        const meta = CATEGORY_MAP[tx.categoryId];
        const accountLabelText = tx.type === "transfer" ? `${tx.accountId ? accountById.get(tx.accountId)?.displayName ?? "" : "tanpa akun"} transfer ${tx.counterAccountId ? accountById.get(tx.counterAccountId)?.displayName ?? "" : "tanpa akun"}` : tx.accountId ? accountById.get(tx.accountId)?.displayName ?? "" : "tanpa akun";
        if (search) {
          const haystack = `${tx.description} ${meta.label} ${accountLabelText} ${tx.source === "manual" ? "manual" : "provider"}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        if (typeFilter !== "all" && tx.type !== typeFilter) return false;
        if (accountFilter === "none" && tx.accountId !== null) return false;
        if (accountFilter !== "all" && accountFilter !== "none" && tx.accountId !== accountFilter && tx.counterAccountId !== accountFilter) return false;
        if (categoryFilter !== "all" && tx.categoryId !== categoryFilter) return false;
        const txDate = dateInputValue(tx.occurredAt);
        if (dateFrom && txDate < dateFrom) return false;
        if (dateTo && txDate > dateTo) return false;
        if (min !== null && tx.amount < min) return false;
        if (max !== null && tx.amount > max) return false;
        return true;
      })
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime() || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [transactions, query, typeFilter, accountFilter, categoryFilter, dateFrom, dateTo, minAmount, maxAmount, accountById]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(filtered.length, currentPage * PAGE_SIZE);

  function resetFilters() {
    setQuery("");
    setTypeFilter("all");
    setAccountFilter("all");
    setCategoryFilter("all");
    setDateFrom("");
    setDateTo("");
    setMinAmount("");
    setMaxAmount("");
    setPage(1);
  }

  function digitsOnly(value: string): string {
    return value.replace(/\D/g, "").slice(0, 12);
  }

  function renderTags(tx: Transaction) {
    if (!tx.edited && tx.source !== "manual") return null;
    return (
      <span className={styles.tags}>
        {tx.source === "manual" && <span className={styles.microTag}>Manual</span>}
        {tx.edited && <span className={`${styles.microTag} ${styles.microTagEdited}`}>Dikoreksi</span>}
      </span>
    );
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Transaksi
          </h1>
          <p className={ui.pageSub}>Telusuri pemasukan dan pengeluaran dari akun terhubung maupun catatan manual, lalu buka detail untuk koreksi.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => setShowAdd(true)}>
            <Plus size={16} />
            Tambah transaksi
          </button>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.filterPanel}`} aria-label="Filter transaksi">
        <div className={styles.filterRow}>
          <div className={`${styles.filterField} ${styles.searchField}`}>
            <label className={styles.filterLabel} htmlFor="tx-search">
              Cari transaksi
            </label>
            <div className={ui.inputWrap}>
              <Search size={15} />
              <input id="tx-search" className={`${ui.input} ${ui.inputWithIcon}`} type="search" placeholder="Deskripsi, kategori, atau akun..." value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
            </div>
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-type">
              Tipe
            </label>
            <Dropdown
              id="tx-type"
              value={typeFilter}
              options={[
                { value: "all", label: "Semua tipe" },
                { value: "income", label: "Pemasukan" },
                { value: "expense", label: "Pengeluaran" },
                { value: "transfer", label: "Transfer" },
              ]}
              onChange={(value) => { setTypeFilter(value as TypeFilter); setPage(1); }}
            />
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-account">
              Akun
            </label>
            <Dropdown
              id="tx-account"
              value={accountFilter}
              options={[
                { value: "all", label: "Semua akun" },
                { value: "none", label: "Tanpa akun" },
                ...accounts.map((account) => ({ value: account.id, label: account.displayName })),
              ]}
              onChange={(value) => { setAccountFilter(value); setPage(1); }}
            />
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-category">
              Kategori
            </label>
            <Dropdown
              id="tx-category"
              value={categoryFilter}
              options={[
                { value: "all", label: "Semua kategori" },
                ...categories.filter((category) => category.type === "expense").map((category) => ({ value: category.id, label: category.label, group: "Pengeluaran" })),
                ...categories.filter((category) => category.type === "income").map((category) => ({ value: category.id, label: category.label, group: "Pemasukan" })),
                ...categories.filter((category) => category.type === "transfer").map((category) => ({ value: category.id, label: category.label, group: "Transfer" })),
              ]}
              onChange={(value) => { setCategoryFilter(value); setPage(1); }}
            />
          </div>
        </div>

        <div className={`${styles.filterRow} ${styles.filterRowSecondary}`}>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-from">
              Dari tanggal
            </label>
            <input id="tx-from" className={ui.input} type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} />
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-to">
              Sampai tanggal
            </label>
            <input id="tx-to" className={ui.input} type="date" value={dateTo} max={dateFrom || undefined} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} />
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-min">
              Nominal min
            </label>
            <div className={ui.inputWrap}>
              <span className={ui.inputPrefix}>Rp</span>
              <input id="tx-min" className={`${ui.input} ${ui.inputWithPrefix} num`} type="text" inputMode="numeric" placeholder="0" value={minAmount ? Number(minAmount).toLocaleString("id-ID") : ""} onChange={(event) => { setMinAmount(digitsOnly(event.target.value)); setPage(1); }} />
            </div>
          </div>
          <div className={styles.filterField}>
            <label className={styles.filterLabel} htmlFor="tx-max">
              Nominal maks
            </label>
            <div className={ui.inputWrap}>
              <span className={ui.inputPrefix}>Rp</span>
              <input id="tx-max" className={`${ui.input} ${ui.inputWithPrefix} num`} type="text" inputMode="numeric" placeholder="0" value={maxAmount ? Number(maxAmount).toLocaleString("id-ID") : ""} onChange={(event) => { setMaxAmount(digitsOnly(event.target.value)); setPage(1); }} />
            </div>
          </div>
          <div className={styles.filterActions}>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={resetFilters} disabled={activeFilters === 0}>
              <RotateCcw size={13} />
              Reset{activeFilters > 0 ? ` (${activeFilters})` : ""}
            </button>
          </div>
        </div>
        {dateRangeInvalid && (
          <p className={styles.filterWarning} role="alert">
            Tanggal mulai melebihi tanggal akhir, sehingga tidak ada transaksi yang bisa cocok. Perbaiki rentang tanggal atau tekan Reset.
          </p>
        )}
      </section>

      <section className={ui.panel} aria-label="Daftar transaksi">
        {filtered.length === 0 ? (
          <div className={styles.emptyWrap}>
            {transactions.length === 0 ? (
              <div className={ui.empty}>
                <span className={ui.emptyIcon}>
                  <SearchX size={20} />
                </span>
                <p className={ui.emptyTitle}>Belum ada transaksi</p>
                <p className={ui.emptyText}>Catat transaksi manual atau hubungkan akun agar transaksi dari provider muncul di sini.</p>
                <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={() => setShowAdd(true)}>
                  <Plus size={14} /> Tambah transaksi
                </button>
              </div>
            ) : (
              <div className={ui.empty}>
                <span className={ui.emptyIcon}>
                  <SearchX size={20} />
                </span>
                <p className={ui.emptyTitle}>Tidak ada transaksi yang cocok</p>
                <p className={ui.emptyText}>Ubah kata kunci atau filter yang aktif untuk melihat hasil lainnya.</p>
                <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small} ${ui.emptyAction}`} onClick={resetFilters}>
                  <RotateCcw size={13} /> Reset filter
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <caption className={ui.srOnly}>Daftar transaksi keuangan, terbaru di atas</caption>
                <thead>
                  <tr>
                    <th scope="col">Transaksi</th>
                    <th scope="col">Kategori</th>
                    <th scope="col">Akun</th>
                    <th scope="col">Tipe</th>
                    <th scope="col">Tanggal</th>
                    <th scope="col" className={styles.alignRight}>
                      Nominal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((tx) => {
                    const meta = CATEGORY_MAP[tx.categoryId];
                    const income = tx.type === "income";
                    return (
                      <tr
                        key={tx.id}
                        className={styles.row}
                        tabIndex={0}
                        onClick={() => setDetailId(tx.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setDetailId(tx.id);
                          }
                        }}
                        aria-label={`Lihat detail transaksi ${tx.description}`}
                      >
                        <td>
                          <div className={styles.descCell}>
                            <span className={styles.iconTile} style={{ background: meta.soft, color: meta.color }}>
                              <CategoryIcon categoryId={tx.categoryId} size={15} />
                            </span>
                            <div className={styles.descText}>
                              <strong>{tx.description}</strong>
                              {renderTags(tx)}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.categoryCell}>
                            <span className={styles.categoryDot} style={{ background: meta.color }} />
                            {meta.label}
                          </span>
                        </td>
                        <td className={styles.accountCell}>{accountLabel(tx)}</td>
                        <td>
                          <span className={`${ui.badge} ${income ? ui.badgeSuccess : tx.type === "transfer" ? ui.badgeInfo : ui.badgeCoral}`}>
                            {income ? "Pemasukan" : tx.type === "transfer" ? "Transfer" : "Pengeluaran"}
                          </span>
                        </td>
                        <td className={styles.dateCell}>
                          <span>{formatDateShort(tx.occurredAt)}</span>
                          <small>{formatTime(tx.occurredAt)}</small>
                        </td>
                        <td className={`${styles.amountCell} ${income ? styles.amountIncome : ""} num`}>
                          {tx.type === "transfer" ? formatIDR(tx.amount) : formatSignedIDR(income ? tx.amount : -tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className={styles.mobileList}>
              {pageItems.map((tx) => {
                const meta = CATEGORY_MAP[tx.categoryId];
                const income = tx.type === "income";
                return (
                  <li key={tx.id}>
                    <button type="button" className={styles.mobileCard} onClick={() => setDetailId(tx.id)}>
                      <span className={styles.mobileTop}>
                        <span className={styles.iconTile} style={{ background: meta.soft, color: meta.color }}>
                          <CategoryIcon categoryId={tx.categoryId} size={16} />
                        </span>
                        <span className={styles.mobileTitle}>
                          <strong>{tx.description}</strong>
                          <span>
                            {meta.label} · {accountLabel(tx)}
                          </span>
                        </span>
                        <span className={`${styles.mobileAmount} ${income ? styles.amountIncome : ""} num`}>
                          {tx.type === "transfer" ? formatIDR(tx.amount) : formatSignedIDR(income ? tx.amount : -tx.amount)}
                        </span>
                      </span>
                      <span className={styles.mobileMeta}>
                        <span>
                          {formatDateShort(tx.occurredAt)} · {formatTime(tx.occurredAt)}
                        </span>
                        <span className={styles.mobileTags}>
                          <span className={`${ui.badge} ${income ? ui.badgeSuccess : tx.type === "transfer" ? ui.badgeInfo : ui.badgeCoral}`}>
                            {income ? "Pemasukan" : tx.type === "transfer" ? "Transfer" : "Pengeluaran"}
                          </span>
                          {renderTags(tx)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className={styles.pagination}>
              <p className={styles.pageInfo}>
                Menampilkan {rangeStart}–{rangeEnd} dari {filtered.length} transaksi
                {activeFilters > 0 ? ` · ${activeFilters} filter aktif` : ""}
              </p>
              <div className={styles.pageControls}>
                <button type="button" className={ui.iconButton} onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1} aria-label="Halaman sebelumnya">
                  <ChevronLeft size={16} />
                </button>
                <span className={styles.pageCount} aria-live="polite">
                  {currentPage} / {totalPages}
                </span>
                <button type="button" className={ui.iconButton} onClick={() => setPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage >= totalPages} aria-label="Halaman berikutnya">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <p className={styles.footNote}>
        {categories.filter((category) => category.type === "expense" && category.isSystem).length} kategori pengeluaran sistem · transaksi manual ditandai “Manual” dan koreksi tercatat di jejak audit.
      </p>

      {showAdd && <AddTransactionModal onClose={() => setShowAdd(false)} />}
      {detailId && <TransactionDetailModal transactionId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
