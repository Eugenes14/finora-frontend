import {
  CATEGORY_MAP,
  GOAL_ICON_IDS,
  PROVIDER_MAP,
  TIMEZONE_OPTIONS,
  advanceDueDate,
  buildReportPayload,
  budgetUsage,
  currentMonthWindow,
  dateInputValue,
  formatDateLong,
  formatDateShort,
  formatIDR,
  formatPercent,
  formatSignedIDR,
  monthKey,
  monthPeriod,
  parseDateInput,
  setDisplayTimezone,
  sumConnectedBalance,
  totalsInRange,
  type Account,
  type AccountType,
  type AppNotification,
  type BillFrequency,
  type BillPayment,
  type BillStatus,
  type Budget,
  type BudgetStatus,
  type CategoryId,
  type GoalIcon,
  type GoalStatus,
  type ProviderId,
  type RecurringBill,
  type Report,
  type SavingsGoal,
  type SummaryFrequency,
  type SyncLog,
  type ThemePreference,
  type Transaction,
  type TransactionAudit,
  type TxType,
  type UserPreferences,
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
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  billPayments: BillPayment[];
  notifications: AppNotification[];
  preferences: UserPreferences[];
  seededUserIds: string[];
  planningSeededUserIds: string[];
  demoSeeded: boolean;
};

const STORE_KEY = "finora-demo-store";
const DAY_MS = 86_400_000;

export const DEMO_ACCOUNT = { email: "dev@developer.com", password: "developer" } as const;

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
    budgets: [],
    goals: [],
    bills: [],
    billPayments: [],
    notifications: [],
    preferences: [],
    seededUserIds: [],
    planningSeededUserIds: [],
    demoSeeded: false,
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
        budgets: parsed.budgets ?? [],
        goals: parsed.goals ?? [],
        bills: parsed.bills ?? [],
        billPayments: parsed.billPayments ?? [],
        notifications: parsed.notifications ?? [],
        preferences: parsed.preferences ?? [],
        seededUserIds: parsed.seededUserIds ?? [],
        planningSeededUserIds: parsed.planningSeededUserIds ?? [],
        demoSeeded: parsed.demoSeeded ?? false,
      };
    }
  } catch {
    store = emptyStore();
  }
  let dirty = false;
  if (!store.demoSeeded) {
    if (!store.users.some((user) => user.email === DEMO_ACCOUNT.email)) {
      const demoUser: StoredUser = {
        id: "usr_dev",
        displayName: "Developer",
        email: DEMO_ACCOUNT.email,
        password: DEMO_ACCOUNT.password,
        createdAt: new Date(2026, 0, 5, 9, 0, 0).toISOString(),
      };
      store.users.push(demoUser);
      seedDemoFinance(store, demoUser.id);
    }
    store.demoSeeded = true;
    dirty = true;
  }
  for (const user of store.users) {
    if (!store.seededUserIds.includes(user.id)) {
      seedDemoFinance(store, user.id);
      dirty = true;
    }
    if (!store.planningSeededUserIds.includes(user.id)) {
      seedPlanningData(store, user.id);
      dirty = true;
    }
    if (!store.preferences.some((pref) => pref.userId === user.id)) {
      ensurePreferences(store, user.id);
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
  seedPlanningData(store, user.id);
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

export type FinanceSnapshot = {
  user: User;
  accounts: Account[];
  transactions: Transaction[];
  syncLogs: SyncLog[];
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  billPayments: BillPayment[];
  notifications: AppNotification[];
  preferences: UserPreferences;
};

export function loadFinanceSnapshot(): FinanceSnapshot | null {
  const store = readStore();
  const context = currentContext(store);
  if (!context) return null;
  const preferences = ensurePreferences(store, context.user.id);
  if (evaluateNotifications(store, context.user.id, new Date())) writeStore(store);
  setDisplayTimezone(preferences.timezone);
  return {
    user: publicUser(context.user),
    accounts: userAccounts(store, context.user.id),
    transactions: userTransactions(store, context.user.id),
    syncLogs: store.syncLogs
      .filter((log) => log.userId === context.user.id)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()),
    budgets: store.budgets.filter((budget) => budget.userId === context.user.id),
    goals: store.goals.filter((goal) => goal.userId === context.user.id),
    bills: store.bills.filter((bill) => bill.userId === context.user.id),
    billPayments: store.billPayments
      .filter((payment) => payment.userId === context.user.id)
      .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()),
    notifications: store.notifications
      .filter((notification) => notification.userId === context.user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    preferences,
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

type ManualTransactionInput = {
  type: TxType;
  amount: number;
  categoryId: CategoryId;
  description: string;
  occurredAt: Date;
  accountId: string | null;
  counterAccountId?: string | null;
};

function createManualTxInStore(store: Store, userId: string, input: ManualTransactionInput, now: Date): Transaction {
  const amount = input.amount;
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) throw new Error("Nominal harus berupa angka bulat lebih dari 0.");
  const description = input.description.trim();
  if (description.length < 2) throw new Error("Deskripsi transaksi minimal 2 karakter.");
  if (description.length > 120) throw new Error("Deskripsi transaksi maksimal 120 karakter.");
  const occurred = input.occurredAt;
  if (Number.isNaN(occurred.getTime())) throw new Error("Tanggal transaksi tidak valid.");
  if (occurred.getTime() > now.getTime() + 60_000) throw new Error("Tanggal transaksi tidak boleh di masa depan.");

  const isTransfer = input.type === "transfer";
  let account: Account | null = null;
  let counterAccount: Account | null = null;
  if (isTransfer) {
    if (!input.accountId || !input.counterAccountId) throw new Error("Transfer internal memerlukan akun sumber dan akun tujuan.");
    account = findUserAccount(store, userId, input.accountId);
    counterAccount = findUserAccount(store, userId, input.counterAccountId);
    if (account.id === counterAccount.id) throw new Error("Akun sumber dan tujuan tidak boleh sama.");
    if (account.status !== "connected" || counterAccount.status !== "connected") throw new Error("Hanya akun terhubung yang dapat dipakai untuk transfer.");
  } else {
    const category = CATEGORY_MAP[input.categoryId];
    if (!category || category.type !== input.type) throw new Error("Kategori tidak sesuai dengan tipe transaksi.");
    if (input.accountId) {
      account = findUserAccount(store, userId, input.accountId);
      if (account.status !== "connected") throw new Error("Hanya akun terhubung yang dapat dipilih.");
    }
  }

  const iso = occurred.toISOString();
  const tx: Transaction = {
    id: uid("txn"),
    userId,
    accountId: account?.id ?? null,
    counterAccountId: counterAccount?.id ?? null,
    providerTxnId: null,
    type: input.type,
    categoryId: isTransfer ? "transfer" : input.categoryId,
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
  if (isTransfer && account && counterAccount) {
    account.balance = (account.balance ?? 0) - amount;
    counterAccount.balance = (counterAccount.balance ?? 0) + amount;
  } else if (account) {
    account.balance = (account.balance ?? 0) + (input.type === "income" ? amount : -amount);
  }
  return tx;
}

export function addManualTransaction(input: ManualTransactionInput): Transaction {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date();
  const tx = createManualTxInStore(store, user.id, input, now);
  evaluateNotifications(store, user.id, now);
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
  evaluateNotifications(store, user.id, new Date());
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
  store.budgets = store.budgets.filter((budget) => budget.userId !== user.id);
  store.goals = store.goals.filter((goal) => goal.userId !== user.id);
  store.bills = store.bills.filter((bill) => bill.userId !== user.id);
  store.billPayments = store.billPayments.filter((payment) => payment.userId !== user.id);
  store.notifications = store.notifications.filter((notification) => notification.userId !== user.id);
  store.seededUserIds = store.seededUserIds.filter((id) => id !== user.id);
  store.planningSeededUserIds = store.planningSeededUserIds.filter((id) => id !== user.id);
  seedDemoFinance(store, user.id);
  seedPlanningData(store, user.id);
  writeStore(store);
}

function defaultPreferences(userId: string): UserPreferences {
  return {
    userId,
    currency: "IDR",
    timezone: "Asia/Jakarta",
    theme: "light",
    notifyBudget: true,
    notifyBills: true,
    notifyGoals: true,
    notifySync: true,
    summaryFrequency: "off",
    billReminderDays: 3,
    lastCloudSyncAt: null,
  };
}

function ensurePreferences(store: Store, userId: string): UserPreferences {
  const existing = store.preferences.find((pref) => pref.userId === userId);
  if (existing) {
    const merged = { ...defaultPreferences(userId), ...existing, userId };
    const index = store.preferences.indexOf(existing);
    store.preferences[index] = merged;
    return merged;
  }
  const created = defaultPreferences(userId);
  store.preferences.push(created);
  return created;
}

export function updatePreferences(input: Partial<Pick<UserPreferences, "timezone" | "theme" | "notifyBudget" | "notifyBills" | "notifyGoals" | "notifySync" | "summaryFrequency" | "billReminderDays">>): UserPreferences {
  const store = readStore();
  const { user } = requireContext(store);
  const pref = ensurePreferences(store, user.id);
  if (input.timezone !== undefined) {
    if (!TIMEZONE_OPTIONS.some((option) => option.value === input.timezone)) throw new Error("Zona waktu tidak valid.");
    pref.timezone = input.timezone;
  }
  if (input.theme !== undefined) {
    if (input.theme !== "light" && input.theme !== "dark") throw new Error("Tema tidak valid.");
    pref.theme = input.theme as ThemePreference;
  }
  if (input.notifyBudget !== undefined) pref.notifyBudget = Boolean(input.notifyBudget);
  if (input.notifyBills !== undefined) pref.notifyBills = Boolean(input.notifyBills);
  if (input.notifyGoals !== undefined) pref.notifyGoals = Boolean(input.notifyGoals);
  if (input.notifySync !== undefined) pref.notifySync = Boolean(input.notifySync);
  if (input.summaryFrequency !== undefined) {
    const allowed: SummaryFrequency[] = ["off", "daily", "weekly", "monthly"];
    if (!allowed.includes(input.summaryFrequency)) throw new Error("Frekuensi ringkasan tidak valid.");
    pref.summaryFrequency = input.summaryFrequency;
  }
  if (input.billReminderDays !== undefined) {
    const days = Number(input.billReminderDays);
    if (!Number.isInteger(days) || days < 1 || days > 14) throw new Error("Pengingat tagihan harus 1–14 hari sebelum jatuh tempo.");
    pref.billReminderDays = days;
  }
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  setDisplayTimezone(pref.timezone);
  return pref;
}

export function syncCloudNow(): string {
  const store = readStore();
  const { user } = requireContext(store);
  const pref = ensurePreferences(store, user.id);
  const now = new Date().toISOString();
  pref.lastCloudSyncAt = now;
  writeStore(store);
  return now;
}

export function markNotificationRead(notificationId: string): void {
  const store = readStore();
  const { user } = requireContext(store);
  const notification = store.notifications.find((item) => item.id === notificationId && item.userId === user.id);
  if (!notification || notification.readAt) return;
  notification.readAt = new Date().toISOString();
  writeStore(store);
}

export function markAllNotificationsRead(): void {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date().toISOString();
  let changed = false;
  for (const notification of store.notifications) {
    if (notification.userId === user.id && !notification.readAt) {
      notification.readAt = now;
      changed = true;
    }
  }
  if (changed) writeStore(store);
}

export function exportUserData(): string {
  const store = readStore();
  const { user } = requireContext(store);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: publicUser(user),
      preferences: ensurePreferences(store, user.id),
      accounts: userAccounts(store, user.id),
      transactions: userTransactions(store, user.id),
      budgets: store.budgets.filter((budget) => budget.userId === user.id),
      goals: store.goals.filter((goal) => goal.userId === user.id),
      bills: store.bills.filter((bill) => bill.userId === user.id),
      billPayments: store.billPayments.filter((payment) => payment.userId === user.id),
      notifications: store.notifications.filter((notification) => notification.userId === user.id),
      reports: store.reports.filter((report) => report.userId === user.id),
      transactionAudits: store.audits.filter((audit) => audit.userId === user.id),
      securityActivity: store.events.filter((event) => event.userId === user.id),
    },
    null,
    2,
  );
}

export function deleteUserAccount(): void {
  const store = readStore();
  const { user, session } = requireContext(store);
  const id = user.id;
  store.accounts = store.accounts.filter((account) => account.userId !== id);
  store.transactions = store.transactions.filter((tx) => tx.userId !== id);
  store.syncLogs = store.syncLogs.filter((log) => log.userId !== id);
  store.audits = store.audits.filter((audit) => audit.userId !== id);
  store.reports = store.reports.filter((report) => report.userId !== id);
  store.budgets = store.budgets.filter((budget) => budget.userId !== id);
  store.goals = store.goals.filter((goal) => goal.userId !== id);
  store.bills = store.bills.filter((bill) => bill.userId !== id);
  store.billPayments = store.billPayments.filter((payment) => payment.userId !== id);
  store.notifications = store.notifications.filter((notification) => notification.userId !== id);
  store.preferences = store.preferences.filter((pref) => pref.userId !== id);
  store.events = store.events.filter((event) => event.userId !== id);
  store.sessions = store.sessions.filter((item) => item.userId !== id);
  store.seededUserIds = store.seededUserIds.filter((item) => item !== id);
  store.planningSeededUserIds = store.planningSeededUserIds.filter((item) => item !== id);
  store.users = store.users.filter((item) => item.id !== id);
  if (store.currentSessionId === session.id) store.currentSessionId = null;
  writeStore(store);
}

function monthBounds(year: number, monthIndex: number): { start: string; end: string; key: string } {
  const start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString(), key: monthKey(start) };
}

function parseMonthInput(month: string): { year: number; monthIndex: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error("Periode anggaran tidak valid.");
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) throw new Error("Periode anggaran tidak valid.");
  return { year, monthIndex: monthNumber - 1 };
}

function validateBudgetInput(input: { name: string; categoryId: CategoryId | null; amountLimit: number; month: string }) {
  const name = input.name.trim();
  if (name.length < 1) throw new Error("Nama anggaran wajib diisi.");
  if (name.length > 60) throw new Error("Nama anggaran maksimal 60 karakter.");
  if (!Number.isInteger(input.amountLimit) || input.amountLimit <= 0) throw new Error("Batas anggaran harus angka bulat lebih dari 0.");
  if (input.categoryId !== null) {
    const meta = CATEGORY_MAP[input.categoryId];
    if (!meta || meta.type !== "expense") throw new Error("Kategori anggaran harus kategori pengeluaran.");
  }
  const { year, monthIndex } = parseMonthInput(input.month);
  const bounds = monthBounds(year, monthIndex);
  return { name, categoryId: input.categoryId, amountLimit: input.amountLimit, month: input.month, periodStart: bounds.start, periodEnd: bounds.end };
}

export function createBudget(input: { name: string; categoryId: CategoryId | null; amountLimit: number; month: string }): Budget {
  const store = readStore();
  const { user } = requireContext(store);
  const fields = validateBudgetInput(input);
  const duplicate = store.budgets.some(
    (budget) => budget.userId === user.id && monthKey(budget.periodStart) === fields.month && (budget.categoryId ?? null) === (fields.categoryId ?? null),
  );
  if (duplicate) throw new Error("Anggaran untuk kategori dan periode yang sama sudah ada.");
  const now = new Date().toISOString();
  const budget: Budget = {
    id: uid("bdg"),
    userId: user.id,
    name: fields.name,
    categoryId: fields.categoryId,
    amountLimit: fields.amountLimit,
    periodStart: fields.periodStart,
    periodEnd: fields.periodEnd,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
  store.budgets.push(budget);
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return budget;
}

export function updateBudget(budgetId: string, input: { name: string; categoryId: CategoryId | null; amountLimit: number; month: string }): Budget {
  const store = readStore();
  const { user } = requireContext(store);
  const budget = store.budgets.find((item) => item.id === budgetId && item.userId === user.id);
  if (!budget) throw new Error("Anggaran tidak ditemukan.");
  const fields = validateBudgetInput(input);
  const duplicate = store.budgets.some(
    (item) =>
      item.userId === user.id &&
      item.id !== budget.id &&
      monthKey(item.periodStart) === fields.month &&
      (item.categoryId ?? null) === (fields.categoryId ?? null),
  );
  if (duplicate) throw new Error("Anggaran untuk kategori dan periode yang sama sudah ada.");
  budget.name = fields.name;
  budget.categoryId = fields.categoryId;
  budget.amountLimit = fields.amountLimit;
  budget.periodStart = fields.periodStart;
  budget.periodEnd = fields.periodEnd;
  budget.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return budget;
}

export function setBudgetStatus(budgetId: string, status: BudgetStatus): Budget {
  const store = readStore();
  const { user } = requireContext(store);
  const budget = store.budgets.find((item) => item.id === budgetId && item.userId === user.id);
  if (!budget) throw new Error("Anggaran tidak ditemukan.");
  budget.status = status;
  budget.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return budget;
}

function validateGoalInput(input: { name: string; targetAmount: number; targetDate: string | null; icon: GoalIcon }, now: Date, existingTargetDate?: string | null) {
  const name = input.name.trim();
  if (name.length < 1) throw new Error("Nama target wajib diisi.");
  if (name.length > 60) throw new Error("Nama target maksimal 60 karakter.");
  if (!Number.isInteger(input.targetAmount) || input.targetAmount <= 0) throw new Error("Nominal target harus angka bulat lebih dari 0.");
  if (!GOAL_ICON_IDS.includes(input.icon)) throw new Error("Ikon target tidak valid.");
  let targetDate: string | null = null;
  if (input.targetDate) {
    const sameAsExisting = existingTargetDate && dateInputValue(existingTargetDate) === input.targetDate;
    if (sameAsExisting && existingTargetDate) {
      targetDate = existingTargetDate;
    } else {
      const parsed = parseDateInput(input.targetDate);
      if (!parsed) throw new Error("Tanggal target tidak valid.");
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      if (parsed.getTime() < todayStart) throw new Error("Tanggal target tidak boleh lebih awal dari hari ini.");
      targetDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0).toISOString();
    }
  }
  return { name, targetAmount: input.targetAmount, targetDate, icon: input.icon };
}

export function createGoal(input: { name: string; targetAmount: number; targetDate: string | null; icon: GoalIcon }): SavingsGoal {
  const store = readStore();
  const { user } = requireContext(store);
  const now = new Date();
  const fields = validateGoalInput(input, now);
  const iso = now.toISOString();
  const goal: SavingsGoal = {
    id: uid("goal"),
    userId: user.id,
    name: fields.name,
    targetAmount: fields.targetAmount,
    currentAmount: 0,
    targetDate: fields.targetDate,
    icon: fields.icon,
    status: "active",
    createdAt: iso,
    updatedAt: iso,
  };
  store.goals.push(goal);
  evaluateNotifications(store, user.id, now);
  writeStore(store);
  return goal;
}

export function updateGoal(goalId: string, input: { name: string; targetAmount: number; targetDate: string | null; icon: GoalIcon }): SavingsGoal {
  const store = readStore();
  const { user } = requireContext(store);
  const goal = store.goals.find((item) => item.id === goalId && item.userId === user.id);
  if (!goal) throw new Error("Target tidak ditemukan.");
  const now = new Date();
  const fields = validateGoalInput(input, now, goal.targetDate);
  goal.name = fields.name;
  goal.targetAmount = fields.targetAmount;
  goal.targetDate = fields.targetDate;
  goal.icon = fields.icon;
  goal.updatedAt = now.toISOString();
  evaluateNotifications(store, user.id, now);
  writeStore(store);
  return goal;
}

export function addGoalProgress(goalId: string, amount: number): SavingsGoal {
  const store = readStore();
  const { user } = requireContext(store);
  const goal = store.goals.find((item) => item.id === goalId && item.userId === user.id);
  if (!goal) throw new Error("Target tidak ditemukan.");
  if (goal.status !== "active") throw new Error("Progres hanya dapat ditambah untuk target yang masih aktif.");
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Nominal tabungan harus angka bulat lebih dari 0.");
  const now = new Date();
  goal.currentAmount += amount;
  goal.updatedAt = now.toISOString();
  evaluateNotifications(store, user.id, now);
  writeStore(store);
  return goal;
}

export function setGoalStatus(goalId: string, status: GoalStatus): SavingsGoal {
  const store = readStore();
  const { user } = requireContext(store);
  const goal = store.goals.find((item) => item.id === goalId && item.userId === user.id);
  if (!goal) throw new Error("Target tidak ditemukan.");
  if (status !== "active" && status !== "achieved" && status !== "cancelled") throw new Error("Status target tidak valid.");
  goal.status = status;
  goal.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return goal;
}

function normalizeBillInput(
  store: Store,
  userId: string,
  input: { name: string; amount: number; categoryId: CategoryId; frequency: BillFrequency; nextDueAt: string; accountId: string | null; reminderEnabled: boolean },
) {
  const name = input.name.trim();
  if (name.length < 1) throw new Error("Nama tagihan wajib diisi.");
  if (name.length > 60) throw new Error("Nama tagihan maksimal 60 karakter.");
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Nominal tagihan harus angka bulat lebih dari 0.");
  const category = CATEGORY_MAP[input.categoryId];
  if (!category || category.type !== "expense") throw new Error("Kategori tagihan harus kategori pengeluaran.");
  if (!["weekly", "monthly", "yearly"].includes(input.frequency)) throw new Error("Frekuensi tagihan tidak valid.");
  let due: Date;
  const parsedDate = parseDateInput(input.nextDueAt);
  if (parsedDate) {
    due = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate(), 9, 0, 0);
  } else {
    const parsedIso = new Date(input.nextDueAt);
    if (Number.isNaN(parsedIso.getTime())) throw new Error("Tanggal jatuh tempo tidak valid.");
    due = parsedIso;
  }
  if (input.accountId) {
    const account = findUserAccount(store, userId, input.accountId);
    if (account.status !== "connected") throw new Error("Akun pembayaran harus akun terhubung.");
  }
  return { name, amount: input.amount, categoryId: input.categoryId, frequency: input.frequency, nextDueAt: due.toISOString(), accountId: input.accountId, reminderEnabled: Boolean(input.reminderEnabled) };
}

export function createBill(input: { name: string; amount: number; categoryId: CategoryId; frequency: BillFrequency; nextDueAt: string; accountId: string | null; reminderEnabled: boolean }): RecurringBill {
  const store = readStore();
  const { user } = requireContext(store);
  const fields = normalizeBillInput(store, user.id, input);
  const now = new Date();
  const iso = now.toISOString();
  const bill: RecurringBill = {
    id: uid("bill"),
    userId: user.id,
    ...fields,
    status: "active",
    createdAt: iso,
    updatedAt: iso,
  };
  store.bills.push(bill);
  evaluateNotifications(store, user.id, now);
  writeStore(store);
  return bill;
}

export function updateBill(
  billId: string,
  input: { name: string; amount: number; categoryId: CategoryId; frequency: BillFrequency; nextDueAt: string; accountId: string | null; reminderEnabled: boolean },
): RecurringBill {
  const store = readStore();
  const { user } = requireContext(store);
  const bill = store.bills.find((item) => item.id === billId && item.userId === user.id);
  if (!bill) throw new Error("Tagihan tidak ditemukan.");
  const fields = normalizeBillInput(store, user.id, input);
  Object.assign(bill, fields);
  bill.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return bill;
}

export function markBillPaid(billId: string, input: { paidOn: string; createTransaction: boolean; accountId: string | null }): { bill: RecurringBill; payment: BillPayment; transaction: Transaction | null } {
  const store = readStore();
  const { user } = requireContext(store);
  const bill = store.bills.find((item) => item.id === billId && item.userId === user.id);
  if (!bill) throw new Error("Tagihan tidak ditemukan.");
  if (bill.status !== "active") throw new Error("Tagihan nonaktif atau diarsipkan tidak dapat ditandai dibayar.");
  const now = new Date();
  const todayKey = dateInputValue(now);
  const parsedPaid = parseDateInput(input.paidOn);
  if (!parsedPaid) throw new Error("Tanggal pembayaran tidak valid.");
  if (input.paidOn > todayKey) throw new Error("Tanggal pembayaran tidak boleh di masa depan.");
  const paidDate = input.paidOn === todayKey ? now : new Date(parsedPaid.getFullYear(), parsedPaid.getMonth(), parsedPaid.getDate(), 12, 0, 0);
  let transaction: Transaction | null = null;
  if (input.createTransaction) {
    transaction = createManualTxInStore(
      store,
      user.id,
      {
        type: "expense",
        amount: bill.amount,
        categoryId: bill.categoryId,
        description: `Tagihan ${bill.name}`,
        occurredAt: paidDate,
        accountId: input.accountId ?? bill.accountId ?? null,
        counterAccountId: null,
      },
      now,
    );
  }
  const payment: BillPayment = {
    id: uid("pay"),
    userId: user.id,
    billId: bill.id,
    amount: bill.amount,
    paidAt: paidDate.toISOString(),
    transactionId: transaction?.id ?? null,
  };
  store.billPayments.push(payment);
  bill.nextDueAt = advanceDueDate(bill.nextDueAt, bill.frequency);
  bill.updatedAt = now.toISOString();
  evaluateNotifications(store, user.id, now);
  writeStore(store);
  return { bill, payment, transaction };
}

export function skipBillPeriod(billId: string): RecurringBill {
  const store = readStore();
  const { user } = requireContext(store);
  const bill = store.bills.find((item) => item.id === billId && item.userId === user.id);
  if (!bill) throw new Error("Tagihan tidak ditemukan.");
  if (bill.status !== "active") throw new Error("Hanya tagihan aktif yang dapat dilewati periodenya.");
  bill.nextDueAt = advanceDueDate(bill.nextDueAt, bill.frequency);
  bill.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return bill;
}

export function setBillStatus(billId: string, status: BillStatus): RecurringBill {
  const store = readStore();
  const { user } = requireContext(store);
  const bill = store.bills.find((item) => item.id === billId && item.userId === user.id);
  if (!bill) throw new Error("Tagihan tidak ditemukan.");
  if (status !== "active" && status !== "inactive" && status !== "archived") throw new Error("Status tagihan tidak valid.");
  bill.status = status;
  bill.updatedAt = new Date().toISOString();
  evaluateNotifications(store, user.id, new Date());
  writeStore(store);
  return bill;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function evaluateNotifications(store: Store, userId: string, now: Date): boolean {
  const pref = ensurePreferences(store, userId);
  const existing = new Set(store.notifications.filter((item) => item.userId === userId).map((item) => item.dedupeKey));
  let changed = false;
  const createdAt = now.toISOString();
  const push = (item: { type: AppNotification["type"]; title: string; body: string; href: string | null; dedupeKey: string }) => {
    if (existing.has(item.dedupeKey)) return;
    existing.add(item.dedupeKey);
    store.notifications.push({ ...item, id: uid("ntf"), userId, readAt: null, createdAt });
    changed = true;
  };
  const transactions = userTransactions(store, userId);

  if (pref.notifyBudget) {
    for (const budget of store.budgets.filter((item) => item.userId === userId && item.status === "active")) {
      if (new Date(budget.periodEnd).getTime() < now.getTime() - 86_400_000) continue;
      const usage = budgetUsage(budget, transactions);
      const period = monthKey(budget.periodStart);
      if (usage.percent >= 100) {
        const excess = usage.spent - budget.amountLimit;
        push({
          type: "budget",
          title: `Anggaran "${budget.name}" terlampaui`,
          body: `Pemakaian ${formatPercent(usage.percent)} (${formatIDR(usage.spent)} dari ${formatIDR(budget.amountLimit)}). Kelebihan ${formatIDR(excess)}.`,
          href: "/budgets",
          dedupeKey: `budget:${budget.id}:${period}:100`,
        });
      } else if (usage.percent >= 80) {
        push({
          type: "budget",
          title: `Anggaran "${budget.name}" hampir penuh`,
          body: `Pemakaian ${formatPercent(usage.percent)} (${formatIDR(usage.spent)} dari ${formatIDR(budget.amountLimit)}). Sisa batas ${formatIDR(Math.max(0, usage.remaining))}.`,
          href: "/budgets",
          dedupeKey: `budget:${budget.id}:${period}:80`,
        });
      }
    }
  }

  if (pref.notifyBills) {
    const todayStart = startOfLocalDay(now).getTime();
    const leadMs = pref.billReminderDays * 86_400_000;
    for (const bill of store.bills.filter((item) => item.userId === userId && item.status === "active" && item.reminderEnabled)) {
      const dueDay = startOfLocalDay(new Date(bill.nextDueAt)).getTime();
      const dueKey = dateInputValue(bill.nextDueAt);
      let title: string;
      let timing: string;
      if (dueDay < todayStart) {
        title = `Tagihan "${bill.name}" lewat jatuh tempo`;
        timing = `sudah jatuh tempo pada ${formatDateLong(bill.nextDueAt)}`;
      } else if (dueDay === todayStart) {
        title = `Tagihan "${bill.name}" jatuh tempo hari ini`;
        timing = `jatuh tempo hari ini, ${formatDateLong(bill.nextDueAt)}`;
      } else if (dueDay <= todayStart + leadMs) {
        const days = Math.round((dueDay - todayStart) / 86_400_000);
        title = `Tagihan "${bill.name}" mendekati jatuh tempo`;
        timing = `jatuh tempo dalam ${days} hari (${formatDateLong(bill.nextDueAt)})`;
      } else {
        continue;
      }
      push({
        type: "bill",
        title,
        body: `Estimasi ${formatIDR(bill.amount)} · ${timing}. Tandai dibayar setelah pembayaran dilakukan.`,
        href: "/bills",
        dedupeKey: `bill:${bill.id}:${dueKey}`,
      });
    }
  }

  if (pref.notifyGoals) {
    for (const goal of store.goals.filter((item) => item.userId === userId && item.status === "active")) {
      const percent = goal.targetAmount > 0 ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100) : 0;
      const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
      for (const milestone of [25, 50, 75, 100]) {
        if (percent < milestone) continue;
        push({
          type: "goal",
          title: milestone === 100 ? `Target "${goal.name}" mencapai 100%` : `Target "${goal.name}" mencapai ${milestone}%`,
          body: `Progres ${formatPercent(percent)} (${formatIDR(goal.currentAmount)} dari ${formatIDR(goal.targetAmount)}). Selisih menuju target ${formatIDR(remaining)}.`,
          href: "/goals",
          dedupeKey: `goal:${goal.id}:${milestone}`,
        });
      }
    }
  }

  if (pref.notifySync) {
    for (const account of userAccounts(store, userId)) {
      if (account.status !== "error" && account.status !== "needs_reauth") continue;
      const isExpired = account.status === "needs_reauth";
      push({
        type: "sync",
        title: isExpired ? `Akun "${account.displayName}" perlu diotorisasi ulang` : `Sinkronisasi akun "${account.displayName}" gagal`,
        body: `${PROVIDER_MAP[account.provider].name} ${isExpired ? "memerlukan otorisasi ulang agar sinkronisasi bisa berjalan lagi" : "tidak merespons saat sinkronisasi terakhir"}. Data terakhir mungkin belum terbaru; buka halaman Akun untuk mencoba lagi.`,
        href: "/accounts",
        dedupeKey: `sync:${account.id}:${account.status}:${account.lastSyncedAt ?? account.connectedAt}`,
      });
    }
  }

  if (pref.summaryFrequency !== "off") {
    let start: Date;
    const end = now;
    let key: string;
    let label: string;
    if (pref.summaryFrequency === "daily") {
      start = startOfLocalDay(now);
      key = `summary:daily:${dateInputValue(now)}`;
      label = `hari ini (${formatDateLong(now)})`;
    } else if (pref.summaryFrequency === "weekly") {
      const dayOffset = (now.getDay() + 6) % 7;
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOffset, 0, 0, 0, 0);
      key = `summary:weekly:${dateInputValue(start)}`;
      label = `minggu ini (${formatDateShort(start)} – ${formatDateShort(now)})`;
    } else {
      start = currentMonthWindow(now).start;
      key = `summary:monthly:${monthKey(now)}`;
      label = `bulan ${formatDateLong(start).replace(/^\d+\s/, "")}`;
    }
    const totals = totalsInRange(transactions, start, end);
    push({
      type: "summary",
      title: `Ringkasan ${pref.summaryFrequency === "daily" ? "harian" : pref.summaryFrequency === "weekly" ? "mingguan" : "bulanan"}`,
      body: `Rekap ${label}: pemasukan ${formatIDR(totals.income)}, pengeluaran ${formatIDR(totals.expense)}, arus kas bersih ${formatSignedIDR(totals.net)}.`,
      href: "/analytics",
      dedupeKey: key,
    });
  }

  return changed;
}

function seedPlanningData(store: Store, userId: string): void {
  const now = new Date();
  const iso = now.toISOString();
  const currentBounds = monthBounds(now.getFullYear(), now.getMonth());
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevBounds = monthBounds(prevDate.getFullYear(), prevDate.getMonth());

  const budgets: Budget[] = [
    { id: uid("bdg"), userId, name: "Belanja harian", categoryId: "food", amountLimit: 2_500_000, periodStart: currentBounds.start, periodEnd: currentBounds.end, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Transportasi", categoryId: "transport", amountLimit: 2_000_000, periodStart: currentBounds.start, periodEnd: currentBounds.end, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Belanja online", categoryId: "shopping", amountLimit: 1_500_000, periodStart: currentBounds.start, periodEnd: currentBounds.end, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Anggaran bulanan", categoryId: null, amountLimit: 6_000_000, periodStart: currentBounds.start, periodEnd: currentBounds.end, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Anggaran bulanan", categoryId: null, amountLimit: 6_500_000, periodStart: prevBounds.start, periodEnd: prevBounds.end, status: "inactive", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Belanja harian", categoryId: "food", amountLimit: 2_000_000, periodStart: prevBounds.start, periodEnd: prevBounds.end, status: "inactive", createdAt: iso, updatedAt: iso },
    { id: uid("bdg"), userId, name: "Belanja online", categoryId: "shopping", amountLimit: 2_000_000, periodStart: prevBounds.start, periodEnd: prevBounds.end, status: "inactive", createdAt: iso, updatedAt: iso },
  ];
  store.budgets.push(...budgets);

  const goals: SavingsGoal[] = [
    { id: uid("goal"), userId, name: "Dana darurat", targetAmount: 10_000_000, currentAmount: 4_200_000, targetDate: new Date(now.getTime() + 180 * 86_400_000).toISOString(), icon: "shield", status: "active", createdAt: new Date(now.getTime() - 90 * 86_400_000).toISOString(), updatedAt: new Date(now.getTime() - 5 * 86_400_000).toISOString() },
    { id: uid("goal"), userId, name: "Liburan akhir tahun", targetAmount: 5_000_000, currentAmount: 3_100_000, targetDate: new Date(now.getTime() + 150 * 86_400_000).toISOString(), icon: "plane", status: "active", createdAt: new Date(now.getTime() - 60 * 86_400_000).toISOString(), updatedAt: new Date(now.getTime() - 12 * 86_400_000).toISOString() },
    { id: uid("goal"), userId, name: "Laptop baru", targetAmount: 12_000_000, currentAmount: 2_400_000, targetDate: new Date(now.getTime() + 240 * 86_400_000).toISOString(), icon: "laptop", status: "active", createdAt: new Date(now.getTime() - 30 * 86_400_000).toISOString(), updatedAt: new Date(now.getTime() - 3 * 86_400_000).toISOString() },
    { id: uid("goal"), userId, name: "Dana kesehatan", targetAmount: 2_000_000, currentAmount: 2_000_000, targetDate: null, icon: "gift", status: "achieved", createdAt: new Date(now.getTime() - 300 * 86_400_000).toISOString(), updatedAt: new Date(now.getTime() - 45 * 86_400_000).toISOString() },
    { id: uid("goal"), userId, name: "Renovasi kamar", targetAmount: 4_000_000, currentAmount: 1_000_000, targetDate: new Date(now.getTime() + 120 * 86_400_000).toISOString(), icon: "home", status: "cancelled", createdAt: new Date(now.getTime() - 120 * 86_400_000).toISOString(), updatedAt: new Date(now.getTime() - 20 * 86_400_000).toISOString() },
  ];
  store.goals.push(...goals);

  const bcaId = store.accounts.find((account) => account.userId === userId && account.provider === "bca")?.id ?? null;
  const mandiriId = store.accounts.find((account) => account.userId === userId && account.provider === "mandiri")?.id ?? null;
  const dateFromToday = (days: number, hour = 9) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, 0, 0).toISOString();
  const bills: RecurringBill[] = [
    { id: uid("bill"), userId, name: "Internet rumah", amount: 300_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(2), accountId: mandiriId, reminderEnabled: true, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bill"), userId, name: "Tagihan listrik PLN", amount: 550_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(6), accountId: mandiriId, reminderEnabled: true, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bill"), userId, name: "Langganan streaming", amount: 79_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(13), accountId: bcaId, reminderEnabled: true, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bill"), userId, name: "Asuransi kesehatan", amount: 400_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(-1), accountId: bcaId, reminderEnabled: true, status: "active", createdAt: iso, updatedAt: iso },
    { id: uid("bill"), userId, name: "Iuran kebersihan", amount: 50_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(9), accountId: null, reminderEnabled: true, status: "inactive", createdAt: iso, updatedAt: iso },
    { id: uid("bill"), userId, name: "Majalah digital", amount: 30_000, categoryId: "others", frequency: "monthly", nextDueAt: dateFromToday(20), accountId: bcaId, reminderEnabled: false, status: "archived", createdAt: iso, updatedAt: iso },
  ];
  store.bills.push(...bills);
  const internetBill = bills[0];
  store.billPayments.push({
    id: uid("pay"),
    userId,
    billId: internetBill.id,
    amount: internetBill.amount,
    paidAt: new Date(now.getFullYear(), now.getMonth() - 1, 20, 10, 5, 0).toISOString(),
    transactionId: null,
  });

  if (!store.planningSeededUserIds.includes(userId)) store.planningSeededUserIds.push(userId);
  ensurePreferences(store, userId);
  evaluateNotifications(store, userId, now);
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
