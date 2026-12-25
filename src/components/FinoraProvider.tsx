"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, Info, Wallet } from "lucide-react";
import { loadFinanceSnapshot, logoutUser, type User } from "@/lib/store";
import type { Account, AppNotification, BillPayment, Budget, CategoryView, RecurringBill, SavingsGoal, SyncLog, Transaction, UserPreferences } from "@/lib/finance";
import shellStyles from "./shell.module.css";
import uiStyles from "./ui.module.css";

type ToastTone = "success" | "error" | "info";
type ToastState = { id: number; message: string; tone: ToastTone };

type FinoraContextValue = {
  user: User;
  accounts: Account[];
  categories: CategoryView[];
  transactions: Transaction[];
  syncLogs: SyncLog[];
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  billPayments: BillPayment[];
  notifications: AppNotification[];
  preferences: UserPreferences;
  refresh: () => void;
  notify: (message: string, tone?: ToastTone) => void;
  signOut: () => void;
};

const FinoraContext = createContext<FinoraContextValue | null>(null);

export function useFinora(): FinoraContextValue {
  const value = useContext(FinoraContext);
  if (!value) throw new Error("useFinora harus dipakai di dalam FinoraProvider.");
  return value;
}

export function FinoraProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Omit<FinoraContextValue, "refresh" | "notify" | "signOut"> | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const reload = useCallback(async () => {
    try {
      const loaded = await loadFinanceSnapshot();
      if (!loaded) {
        setSnapshot(null);
        router.replace("/masuk");
        return;
      }
      document.documentElement.dataset.theme = loaded.preferences.theme;
      setSnapshot(loaded);
    } catch {
      setSnapshot(null);
      router.replace("/masuk");
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const loaded = await loadFinanceSnapshot();
        if (cancelled) return;
        if (!loaded) {
          router.replace("/masuk");
          return;
        }
        document.documentElement.dataset.theme = loaded.preferences.theme;
        setSnapshot(loaded);
      } catch {
        if (!cancelled) router.replace("/masuk");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(() => {
    void reload();
  }, [reload]);

  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const signOut = useCallback(() => {
    void (async () => {
      try {
        await logoutUser();
      } catch {
        // Sesi mungkin sudah tidak aktif di server; tetap arahkan ke halaman masuk.
      }
      document.documentElement.dataset.theme = "light";
      setSnapshot(null);
      router.replace("/masuk");
    })();
  }, [router]);

  return (
    <>
      {snapshot ? (
        <FinoraContext.Provider value={{ ...snapshot, refresh, notify, signOut }}>{children}</FinoraContext.Provider>
      ) : (
        <div className={shellStyles.loaderScreen} aria-label="Memuat Finora" role="status">
          <span className={shellStyles.loaderBrand}>
            <span className={shellStyles.loaderMark}>
              <Wallet size={17} strokeWidth={2.2} />
            </span>
            finora<span className={shellStyles.loaderDot}>.</span>
          </span>
          <span className={shellStyles.loaderBar} />
        </div>
      )}
      {toast && (
        <div key={toast.id} role="status" aria-live="polite" className={`${uiStyles.toast} ${toast.tone === "error" ? uiStyles.toastError : toast.tone === "info" ? uiStyles.toastInfo : ""}`}>
          {toast.tone === "success" ? <CheckCircle2 size={16} /> : toast.tone === "error" ? <CircleAlert size={16} /> : <Info size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
