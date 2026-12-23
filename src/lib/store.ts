import {
  CATEGORY_MAP,
  PROVIDER_MAP,
  buildReportPayload,
  monthKey,
  monthPeriod,
  sumConnectedBalance,
  type Account,
  type AccountType,
  type CategoryId,
  type ProviderId,
  type Report,
  type SyncLog,
  type Transaction,
  type TransactionAudit,
  type TxType,
} from "./finance";

export type User = { id: string; displayName: string; email: string; createdAt: string };
export type ActiveSession = { id: string; device: string; createdAt: string; expiresAt: string; isCurrent: boolean };
export type AuditEvent = { id: string; action: string; createdAt: string };

type StoredUser = User & { password: string };
type StoredSession = { id: string; userId: string; device: string; createdAt: string; expiresAt: string };
type StoredEvent = { id: string; userId: string; action: string; createdAt: string };

type Store = {
  users: StoredUser[];
  sessions: StoredSession[];
  events: StoredEvent[];
  currentSessionId: string | null;
  accounts: Account[];
  transactions: Transaction[];
  syncLogs: SyncLog[];
  audits: TransactionAudit[];
  reports: Report[];
  seededUserIds: string[];
};

const STORE_KEY = "finora-demo-store";
const DAY_MS = 86_400_000;

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

function emptyStore(): Store {
  return {
    users: [],
    sessions: [],
    events: [],
    currentSessionId: null,
    accounts: [],
    transactions: [],
    syncLogs: [],
    audits: [],
    reports: [],
    seededUserIds: [],
  };
}

function readStore(): Store {
  let store = emptyStore();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Store>;
      store = {
        users: parsed.users ?? [],
        sessions: parsed.sessions ?? [],
        events: parsed.events ?? [],
        currentSessionId: parsed.currentSessionId ?? null,
        accounts: parsed.accounts ?? [],
        transactions: parsed.transactions ?? [],
        syncLogs: parsed.syncLogs ?? [],
        audits: parsed.audits ?? [],
        reports: parsed.reports ?? [],
        seededUserIds: parsed.seededUserIds ?? [],
      };
    }
  } catch {
    store = emptyStore();
  }
  let dirty = false;
  for (const user of store.users) {
    if (!store.seededUserIds.includes(user.id)) {
      seedDemoFinance(store, user.id);
      dirty = true;
    }
  }
  if (dirty) writeStore(store);
  return store;
}

function writeStore(store: Store): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function deviceName(): string {
  const ua = navigator.userAgent;
  const browser = /Edg/.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser";
  return `${browser} di perangkat ini`;
}

function publicUser(user: StoredUser): User {
  return { id: user.id, displayName: user.displayName, email: user.email, createdAt: user.createdAt };
}

function addEvent(store: Store, userId: string, action: string, at: string = new Date().toISOString()): void {
  store.events.push({ id: uid("evt"), userId, action, createdAt: at });
}

function startSession(store: Store, userId: string, now: Date): StoredSession {
  const session: StoredSession = {
    id: uid("ses"),
    userId,
    device: deviceName(),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 30 * DAY_MS).toISOString(),
  };
  store.sessions.push(session);
  store.currentSessionId = session.id;
  return session;
}

function currentContext(store: Store): { user: StoredUser; session: StoredSession } | null {
  const session = store.sessions.find((candidate) => candidate.id === store.currentSessionId);
  const user = store.users.find((candidate) => candidate.id === session?.userId);
  if (!session || !user) return null;
  return { user, session };
}

function requireContext(store: Store): { user: StoredUser; session: StoredSession } {
  const context = currentContext(store);
  if (!context) throw new Error("Sesi berakhir. Silakan masuk kembali.");
  return context;
}

function userTransactions(store: Store, userId: string): Transaction[] {
  return store.transactions.filter((tx) => tx.userId === userId);
}

function userAccounts(store: Store, userId: string): Account[] {
  return store.accounts.filter((account) => account.userId === userId);
}

function findUserAccount(store: Store, userId: string, accountId: string): Account {
  const account = store.accounts.find((candidate) => candidate.id === accountId && candidate.userId === userId);
  if (!account) throw new Error("Akun tidak ditemukan.");
  return account;
}

export function getCurrentUser(): User | null {
  const store = readStore();
  const context = currentContext(store);
  return context ? publicUser(context.user) : null;
}

export function registerUser(input: { displayName: string; email: string; password: string }): User {
  const store = readStore();
  const displayName = input.displayName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  if (displayName.length < 2 || displayName.length > 80) throw new Error("Nama tampilan harus 2–80 karakter.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Format email belum sesuai.");
  if (password.length < 8 || password.length > 72) throw new Error("Kata sandi harus 8–72 karakter.");
  if (store.users.some((user) => user.email === email)) throw new Error("Email sudah terdaftar. Silakan masuk.");
  const now = new Date();
  const user: StoredUser = { id: uid("usr"), displayName, email, password, createdAt: now.toISOString() };
  store.users.push(user);
  addEvent(store, user.id, "auth.registered", now.toISOString());
  startSession(store, user.id, now);
  seedDemoFinance(store, user.id);
  writeStore(store);
  return publicUser(user);
}

export function loginUser(input: { email: string; password: string }): User {
  const store = readStore();
  const email = input.email.trim().toLowerCase();
  const user = store.users.find((candidate) => candidate.email === email);
  const now = new Date();
  if (!user || user.password !== input.password) {
    if (user) {
      addEvent(store, user.id, "auth.login.failed", now.toISOString());
      writeStore(store);
    }
    throw new Error("Email atau kata sandi belum sesuai.");
  }
  addEvent(store, user.id, "auth.login.succeeded", now.toISOString());
  startSession(store, user.id, now);
  writeStore(store);
  return publicUser(user);
}

export function logoutUser(): void {
  const store = readStore();
  const context = currentContext(store);
  if (context) {
    addEvent(store, context.user.id, "auth.logout");
    store.sessions = store.sessions.filter((session) => session.id !== context.session.id);
  }
  store.currentSessionId = null;
  writeStore(store);
}

export function updateProfile(displayNameInput: string): User {
  const store = readStore();
  const { user } = requireContext(store);
  const displayName = displayNameInput.trim();
  if (displayName.length < 2 || displayName.length > 80) throw new Error("Nama tampilan harus 2–80 karakter.");
  user.displayName = displayName;
  addEvent(store, user.id, "profile.updated");
  writeStore(store);
  return publicUser(user);
}

export function updatePassword(currentPassword: string, newPassword: string): void {
  const store = readStore();
  const { user, session } = requireContext(store);
  if (user.password !== currentPassword) throw new Error("Kata sandi saat ini belum sesuai.");
  if (newPassword.length < 8 || newPassword.length > 72) throw new Error("Kata sandi baru harus 8–72 karakter.");
  user.password = newPassword;
  store.sessions = store.sessions.filter((candidate) => candidate.userId !== user.id || candidate.id === session.id);
  addEvent(store, user.id, "auth.password.changed");
  writeStore(store);
}

export function listSessions(): ActiveSession[] {
  const store = readStore();
  const context = currentContext(store);
  if (!context) return [];
  return store.sessions
    .filter((session) => session.userId === context.user.id)
    .map((session) => ({ ...session, isCurrent: session.id === store.currentSessionId }));
}

export function revokeSession(sessionId: string): { currentRevoked: boolean } {
  const store = readStore();
  const { user } = requireContext(store);
  const session = store.sessions.find((candidate) => candidate.id === sessionId && candidate.userId === user.id);
  if (!session) throw new Error("Sesi tidak ditemukan.");
  store.sessions = store.sessions.filter((candidate) => candidate.id !== sessionId);
  const currentRevoked = sessionId === store.currentSessionId;
  if (currentRevoked) store.currentSessionId = null;
  addEvent(store, user.id, "auth.session.revoked");
  writeStore(store);
  return { currentRevoked };
}

export function listAuditEvents(): AuditEvent[] {
  const store = readStore();
  const context = currentContext(store);
  if (!context) return [];
  return store.events
    .filter((event) => event.userId === context.user.id)
    .slice(-20)
    .reverse()
    .map(({ id, action, createdAt }) => ({ id, action, createdAt }));
}

export function loadFinanceSnapshot(): { user: User; accounts: Account[]; transactions: Transaction[]; syncLogs: SyncLog[] } | null {
  const store = readStore();
  const context = currentContext(store);
  if (!context) return null;
  return {
    user: publicUser(context.user),
    accounts: userAccounts(store, context.user.id),
    transactions: userTransactions(store, context.user.id),
    syncLogs: store.syncLogs
      .filter((log) => log.userId === context.user.id)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
  };
}

function generateDemoFeed(account: Account, now: Date): { balance: number; items: Array<{ type: TxType; categoryId: CategoryId; description: string; amount: number; occurredAt: string }> } {
  const seed = [...account.id].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const isBank = account.accountType === "bank";
  const source = isBank
    ? [
        { type: "income" as const, categoryId: "income_other" as const, description: "Bunga tabungan", amount: 14_000 + (seed % 3) * 2_500, daysBack: 0 },
        { type: "expense" as const, categoryId: "food" as const, description: "Belanja mingguan", amount: 285_000 + (seed % 5) * 25_000, daysBack: 1 },
        { type: "expense" as const, categoryId: "others" as const, description: "Tagihan listrik", amount: 215_000 + (seed % 4) * 30_000, daysBack: 2 },
      ]
    : [
        { type: "income" as const, categoryId: "income_other" as const, description: "Cashback promo", amount: 4_500 + (seed % 3) * 1_500, daysBack: 0 },
        { type: "expense" as const, categoryId: "food" as const, description: "Kopi & camilan", amount: 38_000 + (seed % 4) * 6_000, daysBack: 0 },
        { type: "expense" as const, categoryId: "transport" as const, description: "Ojek online", amount: 24_000 + (seed % 3) * 5_000, daysBack: 1 },
        { type: "expense" as const, categoryId: "shopping" as const, description: "Belanja online", amount: 112_000 + (seed % 5) * 18_000, daysBack: 2 },
      ];
  const items = source.map((item, index) => ({
    type: item.type,
    categoryId: item.categoryId,
    description: item.description,
    amount: item.amount,
    occurredAt: new Date(now.getTime() - item.daysBack * DAY_MS - (index + 1) * 3_600_000).toISOString(),
  }));
  const balance = isBank ? 1_750_000 + (seed % 9) * 250_000 : 185_000 + (seed % 7) * 75_000;
  return { balance, items };
}

export function beginConnection(provider: ProviderId, displayNameInput: string): Account {
  const store = readStore();
  const { user } = requireContext(store);
  const meta = PROVIDER_MAP[provider];
  if (!meta) throw new Error("Provider belum didukung.");
  const displayName = displayNameInput.trim();
  if (displayName.length < 2 || displayName.length > 60) throw new Error("Nama tampilan akun harus 2–60 karakter.");
  const now = new Date().toISOString();
  const account: Account = {
    id: uid("acc"),
    userId: user.id,
    provider,
    providerRef: `•••• ${Math.floor(1000 + Math.random() * 9000)}`,
    displayName,
    accountType: meta.type as AccountType,
    status: "pending",
    balance: null,
    currency: "IDR",
    lastSyncedAt: null,
    connectedAt: now,
  };
  store.accounts.push(account);
  writeStore(store);
  return account;
}

export function completeConnection(accountId: string): Account {
  const store = readStore();
  const { user } = requireContext(store);
  const account = findUserAccount(store, user.id, accountId);
  if (account.status === "connected" && account.balance !== null) return account;
  const now = new Date();
  const existing = store.transactions.filter((tx) => tx.userId === user.id && tx.accountId === account.id && tx.providerTxnId);
  let received = existing.length;
  let imported = 0;
  let skipped = 0;
  if (existing.length === 0) {
    const feed = generateDemoFeed(account, now);
    account.balance = feed.balance;
    feed.items.forEach((item, index) => {
      store.transactions.push({
        id: uid("txn"),
        userId: user.id,
        accountId: account.id,
        providerTxnId: `sim_${account.id}_${index}`,
        type: item.type,
        categoryId: item.categoryId,
        description: item.description,
        amount: item.amount,
        currency: "IDR",
        occurredAt: item.occurredAt,
        source: "provider",
        createdAt: item.occurredAt,
        updatedAt: item.occurredAt,
        edited: false,
      });
    });
    received = feed.items.length;
    imported = feed.items.length;
  } else {
    skipped = existing.length;
  }
  account.status = "connected";
  account.lastSyncedAt = now.toISOString();
  store.syncLogs.push({
    id: uid("sync"),
    userId: user.id,
    accountId: account.id,
    startedAt: new Date(now.getTime() - 2_000).toISOString(),
    finishedAt: now.toISOString(),
    status: "success",
    recordsReceived: received,
    recordsImported: imported,
    recordsSkipped: skipped,
    errorMessage: null,
  });
  addEvent(store, user.id, "account.connected", now.toISOString());
  writeStore(store);
  return account;
}

export function failConnection(accountId: string, reason: "cancelled" | "expired" | "provider_error"): Account {
  const store = readStore();
  const { user } = requireContext(store);
  const account = findUserAccount(store, user.id, accountId);
  const now = new Date().toISOString();
  const messages: Record<typeof reason, string> = {
    cancelled: "Otorisasi dibatalkan sebelum akun terhubung.",
    expired: "Token otorisasi kedaluwarsa. Hubungkan ulang akun untuk melanjutkan sinkronisasi.",
    provider_error: "Provider tidak merespons saat sinkronisasi awal. Coba lagi beberapa saat lagi.",
  };
  account.status = reason === "expired" ? "needs_reauth" : "error";
  account.balance = null;
  account.lastSyncedAt = null;
  store.syncLogs.push({
    id: uid("sync"),
    userId: user.id,
    accountId: account.id,
    startedAt: now,
    finishedAt: now,
    status: "failed",
    recordsReceived: 0,
    recordsImported: 0,
    recordsSkipped: 0,
    errorMessage: messages[reason],
  });
  writeStore(store);
  return account;
}

function syncAccountInStore(store: Store, userId: string, account: Account, now: Date): SyncLog {
  if (account.status !== "connected") throw new Error("Akun belum terhubung. Hubungkan ulang terlebih dahulu.");
  const providerCount = store.transactions.filter((tx) => tx.userId === userId && tx.accountId === account.id && tx.providerTxnId).length;
  const log: SyncLog = {
    id: uid("sync"),
    userId,
    accountId: account.id,
    startedAt: new Date(now.getTime() - 1_200).toISOString(),
    finishedAt: now.toISOString(),
    status: "success",
    recordsReceived: providerCount,
    recordsImported: 0,
    recordsSkipped: providerCount,
    errorMessage: null,
  };
  account.lastSyncedAt = now.toISOString();
  store.syncLogs.push(log);
  return log;
}

export function syncAccount(accountId: string): { account: Account; log: SyncLog } {
  const store = readStore();
  const { user } = requireContext(store);
  const account = findUserAccount(store, user.id, accountId);
  const log = syncAccountInStore(store, user.id, account, new Date());
  writeStore(store);
  return { account, log };
}

export function syncAllAccounts(): { synced: number } {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date();
  let synced = 0;
  for (const account of userAccounts(store, user.id)) {
    if (account.status !== "connected") continue;
    syncAccountInStore(store, user.id, account, now);
    synced += 1;
  }
  if (synced > 0) writeStore(store);
  return { synced };
}

export function reauthorizeAccount(accountId: string): Account {
  const store = readStore();
  const { user } = requireContext(store);
  const account = findUserAccount(store, user.id, accountId);
  if (account.status === "connected") {
    syncAccountInStore(store, user.id, account, new Date());
    writeStore(store);
    return account;
  }
  return completeConnection(accountId);
}

export function disconnectAccount(accountId: string): Account {
  const store = readStore();
  const { user } = requireContext(store);
  const account = findUserAccount(store, user.id, accountId);
  if (account.status === "disconnected") return account;
  account.status = "disconnected";
  addEvent(store, user.id, "account.disconnected");
  writeStore(store);
  return account;
}

export function addManualTransaction(input: {
  type: TxType;
  amount: number;
  categoryId: CategoryId;
  description: string;
  occurredAt: Date;
  accountId: string | null;
}): Transaction {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date();
  const amount = input.amount;
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) throw new Error("Nominal harus berupa angka bulat lebih dari 0.");
  const category = CATEGORY_MAP[input.categoryId];
  if (!category || category.type !== input.type) throw new Error("Kategori tidak sesuai dengan tipe transaksi.");
  const description = input.description.trim();
  if (description.length < 2) throw new Error("Deskripsi transaksi minimal 2 karakter.");
  if (description.length > 120) throw new Error("Deskripsi transaksi maksimal 120 karakter.");
  const occurred = input.occurredAt;
  if (Number.isNaN(occurred.getTime())) throw new Error("Tanggal transaksi tidak valid.");
  if (occurred.getTime() > now.getTime() + 60_000) throw new Error("Tanggal transaksi tidak boleh di masa depan.");
  let account: Account | null = null;
  if (input.accountId) {
    account = findUserAccount(store, user.id, input.accountId);
    if (account.status !== "connected") throw new Error("Hanya akun terhubung yang dapat dipilih.");
  }
  const iso = occurred.toISOString();
  const tx: Transaction = {
    id: uid("txn"),
    userId: user.id,
    accountId: account?.id ?? null,
    providerTxnId: null,
    type: input.type,
    categoryId: input.categoryId,
    description,
    amount,
    currency: "IDR",
    occurredAt: iso,
    source: "manual",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    edited: false,
  };
  store.transactions.push(tx);
  if (account) account.balance = (account.balance ?? 0) + (input.type === "income" ? amount : -amount);
  writeStore(store);
  return tx;
}

export function updateTransaction(transactionId: string, input: { categoryId: CategoryId; description: string }): Transaction {
  const store = readStore();
  const { user } = requireContext(store);
  const tx = store.transactions.find((candidate) => candidate.id === transactionId && candidate.userId === user.id);
  if (!tx) throw new Error("Transaksi tidak ditemukan.");
  const category = CATEGORY_MAP[input.categoryId];
  if (!category || category.type !== tx.type) throw new Error("Kategori tidak sesuai dengan tipe transaksi.");
  const description = input.description.trim();
  if (description.length < 2) throw new Error("Deskripsi transaksi minimal 2 karakter.");
  if (description.length > 120) throw new Error("Deskripsi transaksi maksimal 120 karakter.");
  const changes: TransactionAudit["changes"] = [];
  if (tx.categoryId !== input.categoryId) changes.push({ field: "category", from: tx.categoryId, to: input.categoryId });
  if (tx.description !== description) changes.push({ field: "description", from: tx.description, to: description });
  if (changes.length === 0) return tx;
  tx.categoryId = input.categoryId;
  tx.description = description;
  tx.edited = true;
  tx.updatedAt = new Date().toISOString();
  store.audits.push({
    id: uid("aud"),
    transactionId: tx.id,
    userId: user.id,
    changes,
    changedAt: tx.updatedAt,
  });
  writeStore(store);
  return tx;
}

export function listTransactionAudits(transactionId: string): TransactionAudit[] {
  const store = readStore();
  const context = currentContext(store);
  if (!context) return [];
  return store.audits
    .filter((audit) => audit.transactionId === transactionId && audit.userId === context.user.id)
    .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());
}

function buildReport(store: Store, userId: string, key: string, now: Date): Report {
  const [year, monthNumber] = key.split("-").map(Number);
  const { start, end, label } = monthPeriod(now, year, monthNumber - 1);
  const transactions = userTransactions(store, userId);
  const totalBalance = sumConnectedBalance(userAccounts(store, userId));
  return {
    id: uid("rpt"),
    userId,
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    label,
    payload: buildReportPayload(transactions, totalBalance, start, end, now),
    generatedAt: now.toISOString(),
  };
}

function reportsForUser(store: Store, userId: string): Report[] {
  return store.reports
    .filter((report) => report.userId === userId)
    .sort((a, b) => new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime());
}

export function ensureMonthlyReports(): Report[] {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date();
  const keys = new Set<string>();
  for (const tx of userTransactions(store, user.id)) keys.add(monthKey(tx.occurredAt));
  let changed = false;
  for (const key of keys) {
    const exists = store.reports.some((report) => report.userId === user.id && monthKey(report.periodStart) === key);
    if (!exists) {
      store.reports.push(buildReport(store, user.id, key, now));
      changed = true;
    }
  }
  if (changed) writeStore(store);
  return reportsForUser(store, user.id);
}

export function refreshReport(reportId: string): Report {
  const store = readStore();
  const { user } = requireContext(store);
  const report = store.reports.find((candidate) => candidate.id === reportId && candidate.userId === user.id);
  if (!report) throw new Error("Laporan tidak ditemukan.");
  const key = monthKey(report.periodStart);
  const [year, monthNumber] = key.split("-").map(Number);
  const now = new Date();
  const { start, end, label } = monthPeriod(now, year, monthNumber - 1);
  const transactions = userTransactions(store, user.id);
  const totalBalance = sumConnectedBalance(userAccounts(store, user.id));
  report.periodStart = start.toISOString();
  report.periodEnd = end.toISOString();
  report.label = label;
  report.payload = buildReportPayload(transactions, totalBalance, start, end, now);
  report.generatedAt = now.toISOString();
  writeStore(store);
  return report;
}

export function reseedDemoData(): void {
  const store = readStore();
  const { user } = requireContext(store);
  store.accounts = store.accounts.filter((account) => account.userId !== user.id);
  store.transactions = store.transactions.filter((tx) => tx.userId !== user.id);
  store.syncLogs = store.syncLogs.filter((log) => log.userId !== user.id);
  store.audits = store.audits.filter((audit) => audit.userId !== user.id);
  store.reports = store.reports.filter((report) => report.userId !== user.id);
  store.seededUserIds = store.seededUserIds.filter((id) => id !== user.id);
  seedDemoFinance(store, user.id);
  writeStore(store);
}

function monthDate(now: Date, offsetMonths: number, day: number, hour = 10, minute = 0, seq = 0): Date {
  const year = now.getFullYear();
  const month = now.getMonth() - offsetMonths;
  const first = new Date(year, month, 1, 0, 1, 0, 0);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const date = new Date(year, month, Math.min(day, lastDay), hour, minute, 0, 0);
  if (offsetMonths === 0 && date.getTime() > now.getTime() - (seq + 1) * 60_000) {
    const fallback = new Date(Math.min(now.getTime() - (seq + 1) * 60_000, now.getTime() - 1_000));
    return fallback.getTime() >= first.getTime() ? fallback : first;
  }
  return date;
}

function seedDemoFinance(store: Store, userId: string): void {
  const now = new Date();
  const connectedAt = new Date(now.getTime() - 400 * DAY_MS).toISOString();
  const bca: Account = {
    id: uid("acc"),
    userId,
    provider: "bca",
    providerRef: "•••• 4821",
    displayName: "BCA Tabungan Utama",
    accountType: "bank",
    status: "connected",
    balance: 9_850_000,
    currency: "IDR",
    lastSyncedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
    connectedAt,
  };
  const gopay: Account = {
    id: uid("acc"),
    userId,
    provider: "gopay",
    providerRef: "•••• 0812",
    displayName: "GoPay Harian",
    accountType: "ewallet",
    status: "connected",
    balance: 2_150_000,
    currency: "IDR",
    lastSyncedAt: new Date(now.getTime() - 2 * 3_600_000).toISOString(),
    connectedAt,
  };
  const mandiri: Account = {
    id: uid("acc"),
    userId,
    provider: "mandiri",
    providerRef: "•••• 7730",
    displayName: "Mandiri Payroll",
    accountType: "bank",
    status: "connected",
    balance: 750_000,
    currency: "IDR",
    lastSyncedAt: new Date(now.getTime() - 26 * 3_600_000).toISOString(),
    connectedAt,
  };
  const accounts = [bca, gopay, mandiri];
  store.accounts.push(...accounts);

  let seq = 0;
  const pushTx = (account: Account, type: TxType, categoryId: CategoryId, description: string, amount: number, offsetMonths: number, day: number, hour = 10, minute = 0) => {
    const occurred = monthDate(now, offsetMonths, day, hour, minute, seq);
    seq += 1;
    const iso = occurred.toISOString();
    store.transactions.push({
      id: uid("txn"),
      userId,
      accountId: account.id,
      providerTxnId: `seed_${account.id}_${seq}`,
      type,
      categoryId,
      description,
      amount,
      currency: "IDR",
      occurredAt: iso,
      source: "provider",
      createdAt: iso,
      updatedAt: iso,
      edited: false,
    });
  };

  // Bulan berjalan: total pemasukan Rp8.500.000, pengeluaran Rp6.250.000,
  // kategori 32% / 28% / 20% / 20% mengikuti contoh pada FSD.
  pushTx(bca, "income", "salary", "Gaji bulanan", 8_500_000, 0, 1, 8, 0);
  pushTx(gopay, "expense", "transport", "Tiket KRL bulanan", 350_000, 0, 2, 7, 30);
  pushTx(bca, "expense", "food", "Superindo", 685_000, 0, 3, 18, 15);
  pushTx(bca, "expense", "shopping", "Tokopedia", 450_000, 0, 4, 20, 10);
  pushTx(gopay, "expense", "food", "Kopi Kenangan", 48_000, 0, 5, 9, 40);
  pushTx(gopay, "expense", "transport", "GoPay Transport", 35_000, 0, 6, 8, 20);
  pushTx(mandiri, "expense", "others", "Tagihan listrik PLN", 550_000, 0, 7, 11, 0);
  pushTx(gopay, "expense", "food", "Makan siang tim", 267_000, 0, 8, 12, 30);
  pushTx(bca, "expense", "transport", "Bensin Pertamina", 565_000, 0, 9, 16, 45);
  pushTx(bca, "expense", "others", "Asuransi kesehatan", 400_000, 0, 10, 10, 15);
  pushTx(bca, "expense", "shopping", "Uniqlo", 400_000, 0, 11, 15, 20);
  pushTx(gopay, "expense", "food", "GoFood akhir pekan", 500_000, 0, 12, 19, 10);
  pushTx(bca, "expense", "transport", "Tol & parkir", 300_000, 0, 13, 8, 50);
  pushTx(mandiri, "expense", "others", "Internet rumah", 300_000, 0, 14, 9, 5);
  pushTx(bca, "expense", "food", "Katering kantor", 500_000, 0, 15, 12, 0);
  pushTx(gopay, "expense", "shopping", "Shopee", 400_000, 0, 16, 21, 15);
  pushTx(bca, "expense", "transport", "Taksi bandara", 500_000, 0, 18, 6, 45);

  // Bulan lalu: pemasukan 7.850.000 (+8,3%) dan pengeluaran 6.585.000 (-5,1%).
  pushTx(bca, "income", "salary", "Gaji bulanan", 7_850_000, 1, 1, 8, 0);
  pushTx(gopay, "expense", "transport", "Tiket KRL bulanan", 350_000, 1, 2, 7, 30);
  pushTx(bca, "expense", "food", "Superindo", 1_250_000, 1, 3, 18, 0);
  pushTx(bca, "expense", "shopping", "Tokopedia", 950_000, 1, 4, 20, 0);
  pushTx(mandiri, "expense", "others", "Tagihan listrik & internet", 785_000, 1, 7, 11, 0);
  pushTx(bca, "expense", "transport", "Bensin & tol", 1_050_000, 1, 9, 16, 0);
  pushTx(bca, "expense", "others", "Asuransi kesehatan", 1_000_000, 1, 10, 10, 0);
  pushTx(gopay, "expense", "food", "GoFood bulanan", 350_000, 1, 12, 19, 0);
  pushTx(gopay, "expense", "shopping", "Shopee", 850_000, 1, 16, 21, 0);

  // Riwayat 10 bulan sebelumnya untuk tren saldo dan analitik periode panjang.
  const history: Array<[number, number, number]> = [
    [2, 7_400_000, 7_050_000],
    [3, 8_100_000, 7_300_000],
    [4, 7_600_000, 7_450_000],
    [5, 7_500_000, 7_200_000],
    [6, 7_900_000, 7_650_000],
    [7, 7_450_000, 7_500_000],
    [8, 7_700_000, 7_100_000],
    [9, 7_350_000, 7_150_000],
    [10, 7_800_000, 7_400_000],
    [11, 7_550_000, 7_250_000],
  ];
  for (const [offset, income, expense] of history) {
    pushTx(bca, "income", "salary", "Gaji bulanan", income, offset, 1, 8, 0);
    const food = Math.round((expense * 0.27) / 1000) * 1000;
    const transport = Math.round((expense * 0.22) / 1000) * 1000;
    const shopping = Math.round((expense * 0.24) / 1000) * 1000;
    const others = expense - food - transport - shopping;
    pushTx(bca, "expense", "food", "Belanja dapur & makan", food, offset, 5, 10, 0);
    pushTx(gopay, "expense", "transport", "Transport & mobilitas", transport, offset, 9, 8, 0);
    pushTx(bca, "expense", "shopping", "Belanja online", shopping, offset, 14, 20, 0);
    pushTx(mandiri, "expense", "others", "Tagihan & lainnya", others, offset, 19, 11, 0);
  }

  for (const account of accounts) {
    const count = store.transactions.filter((tx) => tx.userId === userId && tx.accountId === account.id && tx.providerTxnId).length;
    const initialStart = new Date(new Date(account.connectedAt).getTime() + 60_000);
    store.syncLogs.push({
      id: uid("sync"),
      userId,
      accountId: account.id,
      startedAt: initialStart.toISOString(),
      finishedAt: new Date(initialStart.getTime() + 42_000).toISOString(),
      status: "success",
      recordsReceived: count,
      recordsImported: count,
      recordsSkipped: 0,
      errorMessage: null,
    });
    const last = new Date(account.lastSyncedAt ?? now.toISOString());
    store.syncLogs.push({
      id: uid("sync"),
      userId,
      accountId: account.id,
      startedAt: new Date(last.getTime() - 25_000).toISOString(),
      finishedAt: last.toISOString(),
      status: "success",
      recordsReceived: count,
      recordsImported: 0,
      recordsSkipped: count,
      errorMessage: null,
    });
  }
  if (!store.seededUserIds.includes(userId)) store.seededUserIds.push(userId);
}
