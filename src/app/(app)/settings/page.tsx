"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Cloud,
  Download,
  Fingerprint,
  KeyRound,
  LogOut,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Dropdown } from "@/components/Dropdown";
import { Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./settings.module.css";
import {
  EVENT_LABELS,
  TIMEZONE_OPTIONS,
  formatDateLong,
  formatDateTime,
  formatRelativeTime,
  type SummaryFrequency,
  type ThemePreference,
} from "@/lib/finance";
import {
  createCategory,
  deleteCategory,
  deleteUserAccount,
  exportUserData,
  getEmailStatus,
  listAuditEvents,
  listSessions,
  reseedDemoData,
  resendVerification,
  revokeSession,
  syncCloudNow,
  updateCategory,
  updatePassword,
  updatePreferences,
  updateProfile,
  type ActiveSession,
  type AuditEvent,
} from "@/lib/store";

export default function SettingsPage() {
  const { user, preferences, categories, refresh, notify, signOut } = useFinora();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [timezone, setTimezone] = useState(preferences.timezone);
  const [theme, setTheme] = useState<ThemePreference>(preferences.theme);
  const [notifyBudget, setNotifyBudget] = useState(preferences.notifyBudget);
  const [notifyBills, setNotifyBills] = useState(preferences.notifyBills);
  const [notifyGoals, setNotifyGoals] = useState(preferences.notifyGoals);
  const [notifySync, setNotifySync] = useState(preferences.notifySync);
  const [notifyEmail, setNotifyEmail] = useState(preferences.notifyEmail);
  const [summaryFrequency, setSummaryFrequency] = useState<SummaryFrequency>(preferences.summaryFrequency);
  const [billReminderDays, setBillReminderDays] = useState(preferences.billReminderDays);
  const [prefError, setPrefError] = useState("");
  const [prefSuccess, setPrefSuccess] = useState("");
  const [prefSaving, setPrefSaving] = useState(false);

  const [cloudBusy, setCloudBusy] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [securityError, setSecurityError] = useState("");
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryType, setCategoryType] = useState<"expense" | "income">("expense");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const status = await getEmailStatus();
        if (!cancelled) setEmailVerified(status.emailVerified);
      } catch {
        if (!cancelled) setEmailVerified(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const customCategories = categories.filter((category) => !category.isSystem);

  async function handleResendVerification() {
    if (emailBusy) return;
    setEmailBusy(true);
    try {
      const result = await resendVerification();
      setDevVerifyToken(result.emailVerificationToken ?? null);
      notify("Email verifikasi baru telah dibuat. Periksa kotak masuk email kamu.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Email verifikasi belum berhasil dikirim.", "error");
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!categoryName.trim()) {
      notify("Nama kategori wajib diisi.", "error");
      return;
    }
    setCategoryBusy(true);
    try {
      await createCategory({ name: categoryName.trim(), type: categoryType });
      setCategoryName("");
      refresh();
      notify("Kategori kustom ditambahkan.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Kategori belum berhasil ditambahkan.", "error");
    } finally {
      setCategoryBusy(false);
    }
  }

  async function handleRenameCategory(categoryId: string) {
    if (!editingCategoryName.trim()) {
      notify("Nama kategori wajib diisi.", "error");
      return;
    }
    try {
      await updateCategory(categoryId, { name: editingCategoryName.trim() });
      setEditingCategoryId(null);
      setEditingCategoryName("");
      refresh();
      notify("Kategori kustom diperbarui.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Kategori belum berhasil diperbarui.", "error");
    }
  }

  async function handleDeleteCategory(categoryId: string) {
    try {
      await deleteCategory(categoryId);
      refresh();
      notify("Kategori kustom dihapus.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Kategori belum berhasil dihapus.", "error");
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [loadedSessions, loadedEvents] = await Promise.all([
          listSessions(),
          listAuditEvents(),
        ]);
        if (cancelled) return;
        setSessions(loadedSessions);
        setEvents(loadedEvents);
      } catch {
        // Daftar sesi & aktivitas akan dimuat ulang saat aksi keamanan berikutnya.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshSecurity() {
    const [loadedSessions, loadedEvents] = await Promise.all([
      listSessions(),
      listAuditEvents(),
    ]);
    setSessions(loadedSessions);
    setEvents(loadedEvents);
  }

  const initial = user.displayName.trim().slice(0, 1).toUpperCase() || "F";
  const now = new Date();

  async function handleProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setProfileSaving(true);
    try {
      const updated = await updateProfile(displayName);
      setDisplayName(updated.displayName);
      refresh();
      setProfileSuccess("Profil berhasil diperbarui.");
      notify("Nama tampilan diperbarui.");
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Profil belum berhasil diperbarui.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    setPasswordSaving(true);
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      await refreshSecurity();
      refresh();
      setPasswordSuccess("Kata sandi diperbarui. Sesi lain telah dikeluarkan.");
      notify("Kata sandi diperbarui.");
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Kata sandi belum berhasil diperbarui.");
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handlePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPrefError("");
    setPrefSuccess("");
    setPrefSaving(true);
    try {
      await updatePreferences({
        timezone,
        theme,
        notifyBudget,
        notifyBills,
        notifyGoals,
        notifySync,
        notifyEmail,
        summaryFrequency,
        billReminderDays: Number(billReminderDays),
      });
      refresh();
      setPrefSuccess("Preferensi berhasil disimpan dan diterapkan.");
      notify("Preferensi diperbarui.");
    } catch (error) {
      setPrefError(error instanceof Error ? error.message : "Preferensi belum berhasil disimpan.");
    } finally {
      setPrefSaving(false);
    }
  }

  async function handleCloudSync() {
    if (cloudBusy) return;
    setCloudBusy(true);
    try {
      await syncCloudNow();
      refresh();
      notify("Data berhasil disinkronkan ke server Finora.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Sinkronisasi belum berhasil.", "error");
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleExport() {
    try {
      const json = await exportUserData();
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `finora-data-${user.email.split("@")[0] || "akun"}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("Data akun berhasil diekspor sebagai JSON.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Data belum berhasil diekspor.", "error");
    }
  }

  async function handleRevoke(session: ActiveSession) {
    if (revokingId) return;
    setSecurityError("");
    setRevokingId(session.id);
    try {
      const { currentRevoked } = await revokeSession(session.id);
      if (currentRevoked) {
        notify("Sesi ini diakhiri. Silakan masuk kembali.", "info");
        signOut();
        return;
      }
      await refreshSecurity();
      notify("Sesi berhasil dicabut.");
    } catch (error) {
      setSecurityError(error instanceof Error ? error.message : "Sesi belum berhasil dicabut.");
    } finally {
      setRevokingId(null);
    }
  }

  async function confirmReset() {
    if (resetting) return;
    setResetting(true);
    try {
      await reseedDemoData();
      refresh();
      await refreshSecurity();
      setResetOpen(false);
      notify("Data demo dikembalikan ke contoh awal.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Data demo belum berhasil diatur ulang.", "error");
    } finally {
      setResetting(false);
    }
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteUserAccount();
      setDeleteOpen(false);
      notify("Akun dan seluruh datanya telah dihapus.", "info");
      signOut();
    } catch (error) {
      setDeleting(false);
      notify(error instanceof Error ? error.message : "Akun belum berhasil dihapus.", "error");
    }
  }

  const visibleEvents = events.slice(0, 10);

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Pengaturan <em>akun.</em>
          </h1>
          <p className={ui.pageSub}>Kelola profil, keamanan, sesi aktif, preferensi tampilan dan notifikasi, sinkronisasi server, serta data pribadimu.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={signOut}>
            <LogOut size={15} />
            Keluar
          </button>
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.mainCol}>
          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="profile-title">
            <div className={styles.profileHead}>
              <span className={styles.avatar}>{initial}</span>
              <div className={styles.profileHeadText}>
                <h2 className={ui.panelTitle} id="profile-title">
                  Profil
                </h2>
                <p className={ui.panelSub}>Terdaftar sejak {formatDateLong(user.createdAt)}</p>
              </div>
            </div>

            <form className={styles.form} onSubmit={handleProfile}>
              <div className={styles.twoCols}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="settings-name">
                    Nama tampilan
                  </label>
                  <div className={ui.inputWrap}>
                    <UserRound size={15} />
                    <input id="settings-name" className={`${ui.input} ${ui.inputWithIcon}`} type="text" minLength={2} maxLength={80} value={displayName} onChange={(event) => { setDisplayName(event.target.value); setProfileError(""); setProfileSuccess(""); }} required />
                  </div>
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="settings-email">
                    Alamat email
                  </label>
                  <input id="settings-email" className={`${ui.input} ${styles.disabledInput}`} type="email" value={user.email} readOnly aria-describedby="settings-email-note" />
                </div>
              </div>
              <p className={ui.hint} id="settings-email-note">
                Email dipakai untuk masuk dan belum dapat diubah.
              </p>
              {profileError && (
                <p className={ui.errorText} role="alert">
                  <CircleAlert size={14} />
                  {profileError}
                </p>
              )}
              {profileSuccess && (
                <p className={ui.successText} role="status">
                  <CheckCircle2 size={14} />
                  {profileSuccess}
                </p>
              )}
              <div className={styles.formFoot}>
                <button type="submit" className={`${ui.button} ${ui.primary} ${ui.small}`} disabled={profileSaving || displayName.trim() === user.displayName}>
                  {profileSaving ? <Spinner size={13} /> : null}
                  {profileSaving ? "Menyimpan..." : "Simpan perubahan"}
                </button>
              </div>
            </form>
            <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={`${ui.badge} ${emailVerified ? ui.badgeSuccess : ui.badgeWarning}`}>
                <span className={ui.badgeDot} />
                {emailVerified === null ? "Memeriksa status email..." : emailVerified ? "Email terverifikasi" : "Email belum terverifikasi"}
              </span>
              {emailVerified === false && (
                <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={handleResendVerification} disabled={emailBusy}>
                  {emailBusy ? <Spinner size={13} /> : null}
                  {emailBusy ? "Mengirim..." : "Kirim ulang email verifikasi"}
                </button>
              )}
              {devVerifyToken && (
                <Link href={`/verifikasi-email?token=${encodeURIComponent(devVerifyToken)}`} className={ui.panelLink}>
                  Verifikasi sekarang (token dev)
                </Link>
              )}
            </div>
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="preferences-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <SlidersHorizontal size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="preferences-title">
                  Preferensi
                </h2>
                <p className={ui.panelSub}>Mata uang tampilan, zona waktu, tema, dan preferensi notifikasi.</p>
              </div>
            </div>

            <form className={styles.form} onSubmit={handlePreferences}>
              <div className={styles.threeCols}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="pref-currency">
                    Mata uang tampilan
                  </label>
                  <Dropdown id="pref-currency" value="IDR" disabled options={[{ value: "IDR", label: "IDR — Rupiah Indonesia" }]} onChange={() => {}} ariaDescribedBy="pref-currency-note" />
                  <span className={ui.hint} id="pref-currency-note">
                    Default IDR; dukungan multi-currency memerlukan keputusan lanjutan.
                  </span>
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="pref-timezone">
                    Zona waktu
                  </label>
                  <Dropdown
                    id="pref-timezone"
                    value={timezone}
                    options={TIMEZONE_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                    onChange={(value) => { setTimezone(value); setPrefSuccess(""); }}
                  />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="pref-theme">
                    Tema
                  </label>
                  <Dropdown
                    id="pref-theme"
                    value={theme}
                    options={[
                      { value: "light", label: "Terang" },
                      { value: "dark", label: "Gelap" },
                    ]}
                    onChange={(value) => { setTheme(value as ThemePreference); setPrefSuccess(""); }}
                  />
                </div>
              </div>

              <fieldset className={styles.toggleFieldset}>
                <legend className={styles.legend}>Jenis notifikasi in-app</legend>
                <div className={styles.toggleGrid}>
                  <label className={styles.toggleRow}>
                    <input type="checkbox" checked={notifyBudget} onChange={(event) => { setNotifyBudget(event.target.checked); setPrefSuccess(""); }} />
                    <span>
                      <strong>Peringatan anggaran</strong>
                      <small>Pemakaian mencapai 80% dan 100% batas</small>
                    </span>
                  </label>
                  <label className={styles.toggleRow}>
                    <input type="checkbox" checked={notifyBills} onChange={(event) => { setNotifyBills(event.target.checked); setPrefSuccess(""); }} />
                    <span>
                      <strong>Pengingat tagihan</strong>
                      <small>Mendekati, pada saat, atau lewat jatuh tempo</small>
                    </span>
                  </label>
                  <label className={styles.toggleRow}>
                    <input type="checkbox" checked={notifyGoals} onChange={(event) => { setNotifyGoals(event.target.checked); setPrefSuccess(""); }} />
                    <span>
                      <strong>Milestone target tabungan</strong>
                      <small>Progres mencapai 25%, 50%, 75%, dan 100%</small>
                    </span>
                  </label>
                  <label className={styles.toggleRow}>
                    <input type="checkbox" checked={notifySync} onChange={(event) => { setNotifySync(event.target.checked); setPrefSuccess(""); }} />
                    <span>
                      <strong>Masalah sinkronisasi akun</strong>
                      <small>Sinkronisasi gagal atau perlu otorisasi ulang</small>
                    </span>
                  </label>
                  <label className={styles.toggleRow}>
                    <input type="checkbox" checked={notifyEmail} onChange={(event) => { setNotifyEmail(event.target.checked); setPrefSuccess(""); }} />
                    <span>
                      <strong>Notifikasi email (SMTP)</strong>
                      <small>Kirim notifikasi baru ke email akun sesuai preferensi jenis di atas</small>
                    </span>
                  </label>
                </div>
              </fieldset>

              <div className={styles.twoCols}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="pref-summary">
                    Ringkasan berkala (opsional)
                  </label>
                  <Dropdown
                    id="pref-summary"
                    value={summaryFrequency}
                    options={[
                      { value: "off", label: "Nonaktif" },
                      { value: "daily", label: "Harian" },
                      { value: "weekly", label: "Mingguan" },
                      { value: "monthly", label: "Bulanan" },
                    ]}
                    onChange={(value) => { setSummaryFrequency(value as SummaryFrequency); setPrefSuccess(""); }}
                  />
                  <span className={ui.hint}>Rekap pemasukan, pengeluaran, dan arus kas bersih ke notifikasi in-app.</span>
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="pref-reminder-days">
                    Pengingat tagihan (H- hari)
                  </label>
                  <input
                    id="pref-reminder-days"
                    className={ui.input}
                    type="number"
                    min={1}
                    max={14}
                    step={1}
                    value={billReminderDays}
                    onChange={(event) => { setBillReminderDays(Number(event.target.value)); setPrefSuccess(""); }}
                  />
                  <span className={ui.hint}>1–14 hari sebelum jatuh tempo (default 3 hari).</span>
                </div>
              </div>

              {prefError && (
                <p className={ui.errorText} role="alert">
                  <CircleAlert size={14} />
                  {prefError}
                </p>
              )}
              {prefSuccess && (
                <p className={ui.successText} role="status">
                  <CheckCircle2 size={14} />
                  {prefSuccess}
                </p>
              )}
              <div className={styles.formFoot}>
                <button type="submit" className={`${ui.button} ${ui.primary} ${ui.small}`} disabled={prefSaving}>
                  {prefSaving ? <Spinner size={13} /> : null}
                  {prefSaving ? "Menyimpan..." : "Simpan preferensi"}
                </button>
              </div>
            </form>
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="categories-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <SlidersHorizontal size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="categories-title">
                  Kategori kustom
                </h2>
                <p className={ui.panelSub}>Tambah kategori pemasukan atau pengeluaran sendiri untuk transaksi, anggaran, dan tagihan.</p>
              </div>
            </div>
            <form className={styles.form} onSubmit={handleCreateCategory}>
              <div className={styles.twoCols}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="category-name">
                    Nama kategori
                  </label>
                  <input
                    id="category-name"
                    className={ui.input}
                    type="text"
                    maxLength={60}
                    placeholder="Contoh: Hobi"
                    value={categoryName}
                    onChange={(event) => setCategoryName(event.target.value)}
                  />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="category-type">
                    Tipe
                  </label>
                  <select
                    id="category-type"
                    className={ui.input}
                    value={categoryType}
                    onChange={(event) => setCategoryType(event.target.value as "expense" | "income")}
                  >
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                  </select>
                </div>
              </div>
              <div className={styles.formFoot}>
                <button type="submit" className={`${ui.button} ${ui.primary} ${ui.small}`} disabled={categoryBusy}>
                  {categoryBusy ? <Spinner size={13} /> : null}
                  {categoryBusy ? "Menyimpan..." : "Tambah kategori"}
                </button>
              </div>
            </form>
            {customCategories.length === 0 ? (
              <p className={ui.hint}>Belum ada kategori kustom.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: "14px 0 0", display: "grid", gap: 8 }}>
                {customCategories.map((category) => (
                  <li key={category.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 10 }}>
                    {editingCategoryId === category.id ? (
                      <span style={{ display: "flex", alignItems: "center", gap: 8, flex: 1 }}>
                        <input
                          className={ui.input}
                          type="text"
                          maxLength={60}
                          value={editingCategoryName}
                          onChange={(event) => setEditingCategoryName(event.target.value)}
                          aria-label={`Nama baru kategori ${category.label}`}
                        />
                        <button type="button" className={`${ui.button} ${ui.primary} ${ui.small}`} onClick={() => { void handleRenameCategory(category.id); }}>Simpan</button>
                        <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => { setEditingCategoryId(null); setEditingCategoryName(""); }}>Batal</button>
                      </span>
                    ) : (
                      <span>
                        <strong>{category.label}</strong>{" "}
                        <span className={ui.hint}>· {category.type === "income" ? "Pemasukan" : "Pengeluaran"}</span>
                      </span>
                    )}
                    {editingCategoryId !== category.id && (
                      <span style={{ display: "flex", gap: 6 }}>
                        <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => { setEditingCategoryId(category.id); setEditingCategoryName(category.label); }}>
                          Ubah
                        </button>
                        <button type="button" className={`${ui.button} ${ui.danger} ${ui.small}`} onClick={() => { void handleDeleteCategory(category.id); }}>
                          Hapus
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="security-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <KeyRound size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="security-title">
                  Keamanan akun
                </h2>
                <p className={ui.panelSub}>Ganti kata sandi dan cabut sesi lain yang tidak kamu kenali.</p>
              </div>
            </div>

            <form className={styles.form} onSubmit={handlePassword}>
              <div className={styles.twoCols}>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="settings-current-password">
                    Kata sandi saat ini
                  </label>
                  <input id="settings-current-password" className={ui.input} type="password" autoComplete="current-password" minLength={8} maxLength={72} value={currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); setPasswordError(""); setPasswordSuccess(""); }} required />
                </div>
                <div className={ui.field}>
                  <label className={ui.label} htmlFor="settings-new-password">
                    Kata sandi baru
                  </label>
                  <input id="settings-new-password" className={ui.input} type="password" autoComplete="new-password" minLength={8} maxLength={72} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setPasswordError(""); setPasswordSuccess(""); }} required />
                  <span className={ui.hint}>Minimal 8 karakter. Sesi di perangkat lain akan dikeluarkan setelah perubahan.</span>
                </div>
              </div>
              {passwordError && (
                <p className={ui.errorText} role="alert">
                  <CircleAlert size={14} />
                  {passwordError}
                </p>
              )}
              {passwordSuccess && (
                <p className={ui.successText} role="status">
                  <CheckCircle2 size={14} />
                  {passwordSuccess}
                </p>
              )}
              <div className={styles.formFoot}>
                <button type="submit" className={`${ui.button} ${ui.primary} ${ui.small}`} disabled={passwordSaving}>
                  {passwordSaving ? <Spinner size={13} /> : null}
                  {passwordSaving ? "Memperbarui..." : "Perbarui kata sandi"}
                </button>
              </div>
            </form>
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="sessions-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <Fingerprint size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="sessions-title">
                  Sesi aktif
                </h2>
                <p className={ui.panelSub}>Perangkat yang saat ini dapat mengakses akun demo ini di browser.</p>
              </div>
            </div>

            {securityError && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {securityError}
              </p>
            )}

            {sessions.length === 0 ? (
              <p className={styles.emptyText}>Tidak ada sesi aktif yang tercatat.</p>
            ) : (
              <ul className={styles.sessionList}>
                {sessions.map((session) => (
                  <li key={session.id} className={styles.sessionItem}>
                    <span className={styles.sessionInfo}>
                      <strong>
                        {session.device}
                        {session.isCurrent && <span className={styles.currentBadge}>PERANGKAT INI</span>}
                      </strong>
                      <span>
                        Aktif sejak {formatDateTime(session.createdAt)} · berlaku sampai {formatDateLong(session.expiresAt)}
                      </span>
                    </span>
                    <button
                      type="button"
                      className={`${ui.button} ${ui.ghost} ${ui.small}`}
                      onClick={() => handleRevoke(session)}
                      disabled={revokingId === session.id}
                      aria-label={session.isCurrent ? "Akhiri sesi ini dan keluar" : `Cabut sesi ${session.device}`}
                    >
                      {revokingId === session.id ? <Spinner size={13} /> : <X size={14} />}
                      {session.isCurrent ? "Akhiri sesi" : "Cabut"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className={styles.sideCol}>
          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="cloud-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <Cloud size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="cloud-title">
                  Cloud Sync <span className={styles.simBadge}>SIMULASI</span>
                </h2>
                <p className={ui.panelSub}>Status penyimpanan terpusat untuk data akun, transaksi, anggaran, target, tagihan, dan preferensi.</p>
              </div>
            </div>
            <div className={styles.cloudStatus}>
              <span>Penyimpanan</span>
              <strong>Server Finora (PostgreSQL)</strong>
              <span>Terakhir disinkronkan</span>
              <strong>{preferences.lastCloudSyncAt ? `${formatRelativeTime(preferences.lastCloudSyncAt, now)} · ${formatDateTime(preferences.lastCloudSyncAt)}` : "Belum disinkronkan"}</strong>
            </div>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small} ${styles.sideAction}`} onClick={handleCloudSync} disabled={cloudBusy}>
              {cloudBusy ? <Spinner size={13} /> : <Cloud size={13} />}
              {cloudBusy ? "Menyinkronkan..." : "Sinkronkan sekarang"}
            </button>
            <p className={styles.demoFootnote}>Data tersimpan di server Finora dan dapat diakses kembali setelah masuk dari perangkat lain.</p>
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="privacy-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <ShieldCheck size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="privacy-title">
                  Data &amp; Privasi
                </h2>
                <p className={ui.panelSub}>Persetujuan koneksi, ekspor data, penghapusan akun, dan retensi data.</p>
              </div>
            </div>
            <p className={styles.privacyText}>
              Dengan menghubungkan akun, kamu memberi persetujuan eksplisit agar Finora membaca saldo dan riwayat transaksi melalui kanal resmi provider. Kamu dapat memutus koneksi kapan pun di halaman Akun.
            </p>
            <Link href="/accounts" className={`${ui.button} ${ui.secondary} ${ui.small} ${styles.sideAction}`}>
              Kelola akun terhubung <ArrowRight size={13} />
            </Link>
            <div className={styles.privacyActions}>
              <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={handleExport}>
                <Download size={13} />
                Ekspor data (JSON)
              </button>
              <button type="button" className={`${ui.button} ${ui.danger} ${ui.small}`} onClick={() => setDeleteOpen(true)}>
                <Trash2 size={13} />
                Hapus akun &amp; data
              </button>
            </div>
            <p className={styles.demoFootnote}>Data tersimpan di server sampai kamu menghapus akun. Ekspor mencakup profil, akun, transaksi, perencanaan, laporan, notifikasi, dan preferensi.</p>
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="activity-title">
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <ShieldCheck size={17} />
              </span>
              <div>
                <h2 className={ui.panelTitle} id="activity-title">
                  Aktivitas keamanan
                </h2>
                <p className={ui.panelSub}>Riwayat aktivitas terbaru akunmu.</p>
              </div>
            </div>
            {visibleEvents.length === 0 ? (
              <p className={styles.emptyText}>Belum ada aktivitas tercatat.</p>
            ) : (
              <ul className={styles.activityList}>
                {visibleEvents.map((event) => (
                  <li key={event.id} className={styles.activityItem}>
                    <span className={styles.activityDot} aria-hidden="true" />
                    <span className={styles.activityLabel}>{EVENT_LABELS[event.action] ?? "Aktivitas keamanan"}</span>
                    <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${ui.panel} ${ui.panelPad}`} aria-labelledby="demo-title">
            <h2 className={ui.panelTitle} id="demo-title">
              Data demo
            </h2>
            <p className={ui.panelSub}>Akun, transaksi contoh, perencanaan, laporan, dan sesi tersimpan di server Finora.</p>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small} ${styles.resetButton}`} onClick={() => setResetOpen(true)}>
              <RotateCcw size={13} />
              Atur ulang data demo
            </button>
            <p className={styles.demoFootnote}>Mengatur ulang akan menghapus perubahan data keuangan dan mengembalikan contoh awal; profil, preferensi, dan kata sandi tetap.</p>
          </section>
        </aside>
      </div>

      {resetOpen && (
        <Modal
          title="Atur ulang data demo?"
          description="Akun, transaksi, riwayat sinkronisasi, koreksi, anggaran, target, tagihan, notifikasi, dan laporan akan dikembalikan ke data contoh awal."
          onClose={() => { if (!resetting) setResetOpen(false); }}
          dismissible={!resetting}
          size="sm"
        >
          <p className={styles.confirmText}>Profil, preferensi, dan kata sandi akun tidak berubah. Tindakan ini tidak dapat dibatalkan.</p>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setResetOpen(false)} disabled={resetting}>
              Batal
            </button>
            <button type="button" className={`${ui.button} ${ui.danger}`} onClick={confirmReset} disabled={resetting}>
              {resetting ? <Spinner size={14} /> : <RotateCcw size={14} />}
              {resetting ? "Mengatur ulang..." : "Atur ulang data"}
            </button>
          </div>
        </Modal>
      )}

      {deleteOpen && (
        <Modal
          title="Hapus akun dan semua data?"
          description="Tindakan ini permanen dan tidak dapat dibatalkan."
          onClose={() => { if (!deleting) setDeleteOpen(false); }}
          dismissible={!deleting}
          size="sm"
        >
          <p className={styles.confirmText}>
            Profil, akun terhubung, transaksi, anggaran, target, tagihan, laporan, notifikasi, preferensi, dan sesi milik <strong>{user.email}</strong> akan dihapus permanen dari server Finora. Kamu akan keluar dan tidak bisa masuk kembali dengan akun ini.
          </p>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Batal
            </button>
            <button type="button" className={`${ui.button} ${ui.danger}`} onClick={confirmDelete} disabled={deleting}>
              {deleting ? <Spinner size={14} /> : <Trash2 size={14} />}
              {deleting ? "Menghapus..." : "Hapus akun permanen"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
