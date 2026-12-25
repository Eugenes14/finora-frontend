"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { verifyEmail } from "@/lib/store";

export default function VerifyEmailPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const started = useRef(false);

  const runVerify = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      setStatus("error");
      setMessage("Token verifikasi wajib diisi.");
      return;
    }
    setStatus("loading");
    setMessage("");
    try {
      await verifyEmail(trimmed);
      setStatus("success");
      setMessage("Email berhasil diverifikasi. Silakan kembali ke halaman pengaturan atau masuk.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Verifikasi email belum berhasil.");
    }
  }, []);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!fromUrl) return;
    const timer = window.setTimeout(() => setToken(fromUrl), 0);
    if (!started.current) {
      started.current = true;
      void runVerify(fromUrl);
    }
    return () => window.clearTimeout(timer);
  }, [runVerify]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runVerify(token);
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--paper, #f7f8f3)", color: "var(--ink, #17231d)", padding: 24 }}>
      <section style={{ width: "100%", maxWidth: 440, background: "var(--surface, #fff)", border: "1px solid var(--line, #dfe5da)", borderRadius: 16, padding: 28 }}>
        <p style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted, #5a685f)", marginBottom: 8 }}>Verifikasi Email</p>
        <h1 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 10 }}>Verifikasi email Finora</h1>
        <p style={{ fontSize: 13, color: "var(--muted, #5a685f)", marginBottom: 18 }}>
          Buka tautan dari email verifikasi, atau tempel token verifikasi di bawah ini.
        </p>
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          <label htmlFor="verify-token" style={{ fontSize: 12, fontWeight: 600 }}>Token verifikasi</label>
          <input
            id="verify-token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Tempel token dari email"
            style={{ height: 40, borderRadius: 10, border: "1px solid var(--line, #dfe5da)", padding: "0 12px", fontSize: 13 }}
            required
          />
          <button
            type="submit"
            disabled={status === "loading"}
            style={{ height: 40, borderRadius: 10, border: "none", background: "var(--forest, #183c2d)", color: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            {status === "loading" ? "Memverifikasi..." : "Verifikasi email"}
          </button>
        </form>
        {message && (
          <p role={status === "error" ? "alert" : "status"} style={{ marginTop: 14, fontSize: 13, color: status === "error" ? "var(--danger-ink, #9d2c2c)" : "var(--success-ink, #1f5a3d)" }}>
            {message}
          </p>
        )}
        <p style={{ marginTop: 18, fontSize: 12 }}>
          <Link href="/masuk" style={{ color: "var(--forest, #183c2d)", fontWeight: 600 }}>Kembali ke halaman masuk</Link>
        </p>
      </section>
    </main>
  );
}
