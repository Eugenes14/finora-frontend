"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCheck,
  FileText,
  ReceiptText,
  RefreshCw,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import ui from "@/components/ui.module.css";
import styles from "./notifications.module.css";
import { formatDateTime, formatRelativeTime, type NotificationType } from "@/lib/finance";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/store";

const TYPE_META: Record<NotificationType, { label: string; icon: LucideIcon; color: string; soft: string }> = {
  budget: { label: "Anggaran", icon: Wallet, color: "#8a6212", soft: "#f7efd9" },
  bill: { label: "Tagihan", icon: ReceiptText, color: "#9d4423", soft: "#fbebe4" },
  goal: { label: "Target", icon: Target, color: "#2f6b4a", soft: "#e7f1e9" },
  sync: { label: "Sinkronisasi", icon: RefreshCw, color: "#2f5a75", soft: "#e7eff5" },
  summary: { label: "Ringkasan", icon: FileText, color: "#34433a", soft: "#eef1eb" },
};

export default function NotificationsPage() {
  const { notifications, refresh, notify } = useFinora();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const now = new Date();
  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const visible = filter === "unread" ? notifications.filter((item) => !item.readAt) : notifications;

  async function markOne(id: string) {
    try {
      await markNotificationRead(id);
      refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Notifikasi belum berhasil ditandai.", "error");
    }
  }

  async function markAll() {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsRead();
      refresh();
      notify("Semua notifikasi ditandai sudah dibaca.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Notifikasi belum berhasil ditandai.", "error");
    }
  }

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Notifikasi <em>pintar.</em>
          </h1>
          <p className={ui.pageSub}>Pemberitahuan anggaran, tagihan, target tabungan, sinkronisasi akun, dan ringkasan berkala sesuai preferensimu.</p>
        </div>
        <div className={ui.pageActions}>
          <Link href="/settings" className={`${ui.button} ${ui.secondary}`}>
            <Settings size={15} />
            Atur preferensi
          </Link>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={markAll} disabled={unreadCount === 0}>
            <CheckCheck size={15} />
            Tandai semua dibaca
          </button>
        </div>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.toolbarInfo}>
          <span className={styles.unreadSummary}>
            <BellRing size={15} />
            {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : "Semua notifikasi sudah dibaca"}
          </span>
          <span className={styles.totalInfo}>{notifications.length} total notifikasi</span>
        </div>
        <div className={ui.segmented} role="group" aria-label="Filter notifikasi">
          <button type="button" className={filter === "all" ? ui.segActive : ""} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            Semua
          </button>
          <button type="button" className={filter === "unread" ? ui.segActive : ""} aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>
            Belum dibaca{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </button>
        </div>
      </div>

      <section className={`${ui.panel} ${styles.listPanel}`} aria-label="Daftar notifikasi">
        {visible.length === 0 ? (
          <div className={styles.emptyWrap}>
            <div className={ui.empty}>
              <span className={ui.emptyIcon}>
                <Bell size={20} />
              </span>
              <p className={ui.emptyTitle}>{filter === "unread" ? "Tidak ada notifikasi belum dibaca" : "Belum ada notifikasi"}</p>
              <p className={ui.emptyText}>
                {filter === "unread"
                  ? "Semua pemberitahuan sudah kamu baca. Pilih tab Semua untuk melihat riwayatnya."
                  : "Notifikasi otomatis muncul saat anggaran mendekati batas, tagihan mendekati jatuh tempo, target mencapai milestone, atau sinkronisasi akun bermasalah."}
              </p>
            </div>
          </div>
        ) : (
          <ul className={styles.list}>
            {visible.map((notification) => {
              const meta = TYPE_META[notification.type];
              const Icon = meta.icon;
              const unread = !notification.readAt;
              const content = (
                <>
                  <span className={styles.iconTile} style={{ background: meta.soft, color: meta.color }}>
                    <Icon size={17} />
                  </span>
                  <span className={styles.content}>
                    <span className={styles.titleRow}>
                      <strong>{notification.title}</strong>
                      {unread && <span className={styles.unreadDot} aria-label="Belum dibaca" />}
                    </span>
                    <span className={styles.body}>{notification.body}</span>
                    <span className={styles.metaRow}>
                      <span className={styles.typeLabel}>{meta.label}</span>
                      <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
                        {formatRelativeTime(notification.createdAt, now)}
                      </time>
                    </span>
                  </span>
                </>
              );
              return (
                <li key={notification.id} className={`${styles.item} ${unread ? styles.itemUnread : ""}`}>
                  {notification.href ? (
                    <Link href={notification.href} className={styles.itemLink} onClick={() => { if (unread) void markOne(notification.id); }}>
                      {content}
                    </Link>
                  ) : (
                    <button type="button" className={styles.itemLink} onClick={() => { if (unread) void markOne(notification.id); }}>
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className={styles.footNote}>
        Notifikasi tersimpan di server Finora dan tidak dikirim berulang untuk pemicu serta periode yang sama (deduplikasi). Atur jenis notifikasi, H- pengingat tagihan, dan ringkasan berkala di halaman Pengaturan.
      </p>
    </div>
  );
}
