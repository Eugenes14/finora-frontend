"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Eye, EyeOff, Fingerprint, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound, Wallet, X } from "lucide-react";
import { DEMO_ACCOUNT, getCurrentUser, loginUser, registerUser } from "@/lib/store";
import styles from "./auth.module.css";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<Mode>("login");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const user = await getCurrentUser();
        if (cancelled) return;
        if (user) {
          router.replace("/");
          return;
        }
      } catch {
        // Tampilkan form masuk; error koneksi akan muncul saat pengguna mencoba masuk.
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      if (mode === "register") {
        await registerUser({
          displayName: String(formData.get("displayName") ?? ""),
          email: String(formData.get("email") ?? ""),
          password: String(formData.get("password") ?? ""),
        });
      } else {
        await loginUser({
          email: String(formData.get("email") ?? ""),
          password: String(formData.get("password") ?? ""),
        });
      }
      router.replace("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Terjadi kendala. Coba lagi.");
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <main className={styles.loadingScreen} aria-label="Memuat Finora">
        <span className={styles.loader} />
      </main>
    );
  }

  return (
    <main className={styles.authPage}>
      <section className={styles.authPanel}>
        <header className={styles.topbar}>
          <Link className={styles.brand} href="/masuk" aria-label="Finora beranda">
            <span className={styles.brandMark}>
              <Wallet size={17} strokeWidth={2.2} />
            </span>
            finora<span className={styles.brandDot}>.</span>
          </Link>
          <span className={styles.headerCaption}>KEUANGAN, LEBIH TERARAH</span>
        </header>
        <div className={styles.authContent}>
          <div className={styles.mobileAccent}>
            <Sparkles size={16} /> Ruang finansialmu, dalam kendali
          </div>
          <p className={styles.eyebrow}>{mode === "login" ? "SELAMAT DATANG KEMBALI" : "MULAI DARI SINI"}</p>
          <h1>
            {mode === "login" ? (
              <>
                Ruang uangmu.
                <br />
                <span>Aturanmu.</span>
              </>
            ) : (
              <>
                Satu langkah
                <br />
                <span>lebih terarah.</span>
              </>
            )}
          </h1>
          <p className={styles.authIntro}>
            {mode === "login"
              ? "Masuk untuk melihat gambaran utuh keuanganmu."
              : "Buat akun personal dan mulai bangun kebiasaan finansial yang lebih baik."}
          </p>
          <div className={styles.modeSwitch} role="tablist" aria-label="Pilih metode akses">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? styles.activeTab : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? styles.activeTab : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Buat akun
            </button>
          </div>
          <form className={styles.authForm} onSubmit={handleSubmit}>
            {mode === "register" && (
              <>
                <label className={styles.fieldLabel} htmlFor="display-name">
                  Nama tampilan
                </label>
                <div className={styles.inputWrap}>
                  <UserRound size={17} />
                  <input id="display-name" name="displayName" type="text" placeholder="Nama lengkap" minLength={2} maxLength={80} autoComplete="name" required />
                </div>
              </>
            )}
            <label className={styles.fieldLabel} htmlFor="email">
              Alamat email
            </label>
            <div className={styles.inputWrap}>
              <Mail size={17} />
              <input id="email" name="email" type="email" placeholder="nama@email.com" autoComplete="email" required />
            </div>
            <div className={styles.passwordLabel}>
              <label className={styles.fieldLabel} htmlFor="password">
                Kata sandi
              </label>
              {mode === "login" && <Link className={styles.passwordHint} href="/reset-password">Lupa kata sandi?</Link>}
            </div>
            <div className={styles.inputWrap}>
              <LockKeyhole size={17} />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Masukkan kata sandi"
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
              />
              <button
                className={styles.visibilityButton}
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {error && (
              <p className={styles.errorMessage} role="alert">
                <X size={15} />
                {error}
              </p>
            )}
            <button className={styles.submitButton} type="submit" disabled={submitting}>
              {submitting ? "Mohon tunggu..." : mode === "login" ? "Masuk ke Finora" : "Buat akun Finora"}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className={styles.demoHint}>
            Akun demo siap pakai: <strong>{DEMO_ACCOUNT.email}</strong> · kata sandi <strong>{DEMO_ACCOUNT.password}</strong>
          </p>
          <div className={styles.trustLine}>
            <ShieldCheck size={16} />
            <span>Terhubung ke API Finora: akun dan data tersimpan aman di server.</span>
          </div>
          <div className={styles.divider}>
            <span>ATAU LANJUTKAN DENGAN</span>
          </div>
          <button className={styles.passkeyButton} type="button" disabled title="Login passkey akan tersedia pada tahap keamanan berikutnya">
            <Fingerprint size={18} /> Passkey <span>SEGERA HADIR</span>
          </button>
          <p className={styles.terms}>
            Dengan melanjutkan, kamu menyetujui <a href="#ketentuan">Ketentuan Layanan</a> dan <a href="#privasi">Kebijakan Privasi</a>.
          </p>
        </div>
        <footer className={styles.authFooter}>
          <span>© 2026 Finora</span>
          <span>
            Privat sejak langkah pertama <Check size={13} />
          </span>
        </footer>
      </section>
      <aside className={styles.visualPanel} aria-label="Pratinjau pengalaman Finora">
        <div className={styles.visualTexture} />
        <div className={styles.visualTop}>
          <span className={styles.liveTag}>
            <span /> DIRANCANG UNTUK KEJELASAN
          </span>
          <span>01 / 04</span>
        </div>
        <div className={styles.visualStory}>
          <div className={styles.storyIcon}>
            <Sparkles size={19} />
          </div>
          <p>
            Lebih tenang saat
            <br />
            uang <em>punya arah.</em>
          </p>
          <span>Satukan, pahami, rencanakan. Semua dalam satu ruang personal.</span>
        </div>
        <div className={styles.previewCard}>
          <div className={styles.previewHead}>
            <span>GAMBARAN KEUANGAN</span>
            <span className={styles.previewArrow}>
              <ArrowRight size={14} />
            </span>
          </div>
          <div className={styles.previewBody}>
            <div className={styles.previewLabel}>Alur yang terasa lebih jelas</div>
            <div className={styles.previewNumber}>
              Satu ruang<span>.</span>
            </div>
            <div className={styles.previewChart}>
              <div className={styles.chartLines}>
                <i />
                <i />
                <i />
              </div>
              <svg viewBox="0 0 360 94" preserveAspectRatio="none" role="img" aria-label="Ilustrasi alur keuangan">
                <path d="M0 75 C35 75 37 38 73 47 S108 84 145 63 S184 34 216 50 S267 78 293 39 S329 25 360 12" />
                <path className={styles.chartFill} d="M0 75 C35 75 37 38 73 47 S108 84 145 63 S184 34 216 50 S267 78 293 39 S329 25 360 12 V94 H0 Z" />
                <circle cx="293" cy="39" r="4" />
              </svg>
            </div>
            <div className={styles.previewBottom}>
              <span>KEJELASAN, BUKAN KERUMITAN</span>
              <span>
                <span className={styles.previewDot} /> DIBUAT UNTUKMU
              </span>
            </div>
          </div>
        </div>
        <div className={styles.visualFoot}>
          <span>FINORA / PERSONAL FINANCE</span>
          <span>AKUN &amp; PROFIL</span>
        </div>
      </aside>
    </main>
  );
}
