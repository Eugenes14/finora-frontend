"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Fingerprint,
  KeyRound,
  LogOut,
  RotateCcw,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./settings.module.css";
import { EVENT_LABELS, formatDateLong, formatDateTime } from "@/lib/finance";
import {
  listAuditEvents,
  listSessions,
  reseedDemoData,
  revokeSession,
  updatePassword,
  updateProfile,
  type ActiveSession,
  type AuditEvent,
} from "@/lib/store";

export default function SettingsPage() {
  const { user, refresh, notify, signOut } = useFinora();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [securityError, setSecurityError] = useState("");
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setSessions(listSessions());
      setEvents(listAuditEvents());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const initial = user.displayName.trim().slice(0, 1).toUpperCase() || "F";

  function handleProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setProfileSaving(true);
    try {
      const updated = updateProfile(displayName);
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

  function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    setPasswordSaving(true);
    try {
      updatePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setSessions(listSessions());
      setEvents(listAuditEvents());
      refresh();
      setPasswordSuccess("Kata sandi diperbarui. Sesi lain telah dikeluarkan.");
      notify("Kata sandi diperbarui.");
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Kata sandi belum berhasil diperbarui.");
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleRevoke(session: ActiveSession) {
    if (revokingId) return;
    setSecurityError("");
    setRevokingId(session.id);
    try {
      const { currentRevoked } = revokeSession(session.id);
      if (currentRevoked) {
        notify("Sesi ini diakhiri. Silakan masuk kembali.", "info");
        signOut();
        return;
      }
      setSessions(listSessions());
      setEvents(listAuditEvents());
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
      reseedDemoData();
      refresh();
      setSessions(listSessions());
      setEvents(listAuditEvents());
      setResetOpen(false);
      notify("Data demo dikembalikan ke contoh awal.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Data demo belum berhasil diatur ulang.", "error");
    } finally {
      setResetting(false);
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
          <p className={ui.pageSub}>Kelola profil, keamanan, sesi aktif, dan data demo yang tersimpan di browser ini.</p>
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
            <p className={ui.panelSub}>Akun, transaksi contoh, laporan, dan sesi disimpan di localStorage browser ini (mode demo frontend tanpa server).</p>
            <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small} ${styles.resetButton}`} onClick={() => setResetOpen(true)}>
              <RotateCcw size={13} />
              Atur ulang data demo
            </button>
            <p className={styles.demoFootnote}>Mengatur ulang akan menghapus perubahan data keuangan dan mengembalikan contoh awal; profil dan kata sandi tetap.</p>
          </section>
        </aside>
      </div>

      {resetOpen && (
        <Modal
          title="Atur ulang data demo?"
          description="Akun, transaksi, riwayat sinkronisasi, koreksi, dan laporan akan dikembalikan ke data contoh awal."
          onClose={() => { if (!resetting) setResetOpen(false); }}
          dismissible={!resetting}
          size="sm"
        >
          <p className={styles.confirmText}>Profil dan kata sandi akun tidak berubah. Tindakan ini tidak dapat dibatalkan.</p>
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
    </div>
  );
}
