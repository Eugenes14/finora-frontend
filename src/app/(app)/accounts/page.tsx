"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Clock,
  Info,
  Plus,
  RefreshCw,
  ShieldCheck,
  Unlink,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./accounts.module.css";
import {
  PROVIDER_LIST,
  PROVIDER_MAP,
  formatDateTime,
  formatIDR,
  formatRelativeTime,
  formatTime,
  sumConnectedBalance,
  type AccountStatus,
  type ProviderId,
  type SyncLog,
} from "@/lib/finance";
import {
  beginConnection,
  completeConnection,
  disconnectAccount,
  failConnection,
  reauthorizeAccount,
  syncAccount,
  syncAllAccounts,
} from "@/lib/store";

const STATUS_META: Record<AccountStatus, { label: string; badge: string }> = {
  connected: { label: "Terhubung", badge: ui.badgeSuccess },
  pending: { label: "Menunggu sinkronisasi", badge: ui.badgeInfo },
  needs_reauth: { label: "Perlu otorisasi ulang", badge: ui.badgeWarning },
  error: { label: "Gagal terhubung", badge: ui.badgeDanger },
  disconnected: { label: "Diputuskan", badge: ui.badgeNeutral },
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ProviderTile({ providerId, size = 44 }: { providerId: ProviderId; size?: number }) {
  const meta = PROVIDER_MAP[providerId];
  return (
    <span className={styles.providerTile} style={{ width: size, height: size, background: meta.soft, color: meta.color, fontSize: size * 0.24 }}>
      {meta.mark}
    </span>
  );
}

function ConnectAccountModal({ onClose }: { onClose: () => void }) {
  const { refresh, notify } = useFinora();
  const [step, setStep] = useState<"choose" | "authorize" | "syncing">("choose");
  const [providerId, setProviderId] = useState<ProviderId | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const provider = providerId ? PROVIDER_MAP[providerId] : null;
  const banks = PROVIDER_LIST.filter((item) => item.type === "bank");
  const wallets = PROVIDER_LIST.filter((item) => item.type === "ewallet");

  function chooseProvider(id: ProviderId) {
    const meta = PROVIDER_MAP[id];
    setProviderId(id);
    setDisplayName(`${meta.name} ${meta.type === "bank" ? "Tabungan" : "Utama"}`);
    setError("");
  }

  function goAuthorize() {
    if (!providerId) {
      setError("Pilih provider terlebih dahulu.");
      return;
    }
    if (displayName.trim().length < 2 || displayName.trim().length > 60) {
      setError("Nama tampilan akun harus 2–60 karakter.");
      return;
    }
    setError("");
    setStep("authorize");
  }

  async function handleAuthorize() {
    if (!providerId || !provider || busy) return;
    setBusy(true);
    setError("");
    const name = displayName.trim();
    try {
      const pending = await beginConnection(providerId, name);
      setStep("syncing");
      await wait(950);
      await completeConnection(pending.id);
      if (!mounted.current) return;
      refresh();
      notify(`${name} terhubung dan data awal berhasil disinkronkan.`);
      onClose();
    } catch (authError) {
      if (!mounted.current) return;
      setError(authError instanceof Error ? authError.message : "Otorisasi belum berhasil.");
      setStep("authorize");
      setBusy(false);
    }
  }

  async function handleFailure(reason: "cancelled" | "provider_error" | "expired") {
    if (!providerId || !provider || busy) return;
    setBusy(true);
    setError("");
    const name = displayName.trim();
    try {
      const pending = await beginConnection(providerId, name);
      await wait(320);
      await failConnection(pending.id, reason);
      if (!mounted.current) return;
      refresh();
      const messages: Record<typeof reason, string> = {
        cancelled: "Otorisasi dibatalkan. Akun belum terhubung dan tercatat gagal.",
        provider_error: `${provider.name} gagal merespons. Akun bisa dicoba lagi dari daftar.`,
        expired: "Token otorisasi kedaluwarsa. Akun perlu dihubungkan ulang.",
      };
      notify(messages[reason], "error");
      onClose();
    } catch (failError) {
      if (!mounted.current) return;
      setError(failError instanceof Error ? failError.message : "Simulasi kegagalan belum berhasil.");
      setBusy(false);
    }
  }

  const title = step === "choose" ? "Hubungkan akun" : step === "authorize" ? "Otorisasi provider" : "Menyinkronkan akun";
  const description =
    step === "choose"
      ? "Pilih bank atau e-wallet yang didukung, lalu siapkan nama tampilan akun."
      : step === "authorize"
        ? "Persetujuan dilakukan di kanal resmi provider. Pada mode demo ini, otorisasi disimulasikan."
        : "Referensi akun disimpan dan data awal diambil sesuai izin yang diberikan.";

  return (
    <Modal title={title} description={description} onClose={onClose} dismissible={step !== "syncing" && !busy} size="lg">
      {step === "choose" && (
        <>
          <div className={styles.providerGroups}>
            <div>
              <p className={styles.providerGroupLabel}>Bank</p>
              <div className={styles.providerGrid}>
                {banks.map((item) => (
                  <button key={item.id} type="button" className={`${styles.providerOption} ${providerId === item.id ? styles.providerOptionActive : ""}`} aria-pressed={providerId === item.id} onClick={() => chooseProvider(item.id)}>
                    <ProviderTile providerId={item.id} size={36} />
                    <span>
                      <strong>{item.name}</strong>
                      <small>Bank</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className={styles.providerGroupLabel}>E-wallet</p>
              <div className={styles.providerGrid}>
                {wallets.map((item) => (
                  <button key={item.id} type="button" className={`${styles.providerOption} ${providerId === item.id ? styles.providerOptionActive : ""}`} aria-pressed={providerId === item.id} onClick={() => chooseProvider(item.id)}>
                    <ProviderTile providerId={item.id} size={36} />
                    <span>
                      <strong>{item.name}</strong>
                      <small>E-wallet</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={ui.field}>
            <label className={ui.label} htmlFor="account-display-name">
              Nama tampilan akun
            </label>
            <input id="account-display-name" className={ui.input} type="text" minLength={2} maxLength={60} placeholder="Pilih provider dulu" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          </div>

          <div className={styles.permissionBox}>
            <p className={styles.permissionTitle}>Izin yang diminta</p>
            <ul className={styles.permissionList}>
              <li>
                <Check size={13} /> Melihat saldo dan membaca riwayat transaksi akun
              </li>
              <li>
                <Check size={13} /> Otorisasi melalui kanal resmi provider (disimulasikan)
              </li>
              <li>
                <Check size={13} /> Tidak termasuk memindahkan dana atau membayar tagihan
              </li>
            </ul>
            <p className={styles.securityNote}>
              <ShieldCheck size={14} /> Finora tidak pernah meminta PIN, password internet banking, atau OTP melalui formulir internal.
            </p>
          </div>

          {error && (
            <p className={ui.errorText} role="alert">
              <CircleAlert size={14} />
              {error}
            </p>
          )}

          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={onClose}>
              Batal
            </button>
            <button type="button" className={`${ui.button} ${ui.primary}`} onClick={goAuthorize} disabled={!providerId || displayName.trim().length < 2}>
              Lanjut ke otorisasi <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}

      {step === "authorize" && provider && (
        <>
          <div className={styles.simCard}>
            <div className={styles.simHead}>
              <ProviderTile providerId={provider.id} size={42} />
              <div>
                <strong>{provider.name}</strong>
                <span>Kanal otorisasi resmi · simulasi lokal</span>
              </div>
            </div>
            <p className={styles.simText}>
              Finora meminta izin baca untuk akun <strong>{displayName.trim()}</strong>. Tidak ada akses untuk memindahkan dana.
            </p>
            <p className={styles.simNote}>
              <Info size={13} /> Mode sandbox: tidak ada koneksi nyata ke {provider.name}. Pilih hasil otorisasi simulasi di bawah.
            </p>
          </div>

          {error && (
            <p className={ui.errorText} role="alert">
              <CircleAlert size={14} />
              {error}
            </p>
          )}

          <div className={styles.simOutcomes}>
            <span className={styles.simOutcomesLabel}>Simulasi hasil provider:</span>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => handleFailure("provider_error")} disabled={busy}>
              Gagal merespons
            </button>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => handleFailure("expired")} disabled={busy}>
              Token kedaluwarsa
            </button>
          </div>

          <div className={styles.authActions}>
            <button type="button" className={`${ui.button} ${ui.ghost} ${ui.small}`} onClick={() => { setStep("choose"); setError(""); }} disabled={busy}>
              ← Pilih provider lain
            </button>
            <div className={styles.authPrimary}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => handleFailure("cancelled")} disabled={busy}>
                {busy ? <Spinner size={14} /> : null}
                Batalkan
              </button>
              <button type="button" className={`${ui.button} ${ui.primary}`} onClick={handleAuthorize} disabled={busy}>
                <ShieldCheck size={15} />
                Izinkan akses
              </button>
            </div>
          </div>
        </>
      )}

      {step === "syncing" && (
        <div className={styles.syncBox} role="status" aria-live="polite">
          <span className={styles.syncSpinner}>
            <Spinner size={22} />
          </span>
          <strong>Menyinkronkan data awal...</strong>
          <p>Finora mendaftarkan referensi akun, lalu mengambil saldo dan transaksi sesuai izin yang diberikan.</p>
          <ol className={styles.syncSteps}>
            <li>Otorisasi berhasil</li>
            <li>Menyimpan referensi akun</li>
            <li>Mengambil saldo dan transaksi awal</li>
            <li>Menyegarkan dashboard dan riwayat sinkronisasi</li>
          </ol>
        </div>
      )}
    </Modal>
  );
}

export default function AccountsPage() {
  const { accounts, transactions, syncLogs, refresh, notify } = useFinora();
  const [connectOpen, setConnectOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const now = new Date();
  const totalBalance = sumConnectedBalance(accounts);
  const connectedCount = accounts.filter((account) => account.status === "connected").length;
  const attentionCount = accounts.filter((account) => ["pending", "needs_reauth", "error"].includes(account.status)).length;
  const latestSync = accounts
    .map((account) => account.lastSyncedAt)
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null;
  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const accountName = (accountId: string) => accountById.get(accountId)?.displayName ?? "Akun";
  const providerTxCount = (accountId: string) => transactions.filter((tx) => tx.accountId === accountId && tx.providerTxnId).length;
  const targetAccount = disconnectTarget ? accounts.find((account) => account.id === disconnectTarget) ?? null : null;
  const sortedLogs: SyncLog[] = useMemo(
    () => [...syncLogs].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
    [syncLogs],
  );
  const visibleLogs = showAllLogs ? sortedLogs : sortedLogs.slice(0, 6);

  async function handleSync(accountId: string) {
    if (busyId) return;
    setBusyId(accountId);
    try {
      await wait(650);
      const { account, log } = await syncAccount(accountId);
      refresh();
      notify(`${account.displayName} tersinkron · ${log.recordsReceived} catatan diperiksa, ${log.recordsSkipped} duplikat dilewati.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Sinkronisasi belum berhasil.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleComplete(accountId: string) {
    if (busyId) return;
    setBusyId(accountId);
    try {
      await wait(800);
      const account = await completeConnection(accountId);
      refresh();
      notify(`${account.displayName} terhubung dan sinkronisasi awal selesai.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Sinkronisasi awal belum berhasil.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReauthorize(accountId: string) {
    if (busyId) return;
    setBusyId(accountId);
    try {
      await wait(750);
      const account = await reauthorizeAccount(accountId);
      refresh();
      notify(`${account.displayName} terhubung kembali dan datanya disinkronkan.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Akun belum berhasil dihubungkan ulang.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSyncAll() {
    if (syncingAll || connectedCount === 0) return;
    setSyncingAll(true);
    try {
      await wait(700);
      const result = await syncAllAccounts();
      refresh();
      notify(result.synced > 0 ? `${result.synced} akun terhubung berhasil disinkronkan.` : "Tidak ada akun terhubung untuk disinkronkan.", result.synced > 0 ? "success" : "info");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Sinkronisasi semua akun belum berhasil.", "error");
    } finally {
      setSyncingAll(false);
    }
  }

  async function confirmDisconnect() {
    if (!targetAccount || disconnecting) return;
    setDisconnecting(true);
    try {
      await wait(450);
      const account = await disconnectAccount(targetAccount.id);
      refresh();
      notify(`${account.displayName} diputuskan. Riwayat transaksi tetap tersimpan.`);
      setDisconnectTarget(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Akun belum berhasil diputuskan.", "error");
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Akun <em>terhubung.</em>
          </h1>
          <p className={ui.pageSub}>Kelola koneksi bank dan e-wallet, pantau status sinkronisasi, dan lihat riwayat pengambilan data.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={handleSyncAll} disabled={syncingAll || connectedCount === 0}>
            {syncingAll ? <Spinner size={14} /> : <RefreshCw size={15} />}
            {syncingAll ? "Menyinkronkan..." : "Sinkronkan semua"}
          </button>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => setConnectOpen(true)}>
            <Plus size={16} />
            Hubungkan akun
          </button>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.summaryPanel}`} aria-label="Ringkasan akun">
        <div className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Akun terhubung</span>
            <strong className={styles.summaryValue}>{connectedCount} akun</strong>
            <span className={styles.summarySub}>{attentionCount > 0 ? `${attentionCount} akun perlu perhatian` : "Semua akun berstatus terhubung"}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Total saldo terhubung</span>
            <strong className={`${styles.summaryValue} num`}>{formatIDR(totalBalance)}</strong>
            <span className={styles.summarySub}>Hanya akun berstatus terhubung</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Sinkronisasi terbaru</span>
            <strong className={styles.summaryValue}>{latestSync ? formatRelativeTime(latestSync, now) : "Belum ada"}</strong>
            <span className={styles.summarySub}>{latestSync ? formatDateTime(latestSync) : "Tersedia setelah sinkronisasi pertama"}</span>
          </div>
        </div>
      </section>

      {accounts.length === 0 ? (
        <section className={`${ui.panel} ${ui.panelPad} ${styles.emptySection}`}>
          <div className={ui.empty}>
            <span className={ui.emptyIcon}>
              <Plus size={20} />
            </span>
            <p className={ui.emptyTitle}>Belum ada akun terhubung</p>
            <p className={ui.emptyText}>Hubungkan akun bank atau e-wallet untuk melihat saldo dan transaksi dari provider.</p>
            <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={() => setConnectOpen(true)}>
              <Plus size={14} /> Hubungkan akun
            </button>
          </div>
        </section>
      ) : (
        <section className={styles.accountGrid} aria-label="Daftar akun terhubung">
          {accounts.map((account) => {
            const provider = PROVIDER_MAP[account.provider];
            const statusMeta = STATUS_META[account.status];
            const busy = busyId === account.id;
            const connected = account.status === "connected";
            const showBalance = account.balance !== null;
            const txCount = providerTxCount(account.id);
            const syncText =
              account.status === "connected" && account.lastSyncedAt
                ? `Terakhir sinkron ${formatRelativeTime(account.lastSyncedAt, now)}`
                : account.status === "pending"
                  ? "Sinkronisasi awal belum selesai"
                  : account.status === "needs_reauth"
                    ? "Perlu otorisasi ulang sebelum sinkronisasi"
                    : account.status === "error"
                      ? "Sinkronisasi terakhir gagal"
                      : "Koneksi sudah diputuskan";
            return (
              <article key={account.id} className={`${ui.panel} ${styles.accountCard}`}>
                <div className={styles.accountHead}>
                  <div className={styles.accountIdentity}>
                    <ProviderTile providerId={account.provider} size={44} />
                    <div className={styles.accountNames}>
                      <h2>{account.displayName}</h2>
                      <p>
                        {provider.name} · {account.accountType === "bank" ? "Bank" : "E-wallet"} · {account.providerRef}
                      </p>
                    </div>
                  </div>
                  <span className={`${ui.badge} ${statusMeta.badge}`}>
                    <span className={ui.badgeDot} />
                    {statusMeta.label}
                  </span>
                </div>

                <div className={styles.accountBalanceBlock}>
                  <span className={styles.balanceLabel}>
                    {connected ? "Saldo saat ini" : account.status === "disconnected" ? "Saldo terakhir (tidak dihitung)" : showBalance ? "Saldo terakhir" : "Saldo"}
                  </span>
                  <p className={`${styles.balanceValue} ${showBalance && !connected ? styles.balanceStale : ""} ${!showBalance ? styles.balanceUnavailable : ""} num`}>
                    {showBalance ? formatIDR(account.balance ?? 0) : "Belum tersedia"}
                  </p>
                  <p className={styles.syncLine} title={account.lastSyncedAt ? formatDateTime(account.lastSyncedAt) : undefined}>
                    <Clock size={12} />
                    {syncText}
                    <span className={styles.txCount}>· {txCount} transaksi provider</span>
                  </p>
                </div>

                <div className={styles.accountActions}>
                  <div className={styles.accountButtons}>
                    {connected && (
                      <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => handleSync(account.id)} disabled={busy}>
                        {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
                        {busy ? "Menyinkronkan..." : "Sinkronkan"}
                      </button>
                    )}
                    {account.status === "pending" && (
                      <button type="button" className={`${ui.button} ${ui.primary} ${ui.small}`} onClick={() => handleComplete(account.id)} disabled={busy}>
                        {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
                        {busy ? "Menyelesaikan..." : "Lanjutkan sinkronisasi"}
                      </button>
                    )}
                    {["needs_reauth", "error", "disconnected"].includes(account.status) && (
                      <button type="button" className={`${ui.button} ${ui.primary} ${ui.small}`} onClick={() => handleReauthorize(account.id)} disabled={busy}>
                        {busy ? <Spinner size={13} /> : <ShieldCheck size={13} />}
                        {busy ? "Menghubungkan..." : "Hubungkan ulang"}
                      </button>
                    )}
                    {["connected", "needs_reauth", "error"].includes(account.status) && (
                      <button type="button" className={`${ui.button} ${ui.danger} ${ui.small}`} onClick={() => setDisconnectTarget(account.id)} disabled={busy || disconnecting}>
                        <Unlink size={13} />
                        Putuskan
                      </button>
                    )}
                  </div>
                  <Link href={`/transactions?account=${account.id}`} className={styles.accountLink}>
                    Lihat transaksi <ArrowRight size={13} />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section className={`${ui.panel} ${styles.logPanel}`} aria-labelledby="sync-log-title">
        <div className={styles.logHead}>
          <div>
            <h2 className={styles.logTitle} id="sync-log-title">
              Riwayat sinkronisasi
            </h2>
            <p className={styles.logSub}>Setiap percobaan sinkronisasi tercatat: waktu, hasil, jumlah record, dan pesan error yang aman ditampilkan.</p>
          </div>
          {sortedLogs.length > 6 && (
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => setShowAllLogs((value) => !value)}>
              {showAllLogs ? "Tampilkan lebih sedikit" : `Tampilkan semua (${sortedLogs.length})`}
            </button>
          )}
        </div>

        {sortedLogs.length === 0 ? (
          <div className={styles.logEmpty}>
            <p className={ui.emptyText}>Belum ada riwayat sinkronisasi. Riwayat akan muncul setelah akun tersambung atau disinkronkan.</p>
          </div>
        ) : (
          <div className={styles.logScroll}>
            <table className={styles.logTable}>
              <caption className={ui.srOnly}>Riwayat sinkronisasi akun, terbaru di atas</caption>
              <thead>
                <tr>
                  <th scope="col">Waktu mulai</th>
                  <th scope="col">Akun</th>
                  <th scope="col">Hasil</th>
                  <th scope="col">Catatan</th>
                  <th scope="col">Pesan</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((log) => (
                  <tr key={log.id}>
                    <td className={styles.logTime}>
                      {formatDateTime(log.startedAt)}
                      {log.finishedAt && <small>Selesai {formatTime(log.finishedAt)}</small>}
                    </td>
                    <td className={styles.logAccount}>{accountName(log.accountId)}</td>
                    <td>
                      <span className={`${ui.badge} ${log.status === "success" ? ui.badgeSuccess : ui.badgeDanger}`}>
                        <span className={ui.badgeDot} />
                        {log.status === "success" ? "Berhasil" : "Gagal"}
                      </span>
                    </td>
                    <td className={styles.logCounts}>
                      {log.recordsReceived} diterima · {log.recordsImported} baru · {log.recordsSkipped} dilewati
                    </td>
                    <td className={styles.logMessage}>{log.errorMessage ?? "Sinkronisasi selesai tanpa error."}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className={styles.demoFoot}>
        <Info size={13} />
        Mode sandbox: koneksi provider disimulasikan di server Finora, sehingga status, saldo, dan riwayat sinkronisasi tersimpan di database dan belum berasal dari bank atau e-wallet sungguhan.
      </p>

      {connectOpen && <ConnectAccountModal onClose={() => setConnectOpen(false)} />}

      {targetAccount && (
        <Modal
          title="Putuskan akun?"
          description={`Koneksi ke ${targetAccount.displayName} akan diputus.`}
          onClose={() => { if (!disconnecting) setDisconnectTarget(null); }}
          dismissible={!disconnecting}
          size="sm"
        >
          <p className={styles.confirmText}>
            Akses provider ke akun ini dihentikan dan saldonya tidak lagi dihitung dalam Total Balance. Riwayat transaksi lokal tetap tersimpan sesuai kebijakan retensi.
          </p>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setDisconnectTarget(null)} disabled={disconnecting}>
              Batal
            </button>
            <button type="button" className={`${ui.button} ${ui.danger}`} onClick={confirmDisconnect} disabled={disconnecting}>
              {disconnecting ? <Spinner size={14} /> : <Unlink size={14} />}
              {disconnecting ? "Memutuskan..." : "Putuskan akun"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
