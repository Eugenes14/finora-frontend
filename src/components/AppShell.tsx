"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  ChartColumn,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  ReceiptText,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useFinora } from "./FinoraProvider";
import { Modal } from "./ui";
import ui from "./ui.module.css";
import styles from "./shell.module.css";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/analytics", label: "Analitik", icon: ChartColumn },
  { href: "/budgets", label: "Anggaran", icon: PiggyBank },
  { href: "/goals", label: "Target", icon: Target },
  { href: "/bills", label: "Tagihan", icon: ReceiptText },
  { href: "/reports", label: "Laporan", icon: FileText },
  { href: "/accounts", label: "Akun", icon: Landmark },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

const MOBILE_ITEMS: NavItem[] = [
  { href: "/", label: "Beranda", icon: LayoutDashboard },
  { href: "/analytics", label: "Analitik", icon: ChartColumn },
  { href: "/goals", label: "Target", icon: Target },
  { href: "/settings", label: "Profil", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, notifications, signOut } = useFinora();
  const [menuOpen, setMenuOpen] = useState(false);
  const initial = user.displayName.trim().slice(0, 1).toUpperCase() || "F";
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  const bellLabel = unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : "Notifikasi";

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main-content">
        Lewati ke konten
      </a>

      <aside className={`${styles.sidebar} app-chrome`}>
        <div>
          <div className={styles.sideTopRow}>
            <Link className={styles.brand} href="/" aria-label="Finora beranda">
              <span className={styles.brandMark}>
                <Wallet size={17} strokeWidth={2.2} />
              </span>
              finora<span className={styles.brandDot}>.</span>
            </Link>
            <Link href="/notifications" className={styles.sideBell} aria-label={bellLabel} title="Notifikasi">
              <Bell size={17} />
              {unreadCount > 0 && <span className={styles.bellBadge}>{unreadCount > 9 ? "9+" : unreadCount}</span>}
            </Link>
          </div>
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
          <div className={styles.mobileActions}>
            <Link href="/notifications" className={styles.mobileIconButton} aria-label={bellLabel} title="Notifikasi">
              <Bell size={17} />
              {unreadCount > 0 && <span className={styles.bellBadge}>{unreadCount > 9 ? "9+" : unreadCount}</span>}
            </Link>
            <button type="button" className={styles.mobileIconButton} onClick={() => setMenuOpen(true)} aria-label="Buka menu navigasi">
              <Menu size={18} />
            </button>
            <Link href="/settings" className={styles.mobileAvatar} aria-label="Buka pengaturan akun">
              {initial}
            </Link>
          </div>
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

      {menuOpen && (
        <Modal title="Menu navigasi" description="Semua modul Finora dalam satu tempat." onClose={() => setMenuOpen(false)} size="sm">
          <nav className={styles.menuList} aria-label="Semua navigasi">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link key={item.href} href={item.href} className={`${styles.menuItem} ${active ? styles.menuItemActive : ""}`} onClick={() => setMenuOpen(false)}>
                  <Icon size={17} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link href="/notifications" className={styles.menuItem} onClick={() => setMenuOpen(false)}>
              <Bell size={17} />
              <span>Notifikasi {unreadCount > 0 ? `(${unreadCount})` : ""}</span>
            </Link>
          </nav>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setMenuOpen(false)}>
              Tutup
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
