"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Car,
  CheckCircle2,
  CircleAlert,
  Gift,
  GraduationCap,
  Home,
  Laptop,
  Pencil,
  Plane,
  Plus,
  ShieldCheck,
  Target,
  X,
  type LucideIcon,
} from "lucide-react";
import { useFinora } from "@/components/FinoraProvider";
import { Modal, Spinner } from "@/components/ui";
import ui from "@/components/ui.module.css";
import styles from "./goals.module.css";
import {
  GOAL_ICON_IDS,
  dateInputValue,
  formatDateLong,
  formatIDR,
  formatPercent,
  type GoalIcon,
  type SavingsGoal,
} from "@/lib/finance";
import { addGoalProgress, createGoal, setGoalStatus, updateGoal } from "@/lib/store";

const GOAL_ICONS: Record<GoalIcon, { label: string; icon: LucideIcon; color: string; soft: string }> = {
  shield: { label: "Dana darurat", icon: ShieldCheck, color: "#2f6b4a", soft: "#e7f1e9" },
  plane: { label: "Liburan", icon: Plane, color: "#9d4423", soft: "#fbebe4" },
  home: { label: "Rumah", icon: Home, color: "#8a6212", soft: "#f7efd9" },
  car: { label: "Kendaraan", icon: Car, color: "#2f5a75", soft: "#e7eff5" },
  laptop: { label: "Elektronik", icon: Laptop, color: "#3c5b49", soft: "#e9f0e4" },
  education: { label: "Pendidikan", icon: GraduationCap, color: "#5b3f97", soft: "#efeaf8" },
  gift: { label: "Lainnya", icon: Gift, color: "#9d4423", soft: "#fbebe4" },
};

function goalProgress(goal: SavingsGoal): { percent: number; displayPercent: number; remaining: number; done: boolean } {
  const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
  return {
    percent,
    displayPercent: Math.min(100, Math.round(percent)),
    remaining: Math.max(0, goal.targetAmount - goal.currentAmount),
    done: goal.currentAmount >= goal.targetAmount,
  };
}

export default function GoalsPage() {
  const { goals, refresh, notify } = useFinora();
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [name, setName] = useState("");
  const [targetRaw, setTargetRaw] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [icon, setIcon] = useState<GoalIcon>("shield");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [progressGoal, setProgressGoal] = useState<SavingsGoal | null>(null);
  const [progressRaw, setProgressRaw] = useState("");
  const [progressError, setProgressError] = useState("");
  const [progressSaving, setProgressSaving] = useState(false);

  const [cancelGoal, setCancelGoal] = useState<SavingsGoal | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const todayValue = dateInputValue(new Date());
  const activeGoals = useMemo(() => goals.filter((goal) => goal.status === "active"), [goals]);
  const historyGoals = useMemo(
    () =>
      goals
        .filter((goal) => goal.status !== "active")
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [goals],
  );
  const totalTarget = activeGoals.reduce((sum, goal) => sum + goal.targetAmount, 0);
  const totalCollected = activeGoals.reduce((sum, goal) => sum + goal.currentAmount, 0);
  const overallPercent = totalTarget > 0 ? Math.min(100, (totalCollected / totalTarget) * 100) : 0;

  function openCreate() {
    setEditing(null);
    setName("");
    setTargetRaw("");
    setTargetDate("");
    setIcon("shield");
    setError("");
    setGoalModalOpen(true);
  }

  function openEdit(goal: SavingsGoal) {
    setEditing(goal);
    setName(goal.name);
    setTargetRaw(String(goal.targetAmount));
    setTargetDate(goal.targetDate ? dateInputValue(goal.targetDate) : "");
    setIcon(goal.icon);
    setError("");
    setGoalModalOpen(true);
  }

  async function handleGoalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const targetAmount = targetRaw ? Number(targetRaw) : 0;
    if (!name.trim()) {
      setError("Nama target wajib diisi.");
      return;
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setError("Nominal target harus lebih besar dari 0.");
      return;
    }
    const payload = { name, targetAmount, targetDate: targetDate || null, icon };
    setSaving(true);
    try {
      if (editing) {
        await updateGoal(editing.id, payload);
        notify("Target tabungan berhasil diperbarui.");
      } else {
        await createGoal(payload);
        notify("Target tabungan baru berhasil dibuat.");
      }
      refresh();
      setGoalModalOpen(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Target belum berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function openProgress(goal: SavingsGoal) {
    setProgressGoal(goal);
    setProgressRaw("");
    setProgressError("");
  }

  async function handleProgressSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!progressGoal) return;
    const amount = progressRaw ? Number(progressRaw) : 0;
    if (!Number.isFinite(amount) || amount <= 0) {
      setProgressError("Nominal tabungan harus lebih besar dari 0.");
      return;
    }
    setProgressSaving(true);
    try {
      const updated = await addGoalProgress(progressGoal.id, amount);
      refresh();
      const pct = updated.targetAmount > 0 ? (updated.currentAmount / updated.targetAmount) * 100 : 0;
      notify(pct >= 100 ? `Target "${updated.name}" mencapai 100%.` : `Progres "${updated.name}" bertambah.`);
      setProgressGoal(null);
    } catch (progressErr) {
      setProgressError(progressErr instanceof Error ? progressErr.message : "Progres belum berhasil ditambah.");
    } finally {
      setProgressSaving(false);
    }
  }

  async function markAchieved(goal: SavingsGoal) {
    try {
      await setGoalStatus(goal.id, "achieved");
      refresh();
      notify(`Target "${goal.name}" ditandai tercapai.`);
    } catch (markError) {
      notify(markError instanceof Error ? markError.message : "Status target belum berhasil diubah.", "error");
    }
  }

  async function confirmCancel() {
    if (!cancelGoal) return;
    setCancelling(true);
    try {
      await setGoalStatus(cancelGoal.id, "cancelled");
      refresh();
      notify(`Target "${cancelGoal.name}" dipindahkan ke riwayat sebagai dibatalkan.`);
      setCancelGoal(null);
    } catch (cancelError) {
      notify(cancelError instanceof Error ? cancelError.message : "Target belum berhasil dibatalkan.", "error");
    } finally {
      setCancelling(false);
    }
  }

  const editingMinDate = editing?.targetDate ? dateInputValue(editing.targetDate) : todayValue;

  return (
    <div>
      <header className={ui.pageHead}>
        <div className={ui.pageHeading}>
          <h1 className={ui.pageTitle}>
            Target <em>tabungan.</em>
          </h1>
          <p className={ui.pageSub}>Tentukan tujuan finansial, catat progres secara manual, dan pantau selisih menuju target. Progres tidak pernah ditampilkan melebihi 100%.</p>
        </div>
        <div className={ui.pageActions}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={openCreate}>
            <Plus size={16} />
            Buat target
          </button>
        </div>
      </header>

      <section className={`${ui.panel} ${styles.summaryPanel}`} aria-label="Ringkasan target tabungan">
        <div className={styles.summaryGrid}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Target aktif</span>
            <strong className={styles.summaryValue}>{activeGoals.length} target</strong>
            <span className={styles.summarySub}>{historyGoals.length} target di riwayat</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Total terkumpul</span>
            <strong className={`${styles.summaryValue} num`}>{formatIDR(totalCollected)}</strong>
            <span className={styles.summarySub}>Dari target aktif {formatIDR(totalTarget)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Progres keseluruhan</span>
            <strong className={`${styles.summaryValue} num`}>{formatPercent(overallPercent)}</strong>
            <span className={styles.summarySub}>Gabungan seluruh target aktif</span>
          </div>
        </div>
      </section>

      {activeGoals.length === 0 ? (
        <section className={`${ui.panel} ${ui.panelPad} ${styles.emptyPanel}`}>
          <div className={ui.empty}>
            <span className={ui.emptyIcon}>
              <Target size={20} />
            </span>
            <p className={ui.emptyTitle}>Belum ada target aktif</p>
            <p className={ui.emptyText}>Mulai dengan satu tujuan tabungan, lalu catat progres manual hingga tercapai.</p>
            <button type="button" className={`${ui.button} ${ui.primary} ${ui.small} ${ui.emptyAction}`} onClick={openCreate}>
              <Plus size={14} /> Buat target pertama
            </button>
          </div>
        </section>
      ) : (
        <section className={styles.grid} aria-label="Target tabungan aktif">
          {activeGoals.map((goal) => {
            const meta = GOAL_ICONS[goal.icon];
            const Icon = meta.icon;
            const progress = goalProgress(goal);
            const late = goal.targetDate ? new Date(goal.targetDate).getTime() < new Date().setHours(0, 0, 0, 0) : false;
            return (
              <article key={goal.id} className={`${ui.panel} ${styles.goalCard}`}>
                <div className={styles.goalHead}>
                  <div className={styles.goalIdentity}>
                    <span className={styles.goalIcon} style={{ background: meta.soft, color: meta.color }}>
                      <Icon size={19} />
                    </span>
                    <div className={styles.goalNames}>
                      <h2>{goal.name}</h2>
                      <p className={late ? styles.lateText : undefined}>
                        {goal.targetDate ? `${late ? "Tenggat lewat" : "Tenggat"} ${formatDateLong(goal.targetDate)}` : "Tanpa tenggat"}
                      </p>
                    </div>
                  </div>
                  <span className={`${ui.badge} ${progress.done ? ui.badgeSuccess : ui.badgeNeutral}`}>
                    {progress.done ? "Siap diselesaikan" : "Aktif"}
                  </span>
                </div>

                <div className={styles.goalAmounts}>
                  <div>
                    <span className={styles.amountLabel}>Terkumpul</span>
                    <p className={`${styles.amountMain} num`}>{formatIDR(goal.currentAmount)}</p>
                  </div>
                  <div className={styles.amountRight}>
                    <span className={styles.amountLabel}>Target</span>
                    <p className={`${styles.amountTarget} num`}>{formatIDR(goal.targetAmount)}</p>
                  </div>
                </div>

                <div className={styles.progressWrap}>
                  <div
                    className={styles.progressTrack}
                    role="img"
                    aria-label={`Progres target ${goal.name}: ${progress.displayPercent}% (${formatIDR(goal.currentAmount)} dari ${formatIDR(goal.targetAmount)})`}
                  >
                    <span style={{ width: `${Math.min(100, progress.percent)}%`, background: meta.color }} />
                  </div>
                  <div className={styles.progressMeta}>
                    <strong className="num">{progress.displayPercent}%</strong>
                    <span className="num">
                      {progress.done
                        ? goal.currentAmount > goal.targetAmount
                          ? `Melebihi target ${formatIDR(goal.currentAmount - goal.targetAmount)}`
                          : "Target tercapai"
                        : `Sisa ${formatIDR(progress.remaining)}`}
                    </span>
                  </div>
                </div>

                <div className={styles.goalActions}>
                  <button type="button" className={`${ui.button} ${ui.secondary} ${ui.small}`} onClick={() => openProgress(goal)}>
                    <Plus size={13} />
                    Tambah tabungan
                  </button>
                  <button type="button" className={`${ui.button} ${ui.ghost} ${ui.small}`} onClick={() => markAchieved(goal)}>
                    <CheckCircle2 size={13} />
                    Tandai tercapai
                  </button>
                  <button type="button" className={`${ui.iconButton} ${styles.iconAction}`} onClick={() => openEdit(goal)} aria-label={`Ubah target ${goal.name}`} title="Ubah target">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className={`${ui.iconButton} ${styles.iconAction}`} onClick={() => setCancelGoal(goal)} aria-label={`Batalkan target ${goal.name}`} title="Batalkan target">
                    <X size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section className={`${ui.panel} ${styles.historyPanel}`} aria-labelledby="goal-history-title">
        <div className={styles.historyHead}>
          <h2 className={styles.historyTitle} id="goal-history-title">
            Riwayat target
          </h2>
          <p className={styles.historySub}>Target yang tercapai atau dibatalkan tetap tersimpan di sini tanpa menghapus riwayat progres.</p>
        </div>
        {historyGoals.length === 0 ? (
          <p className={styles.historyEmpty}>Belum ada target di riwayat. Target yang ditandai tercapai atau dibatalkan akan tampil di sini.</p>
        ) : (
          <ul className={styles.historyList}>
            {historyGoals.map((goal) => {
              const meta = GOAL_ICONS[goal.icon];
              const Icon = meta.icon;
              const progress = goalProgress(goal);
              return (
                <li key={goal.id} className={styles.historyItem}>
                  <span className={styles.goalIconSmall} style={{ background: meta.soft, color: meta.color }}>
                    <Icon size={15} />
                  </span>
                  <span className={styles.historyInfo}>
                    <strong>{goal.name}</strong>
                    <span>
                      {formatIDR(goal.currentAmount)} dari {formatIDR(goal.targetAmount)} · {progress.displayPercent}% ·{" "}
                      {goal.status === "achieved" ? "Tercapai" : "Dibatalkan"} {formatDateLong(goal.updatedAt)}
                    </span>
                  </span>
                  <span className={`${ui.badge} ${goal.status === "achieved" ? ui.badgeSuccess : ui.badgeNeutral}`}>
                    {goal.status === "achieved" ? "Tercapai" : "Dibatalkan"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {goalModalOpen && (
        <Modal
          title={editing ? "Ubah target tabungan" : "Buat target tabungan"}
          description="Progres dicatat manual (tracking saja); Finora tidak memindahkan dana ke rekening khusus."
          onClose={() => { if (!saving) setGoalModalOpen(false); }}
          dismissible={!saving}
        >
          <form className={styles.form} onSubmit={handleGoalSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="goal-name">
                Nama target
              </label>
              <input id="goal-name" className={ui.input} type="text" placeholder="Contoh: Dana darurat" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className={styles.twoCols}>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="goal-target">
                  Nominal target
                </label>
                <div className={ui.inputWrap}>
                  <span className={ui.inputPrefix}>Rp</span>
                  <input
                    id="goal-target"
                    className={`${ui.input} ${ui.inputWithPrefix} num`}
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={targetRaw ? Number(targetRaw).toLocaleString("id-ID") : ""}
                    onChange={(event) => setTargetRaw(event.target.value.replace(/\D/g, "").slice(0, 12))}
                    required
                  />
                </div>
              </div>
              <div className={ui.field}>
                <label className={ui.label} htmlFor="goal-date">
                  Tanggal target <span className={ui.hint}>(opsional)</span>
                </label>
                <input id="goal-date" className={ui.input} type="date" min={editingMinDate} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
              </div>
            </div>
            <div className={ui.field}>
              <span className={ui.label}>Ikon target</span>
              <div className={styles.iconGrid} role="group" aria-label="Pilih ikon target">
                {GOAL_ICON_IDS.map((iconId) => {
                  const option = GOAL_ICONS[iconId];
                  const OptionIcon = option.icon;
                  return (
                    <button key={iconId} type="button" className={`${styles.iconOption} ${icon === iconId ? styles.iconOptionActive : ""}`} aria-pressed={icon === iconId} onClick={() => setIcon(iconId)}>
                      <OptionIcon size={16} />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {error && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {error}
              </p>
            )}
            <div className={ui.modalActions}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setGoalModalOpen(false)} disabled={saving}>
                Batal
              </button>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
                {saving ? <Spinner size={14} /> : null}
                {saving ? "Menyimpan..." : editing ? "Simpan perubahan" : "Simpan target"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {progressGoal && (
        <Modal
          title="Tambah tabungan"
          description={`Catat progres manual untuk target "${progressGoal.name}".`}
          onClose={() => { if (!progressSaving) setProgressGoal(null); }}
          dismissible={!progressSaving}
          size="sm"
        >
          <div className={styles.progressSummary}>
            <div>
              <span>Terkumpul saat ini</span>
              <strong className="num">{formatIDR(progressGoal.currentAmount)}</strong>
            </div>
            <div>
              <span>Target</span>
              <strong className="num">{formatIDR(progressGoal.targetAmount)}</strong>
            </div>
          </div>
          <form className={styles.form} onSubmit={handleProgressSubmit}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="goal-progress-amount">
                Nominal yang ditambahkan
              </label>
              <div className={ui.inputWrap}>
                <span className={ui.inputPrefix}>Rp</span>
                <input
                  id="goal-progress-amount"
                  className={`${ui.input} ${ui.inputWithPrefix} num`}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={progressRaw ? Number(progressRaw).toLocaleString("id-ID") : ""}
                  onChange={(event) => setProgressRaw(event.target.value.replace(/\D/g, "").slice(0, 12))}
                  required
                />
              </div>
            </div>
            {progressError && (
              <p className={ui.errorText} role="alert">
                <CircleAlert size={14} />
                {progressError}
              </p>
            )}
            <div className={ui.modalActions}>
              <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setProgressGoal(null)} disabled={progressSaving}>
                Batal
              </button>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={progressSaving}>
                {progressSaving ? <Spinner size={14} /> : null}
                {progressSaving ? "Menyimpan..." : "Tambah progres"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {cancelGoal && (
        <Modal
          title="Batalkan target?"
          description={`Target "${cancelGoal.name}" akan dipindahkan ke riwayat dengan status dibatalkan.`}
          onClose={() => { if (!cancelling) setCancelGoal(null); }}
          dismissible={!cancelling}
          size="sm"
        >
          <p className={styles.confirmText}>Progres yang sudah tercatat tetap tersimpan di riwayat dan tidak dihapus.</p>
          <div className={ui.modalActions}>
            <button type="button" className={`${ui.button} ${ui.secondary}`} onClick={() => setCancelGoal(null)} disabled={cancelling}>
              Kembali
            </button>
            <button type="button" className={`${ui.button} ${ui.danger}`} onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? <Spinner size={14} /> : <X size={14} />}
              {cancelling ? "Membatalkan..." : "Batalkan target"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
