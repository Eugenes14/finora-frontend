"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowRight, Check, Eye, EyeOff, Fingerprint, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound, Wallet, X } from "lucide-react";
import Link from "next/link";
import styles from "./page.module.css";

type User = { id: string; displayName: string; email: string; createdAt: string };
type ActiveSession = { id: string; device: string; createdAt: string; expiresAt: string; isCurrent: boolean };
type AuditEvent = { id: string; action: string; createdAt: string };
type Mode = "login" | "register";

type StoredUser = User & { password: string };
type StoredSession = { id: string; userId: string; device: string; createdAt: string; expiresAt: string };
type StoredEvent = AuditEvent & { userId: string };
type Store = { users: StoredUser[]; sessions: StoredSession[]; events: StoredEvent[]; currentSessionId: string | null };

const storeKey = "finora-demo-store";

function readStore(): Store {
  try {
    return JSON.parse(localStorage.getItem(storeKey) ?? "") as Store;
  } catch {
    return { users: [], sessions: [], events: [], currentSessionId: null };
  }
}

function deviceName() {
  const ua = navigator.userAgent;
  const browser = /Edg/.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser";
  return `${browser} di perangkat ini`;
}

// shortcut: autentikasi disimulasikan di localStorage dengan kata sandi polos, ganti dengan API saat backend tersedia.
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const store = readStore();
  const method = options.method ?? "GET";
  const payload = options.body ? (JSON.parse(String(options.body)) as Record<string, string>) : {};
  const currentSession = store.sessions.find((session) => session.id === store.currentSessionId);
  const currentUser = store.users.find((user) => user.id === currentSession?.userId);
  const now = new Date().toISOString();
  const save = (data: unknown) => {
    localStorage.setItem(storeKey, JSON.stringify(store));
    return data as T;
  };
  const authUser = () => {
    if (!currentUser) throw new Error("Sesi berakhir. Silakan masuk kembali.");
    return currentUser;
  };
  const addEvent = (userId: string, action: string) => store.events.push({ id: crypto.randomUUID(), userId, action, createdAt: now });
  const startSession = (user: StoredUser) => {
    const session: StoredSession = { id: crypto.randomUUID(), userId: user.id, device: deviceName(), createdAt: now, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() };
    store.sessions.push(session);
    store.currentSessionId = session.id;
  };
  const publicUser = (user: StoredUser): User => ({ id: user.id, displayName: user.displayName, email: user.email, createdAt: user.createdAt });

  if (path === "/api/auth/me" && method === "GET") return save({ user: publicUser(authUser()) });

  if (path === "/api/auth/me" && method === "PATCH") {
    const user = authUser();
    const displayName = payload.displayName?.trim() ?? "";
    if (displayName.length < 2 || displayName.length > 80) throw new Error("Nama tampilan harus 2–80 karakter.");
    user.displayName = displayName;
    addEvent(user.id, "profile.updated");
    return save({ user: publicUser(user) });
  }

  if (path === "/api/auth/sessions" && method === "GET") {
    const user = authUser();
    return save({
      sessions: store.sessions
        .filter((session) => session.userId === user.id)
        .map((session) => ({ ...session, isCurrent: session.id === store.currentSessionId })),
    });
  }

  if (path === "/api/auth/audit-log" && method === "GET") {
    const user = authUser();
    return save({
      events: store.events
        .filter((event) => event.userId === user.id)
        .slice(-20)
        .reverse()
        .map(({ id, action, createdAt }) => ({ id, action, createdAt })),
    });
  }

  if (path === "/api/auth/register" && method === "POST") {
    const displayName = payload.displayName?.trim() ?? "";
    const email = payload.email?.trim().toLowerCase() ?? "";
    const password = payload.password ?? "";
    if (displayName.length < 2 || displayName.length > 80) throw new Error("Nama tampilan harus 2–80 karakter.");
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Format email belum sesuai.");
    if (password.length < 8 || password.length > 72) throw new Error("Kata sandi harus 8–72 karakter.");
    if (store.users.some((user) => user.email === email)) throw new Error("Email sudah terdaftar. Silakan masuk.");
    const user: StoredUser = { id: crypto.randomUUID(), displayName, email, password, createdAt: now };
    store.users.push(user);
    addEvent(user.id, "auth.registered");
    startSession(user);
    return save({ user: publicUser(user) });
  }

  if (path === "/api/auth/login" && method === "POST") {
    const email = payload.email?.trim().toLowerCase() ?? "";
    const user = store.users.find((candidate) => candidate.email === email);
    if (!user || user.password !== payload.password) {
      if (user) {
        addEvent(user.id, "auth.login.failed");
        localStorage.setItem(storeKey, JSON.stringify(store));
      }
      throw new Error("Email atau kata sandi belum sesuai.");
    }
    addEvent(user.id, "auth.login.succeeded");
    startSession(user);
    return save({ user: publicUser(user) });
  }

  if (path === "/api/auth/password" && method === "PATCH") {
    const user = authUser();
    if (user.password !== payload.currentPassword) throw new Error("Kata sandi saat ini belum sesuai.");
    const newPassword = payload.newPassword ?? "";
    if (newPassword.length < 8 || newPassword.length > 72) throw new Error("Kata sandi baru harus 8–72 karakter.");
    user.password = newPassword;
    store.sessions = store.sessions.filter((session) => session.userId !== user.id || session.id === currentSession?.id);
    addEvent(user.id, "auth.password.changed");
    return save({});
  }

  if (path === "/api/auth/logout" && method === "POST") {
    if (currentUser && currentSession) {
      addEvent(currentUser.id, "auth.logout");
      store.sessions = store.sessions.filter((session) => session.id !== currentSession.id);
    }
    store.currentSessionId = null;
    return save({});
  }

  if (path.startsWith("/api/auth/sessions/") && method === "DELETE") {
    const user = authUser();
    const sessionId = path.split("/").pop();
    if (!store.sessions.some((session) => session.id === sessionId && session.userId === user.id)) throw new Error("Sesi tidak ditemukan.");
    store.sessions = store.sessions.filter((session) => session.id !== sessionId);
    addEvent(user.id, "auth.session.revoked");
    const currentRevoked = sessionId === store.currentSessionId;
    if (currentRevoked) store.currentSessionId = null;
    return save({ currentRevoked });
  }

  throw new Error("Fitur ini belum tersedia.");
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("login");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [securityError, setSecurityError] = useState("");
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  useEffect(() => {
    request<{ user: User }>("/api/auth/me")
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      request<{ sessions: ActiveSession[] }>("/api/auth/sessions"),
      request<{ events: AuditEvent[] }>("/api/auth/audit-log"),
    ])
      .then(([sessionResult, auditResult]) => {
        setSessions(sessionResult.sessions);
        setAuditEvents(auditResult.events);
        setSecurityError("");
      })
      .catch(() => setSecurityError("Informasi sesi dan aktivitas belum dapat dimuat."));
  }, [user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    const payload = mode === "register"
      ? { displayName: formData.get("displayName"), email: formData.get("email"), password: formData.get("password") }
      : { email: formData.get("email"), password: formData.get("password") };

    try {
      const { user: authenticatedUser } = await request<{ user: User }>(`/api/auth/${mode === "register" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setUser(authenticatedUser);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Terjadi kendala. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const { user: updatedUser } = await request<{ user: User }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: formData.get("displayName") }),
      });
      setUser(updatedUser);
    } catch (profileError) {
      setError(profileError instanceof Error ? profileError.message : "Profil belum berhasil diperbarui.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setPasswordChanged(false);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await request("/api/auth/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword: formData.get("currentPassword"),
          newPassword: formData.get("newPassword"),
        }),
      });
      form.reset();
      setPasswordChanged(true);
    } catch (passwordError) {
      setError(passwordError instanceof Error ? passwordError.message : "Kata sandi belum berhasil diperbarui.");
    } finally {
      setSubmitting(false);
    }
  }

  async function signOut() {
    try {
      await request("/api/auth/logout", { method: "POST" });
      setUser(null);
      setMode("login");
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Belum berhasil keluar.");
    }
  }

  async function revokeSession(sessionId: string) {
    setRevokingSessionId(sessionId);
    setSecurityError("");
    try {
      const { currentRevoked } = await request<{ currentRevoked: boolean }>(`/api/auth/sessions/${sessionId}`, { method: "DELETE" });
      if (currentRevoked) {
        setUser(null);
        setSessions([]);
        setMode("login");
        return;
      }
      const [sessionResult, auditResult] = await Promise.all([
        request<{ sessions: ActiveSession[] }>("/api/auth/sessions"),
        request<{ events: AuditEvent[] }>("/api/auth/audit-log"),
      ]);
      setSessions(sessionResult.sessions);
      setAuditEvents(auditResult.events);
    } catch (revokeError) {
      setSecurityError(revokeError instanceof Error ? revokeError.message : "Sesi belum berhasil dicabut.");
    } finally {
      setRevokingSessionId(null);
    }
  }

  function auditLabel(action: string) {
    const labels: Record<string, string> = {
      "auth.registered": "Akun dibuat",
      "auth.login.succeeded": "Login berhasil",
      "auth.login.failed": "Login gagal",
      "auth.logout": "Logout",
      "auth.password.changed": "Kata sandi diubah",
      "auth.session.revoked": "Sesi dicabut",
      "profile.updated": "Profil diperbarui",
    };
    return labels[action] ?? "Aktivitas keamanan";
  }

  if (loading) {
    return <main className={styles.loadingScreen} aria-label="Memuat Finora"><span className={styles.loader} /></main>;
  }

  if (user) {
    return (
      <main className={styles.profilePage}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/" aria-label="Finora beranda"><span className={styles.brandMark}><Wallet size={17} strokeWidth={2.2} /></span>finora<span className={styles.brandDot}>.</span></Link>
          <button className={styles.signOutButton} onClick={signOut}><ArrowDownRight size={16} /> Keluar</button>
        </header>
        <section className={styles.profileContent}>
          <p className={styles.eyebrow}>AKUN PERSONAL</p>
          <h1>Senang melihatmu,<br /><span>{user.displayName.split(" ")[0]}.</span></h1>
          <p className={styles.profileIntro}>Profil Finora-mu sudah siap. Pastikan informasi akun selalu terbaru.</p>
          <form className={styles.profileForm} onSubmit={updateProfile}>
            <div className={styles.profileHeading}><div className={styles.avatar}>{user.displayName.slice(0, 1).toUpperCase()}</div><div><strong>Informasi profil</strong><span>Ubah nama tampilan akunmu</span></div></div>
            <label className={styles.fieldLabel} htmlFor="profile-name">Nama tampilan</label>
            <div className={styles.inputWrap}><UserRound size={17} /><input id="profile-name" name="displayName" defaultValue={user.displayName} minLength={2} maxLength={80} required /></div>
            <label className={styles.fieldLabel} htmlFor="profile-email">Alamat email</label>
            <div className={`${styles.inputWrap} ${styles.disabledInput}`}><Mail size={17} /><input id="profile-email" value={user.email} readOnly aria-describedby="email-note" /></div>
            <p className={styles.fieldNote} id="email-note">Email digunakan untuk masuk dan belum dapat diubah.</p>
            {error && <p className={styles.errorMessage} role="alert"><X size={15} />{error}</p>}
            <button className={styles.submitButton} type="submit" disabled={submitting}>{submitting ? "Menyimpan..." : "Simpan perubahan"}<ArrowRight size={17} /></button>
          </form>
          <form className={styles.profileForm} onSubmit={updatePassword}>
            <div className={styles.profileHeading}><div className={styles.avatar}><ShieldCheck size={18} /></div><div><strong>Keamanan akun</strong><span>Gunakan kata sandi yang hanya kamu ketahui</span></div></div>
            <label className={styles.fieldLabel} htmlFor="current-password">Kata sandi saat ini</label>
            <div className={styles.inputWrap}><LockKeyhole size={17} /><input id="current-password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={72} required /></div>
            <label className={styles.fieldLabel} htmlFor="new-password">Kata sandi baru</label>
            <div className={styles.inputWrap}><LockKeyhole size={17} /><input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></div>
            {error && <p className={styles.errorMessage} role="alert"><X size={15} />{error}</p>}
            {passwordChanged && <p className={styles.successMessage} role="status"><ShieldCheck size={15} />Kata sandi diperbarui. Sesi lain telah dikeluarkan.</p>}
            <button className={styles.submitButton} type="submit" disabled={submitting}>{submitting ? "Memperbarui..." : "Perbarui kata sandi"}<ArrowRight size={17} /></button>
          </form>
          <section className={styles.profileForm} aria-labelledby="sessions-title">
            <div className={styles.profileHeading}><div className={styles.avatar}><Fingerprint size={18} /></div><div><strong id="sessions-title">Sesi aktif</strong><span>Kelola akses akun di perangkat lain</span></div></div>
            {securityError && <p className={styles.errorMessage} role="alert"><X size={15} />{securityError}</p>}
            {sessions.length === 0 ? <p className={styles.emptyState}>Memuat sesi atau belum ada sesi aktif lainnya.</p> : <ul className={styles.sessionList}>{sessions.map((session) => <li className={styles.sessionItem} key={session.id}><div className={styles.sessionInfo}><strong>{session.device}{session.isCurrent && <span className={styles.currentBadge}>PERANGKAT INI</span>}</strong><span>Aktif sejak {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.createdAt))}</span></div><button className={styles.revokeButton} type="button" onClick={() => revokeSession(session.id)} disabled={revokingSessionId === session.id} aria-label={`Cabut sesi ${session.device}`} title="Cabut sesi"><X size={16} /></button></li>)}</ul>}
          </section>
          <section className={styles.profileForm} aria-labelledby="activity-title">
            <div className={styles.profileHeading}><div className={styles.avatar}><ShieldCheck size={18} /></div><div><strong id="activity-title">Aktivitas keamanan</strong><span>Riwayat aktivitas terbaru akunmu</span></div></div>
            {auditEvents.length === 0 ? <p className={styles.emptyState}>Belum ada aktivitas tercatat.</p> : <ul className={styles.activityList}>{auditEvents.map((event) => <li className={styles.activityItem} key={event.id}><span>{auditLabel(event.action)}</span><time dateTime={event.createdAt}>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.createdAt))}</time></li>)}</ul>}
          </section>
          <div className={styles.securityNote}><ShieldCheck size={18} /><span>Sesi terlindungi dengan cookie aman. Data finansialmu tetap privat.</span></div>
        </section>
        <footer className={styles.pageFooter}><span>FINORA · RUANG KEUANGAN PERSONAL</span><span>Terdaftar sejak {new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(user.createdAt))}</span></footer>
      </main>
    );
  }

  return (
    <main className={styles.authPage}>
      <section className={styles.authPanel}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/" aria-label="Finora beranda"><span className={styles.brandMark}><Wallet size={17} strokeWidth={2.2} /></span>finora<span className={styles.brandDot}>.</span></Link>
          <span className={styles.headerCaption}>KEUANGAN, LEBIH TERARAH</span>
        </header>
        <div className={styles.authContent}>
          <div className={styles.mobileAccent}><Sparkles size={16} /> Ruang finansialmu, dalam kendali</div>
          <p className={styles.eyebrow}>{mode === "login" ? "SELAMAT DATANG KEMBALI" : "MULAI DARI SINI"}</p>
          <h1>{mode === "login" ? <>Ruang uangmu.<br /><span>Aturanmu.</span></> : <>Satu langkah<br /><span>lebih terarah.</span></>}</h1>
          <p className={styles.authIntro}>{mode === "login" ? "Masuk untuk melihat gambaran utuh keuanganmu." : "Buat akun personal dan mulai bangun kebiasaan finansial yang lebih baik."}</p>
          <div className={styles.modeSwitch} role="tablist" aria-label="Pilih metode akses">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? styles.activeTab : ""} onClick={() => { setMode("login"); setError(""); }}>Masuk</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? styles.activeTab : ""} onClick={() => { setMode("register"); setError(""); }}>Buat akun</button>
          </div>
          <form className={styles.authForm} onSubmit={handleSubmit}>
            {mode === "register" && <><label className={styles.fieldLabel} htmlFor="display-name">Nama tampilan</label><div className={styles.inputWrap}><UserRound size={17} /><input id="display-name" name="displayName" type="text" placeholder="Nama lengkap" minLength={2} maxLength={80} autoComplete="name" required /></div></>}
            <label className={styles.fieldLabel} htmlFor="email">Alamat email</label>
            <div className={styles.inputWrap}><Mail size={17} /><input id="email" name="email" type="email" placeholder="nama@email.com" autoComplete="email" required /></div>
            <div className={styles.passwordLabel}><label className={styles.fieldLabel} htmlFor="password">Kata sandi</label>{mode === "login" && <span className={styles.passwordHint}>Minimal 8 karakter</span>}</div>
            <div className={styles.inputWrap}><LockKeyhole size={17} /><input id="password" name="password" type={showPassword ? "text" : "password"} placeholder="Masukkan kata sandi" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required /><button className={styles.visibilityButton} type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            {error && <p className={styles.errorMessage} role="alert"><X size={15} />{error}</p>}
            <button className={styles.submitButton} type="submit" disabled={submitting}>{submitting ? "Mohon tunggu..." : mode === "login" ? "Masuk ke Finora" : "Buat akun Finora"}<ArrowRight size={17} /></button>
          </form>
          <div className={styles.trustLine}><ShieldCheck size={16} /><span>Data pribadimu dijaga dengan enkripsi dan kontrol akses.</span></div>
          <div className={styles.divider}><span>ATAU LANJUTKAN DENGAN</span></div>
          <button className={styles.passkeyButton} type="button" disabled title="Login passkey akan tersedia pada tahap keamanan berikutnya"><Fingerprint size={18} /> Passkey <span>SEGERA HADIR</span></button>
          <p className={styles.terms}>Dengan melanjutkan, kamu menyetujui <a href="#ketentuan">Ketentuan Layanan</a> dan <a href="#privasi">Kebijakan Privasi</a>.</p>
        </div>
        <footer className={styles.authFooter}><span>© 2026 Finora</span><span>Privat sejak langkah pertama <Check size={13} /></span></footer>
      </section>
      <aside className={styles.visualPanel} aria-label="Pratinjau pengalaman Finora">
        <div className={styles.visualTexture} />
        <div className={styles.visualTop}><span className={styles.liveTag}><span /> DIRANCANG UNTUK KEJELASAN</span><span>01 / 04</span></div>
        <div className={styles.visualStory}><div className={styles.storyIcon}><Sparkles size={19} /></div><p>Lebih tenang saat<br />uang <em>punya arah.</em></p><span>Satukan, pahami, rencanakan. Semua dalam satu ruang personal.</span></div>
        <div className={styles.previewCard}>
          <div className={styles.previewHead}><span>GAMBARAN KEUANGAN</span><span className={styles.previewArrow}><ArrowRight size={14} /></span></div>
          <div className={styles.previewBody}><div className={styles.previewLabel}>Alur yang terasa lebih jelas</div><div className={styles.previewNumber}>Satu ruang<span>.</span></div><div className={styles.previewChart}><div className={styles.chartLines}><i /><i /><i /></div><svg viewBox="0 0 360 94" preserveAspectRatio="none" role="img" aria-label="Ilustrasi alur keuangan"><path d="M0 75 C35 75 37 38 73 47 S108 84 145 63 S184 34 216 50 S267 78 293 39 S329 25 360 12" /><path className={styles.chartFill} d="M0 75 C35 75 37 38 73 47 S108 84 145 63 S184 34 216 50 S267 78 293 39 S329 25 360 12 V94 H0 Z" /><circle cx="293" cy="39" r="4" /></svg></div><div className={styles.previewBottom}><span>KEJELASAN, BUKAN KERUMITAN</span><span><span className={styles.previewDot} /> DIBUAT UNTUKMU</span></div></div>
        </div>
        <div className={styles.visualFoot}><span>FINORA / PERSONAL FINANCE</span><span>01 — AKUN & PROFIL</span></div>
      </aside>
    </main>
  );
}
