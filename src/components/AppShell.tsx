"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, ChartColumn, FileText, Landmark, LayoutDashboard, LogOut, Settings, Wallet, type LucideIcon } from "lucide-react";
import { useFinora } from "./FinoraProvider";
import styles from "./shell.module.css";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/analytics", label: "Analitik", icon: ChartColumn },
  { href: "/reports", label: "Laporan", icon: FileText },
  { href: "/accounts", label: "Akun", icon: Landmark },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

const MOBILE_ITEMS: NavItem[] = [
  { href: "/", label: "Beranda", icon: LayoutDashboard },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/analytics", label: "Analitik", icon: ChartColumn },
  { href: "/reports", label: "Laporan", icon: FileText },
  { href: "/accounts", label: "Akun", icon: Landmark },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useFinora();
  const initial = user.displayName.trim().slice(0, 1).toUpperCase() || "F";

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main-content">
        Lewati ke konten
      </a>

      <aside className={`${styles.sidebar} app-chrome`}>
        <div>
          <Link className={styles.brand} href="/" aria-label="Finora beranda">
            <span className={styles.brandMark}>
              <Wallet size={17} strokeWidth={2.2} />
            </span>
            finora<span className={styles.brandDot}>.</span>
          </Link>
          <nav className={styles.nav} aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className={`${styles.navItem} ${active ? styles.navActive : ""}`} aria-current={active ? "page" : undefined}>
                  <Icon size={17} strokeWidth={2} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className={styles.sideBottom}>
          <div className={styles.demoNote}>
            <span className={styles.demoDot} />
            Mode demo · data tersimpan lokal
          </div>
          <div className={styles.userCard}>
            <Link href="/settings" className={styles.userIdentity} title="Buka pengaturan akun">
              <span className={styles.avatar}>{initial}</span>
              <span className={styles.userText}>
                <strong>{user.displayName}</strong>
                <span>{user.email}</span>
              </span>
            </Link>
            <button type="button" className={styles.signOut} onClick={signOut} aria-label="Keluar dari akun" title="Keluar">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className={styles.mainCol}>
        <header className={`${styles.mobileTop} app-chrome`}>
          <Link className={styles.mobileBrand} href="/" aria-label="Finora beranda">
            <span className={styles.mobileBrandMark}>
              <Wallet size={16} strokeWidth={2.2} />
            </span>
            finora<span className={styles.mobileBrandDot}>.</span>
          </Link>
          <Link href="/settings" className={styles.mobileAvatar} aria-label="Buka pengaturan akun">
            {initial}
          </Link>
        </header>

        <main className={`${styles.main} app-main`} id="main-content">
          <div key={pathname} className={`${styles.content} app-content`}>
            {children}
          </div>
        </main>
      </div>

      <nav className={`${styles.bottomNav} app-chrome`} aria-label="Navigasi bawah">
        {MOBILE_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className={`${styles.bottomItem} ${active ? styles.bottomActive : ""}`} aria-current={active ? "page" : undefined}>
              <Icon size={18} strokeWidth={2} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
