"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { forgotPassword, resetPassword } from "@/lib/store";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!fromUrl) return;
    const timer = window.setTimeout(() => setToken(fromUrl), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await forgotPassword(email);
      setMessage(result.message);
      if (result.resetToken) {
        setToken(result.resetToken);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Permintaan reset belum berhasil.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (newPassword.length < 8 || newPassword.length > 72) {
      setError("Kata sandi baru harus 8–72 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token, newPassword);
      setDone(true);
      setMessage("Kata sandi berhasil direset. Semua sesi lama telah dikeluarkan.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Kata sandi belum berhasil direset.");
    } finally {
      setBusy(false);
    }
  }

  const inputStyle = { height: 40, borderRadius: 10, border: "1px solid var(--line, #dfe5da)", padding: "0 12px", fontSize: 13 } as const;
  const buttonStyle = { height: 40, borderRadius: 10, border: "none", background: "var(--forest, #183c2d)", color: "#fff", fontWeight: 600, cursor: "pointer" } as const;

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--paper, #f7f8f3)", color: "var(--ink, #17231d)", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 460, background: "var(--surface, #fff)", border: "1px solid var(--line, #dfe5da)", borderRadius: 16, padding: 28 }}>
        <p style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted, #5a685f)", marginBottom: 8 }}>Pemulihan Akun</p>
        <h1 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 10 }}>
          {token ? "Buat kata sandi baru" : "Lupa kata sandi?"}
        </h1>
        <p style={{ fontSize: 13, color: "var(--muted, #5a685f)", marginBottom: 18 }}>
          {token
            ? "Masukkan kata sandi baru (8–72 karakter). Setelah reset, semua sesi lama akan dicabut."
            : "Masukkan email akun Finora. Kami akan mengirim tautan reset kata sandi yang berlaku 15 menit."}
        </p>

        {!token ? (
          <form onSubmit={handleRequest} style={{ display: "grid", gap: 12 }}>
            <label htmlFor="reset-email" style={{ fontSize: 12, fontWeight: 600 }}>Alamat email</label>
            <input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" style={inputStyle} required />
            <button type="submit" disabled={busy} style={buttonStyle}>{busy ? "Mengirim..." : "Kirim tautan reset"}</button>
          </form>
        ) : (
          <form onSubmit={handleReset} style={{ display: "grid", gap: 12 }}>
            <label htmlFor="reset-token" style={{ fontSize: 12, fontWeight: 600 }}>Token reset</label>
            <input id="reset-token" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Token dari email" style={inputStyle} required />
            <label htmlFor="reset-new" style={{ fontSize: 12, fontWeight: 600 }}>Kata sandi baru</label>
            <input id="reset-new" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={72} autoComplete="new-password" style={inputStyle} required />
            <label htmlFor="reset-confirm" style={{ fontSize: 12, fontWeight: 600 }}>Konfirmasi kata sandi baru</label>
            <input id="reset-confirm" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} maxLength={72} autoComplete="new-password" style={inputStyle} required />
            <button type="submit" disabled={busy || done} style={buttonStyle}>{busy ? "Menyimpan..." : "Reset kata sandi"}</button>
            {done && (
              <button
                type="button"
                onClick={() => {
                  setDone(false);
                  setToken("");
                }}
                style={{ ...buttonStyle, background: "transparent", color: "var(--forest, #183c2d)", border: "1px solid var(--line, #dfe5da)" }}
              >
                Minta token baru
              </button>
            )}
          </form>
        )}

        {message && (
          <p role="status" style={{ marginTop: 14, fontSize: 13, color: "var(--success-ink, #1f5a3d)" }}>
            {message}
            {token && !done && !error ? " Token reset sudah terisi di formulir di atas." : ""}
          </p>
        )}
        {error && (
          <p role="alert" style={{ marginTop: 12, fontSize: 13, color: "var(--danger-ink, #9d2c2c)" }}>
            {error}
          </p>
        )}
        <p style={{ marginTop: 18, fontSize: 12 }}>
          <Link href="/masuk" style={{ color: "var(--forest, #183c2d)", fontWeight: 600 }}>Kembali ke halaman masuk</Link>
        </p>
      </section>
    </main>
  );
}
