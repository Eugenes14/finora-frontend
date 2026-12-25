import { ApiError, apiRequest } from "./api";
import { registerCategories } from "./finance";
import type {
  Account,
  AppNotification,
  BillFrequency,
  BillPayment,
  BillStatus,
  Budget,
  BudgetStatus,
  CategoryId,
  CategoryView,
  GoalIcon,
  GoalStatus,
  ProviderId,
  RecurringBill,
  Report,
  SavingsGoal,
  SyncLog,
  Transaction,
  TransactionAudit,
  TxType,
  UserPreferences,
} from "./finance";

export type User = {
  id: string;
  displayName: string;
  email: string;
  createdAt: string;
};

export type ActiveSession = {
  id: string;
  device: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

export type AuditEvent = {
  id: string;
  action: string;
  createdAt: string;
};

export type FinanceSnapshot = {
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
};

export const DEMO_ACCOUNT = {
  email: "dev@developer.com",
  password: "developer",
} as const;

export type ManualTransactionInput = {
  type: TxType;
  amount: number;
  categoryId: CategoryId;
  description: string;
  occurredAt: Date;
  accountId: string | null;
  counterAccountId?: string | null;
};

function isUnauthorized(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 401 || error.status === 0)
  );
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const { user } = await apiRequest<{ user: User | null }>(
      "/api/auth/session",
    );
    return user;
  } catch (error) {
    if (isUnauthorized(error)) return null;
    throw error;
  }
}

export async function registerUser(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<User> {
  const { user } = await apiRequest<{ user: User }>("/api/auth/register", {
    method: "POST",
    body: input,
  });
  return user;
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<User> {
  const { user } = await apiRequest<{ user: User }>("/api/auth/login", {
    method: "POST",
    body: input,
  });
  return user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<void>("/api/auth/logout", { method: "POST" });
}

export async function updateProfile(displayName: string): Promise<User> {
  const { user } = await apiRequest<{ user: User }>("/api/auth/me", {
    method: "PATCH",
    body: { displayName },
  });
  return user;
}

export async function updatePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiRequest<void>("/api/auth/password", {
    method: "PATCH",
    body: { currentPassword, newPassword },
  });
}

export async function listSessions(): Promise<ActiveSession[]> {
  const { sessions } = await apiRequest<{ sessions: ActiveSession[] }>(
    "/api/auth/sessions",
  );
  return sessions;
}

export async function revokeSession(
  sessionId: string,
): Promise<{ currentRevoked: boolean }> {
  return apiRequest<{ currentRevoked: boolean }>(
    `/api/auth/sessions/${sessionId}`,
    { method: "DELETE" },
  );
}

export async function listAuditEvents(): Promise<AuditEvent[]> {
  const { events } = await apiRequest<{ events: AuditEvent[] }>(
    "/api/auth/audit-log",
  );
  return events;
}

export async function loadFinanceSnapshot(): Promise<FinanceSnapshot | null> {
  try {
    const snapshot = await apiRequest<FinanceSnapshot>("/api/snapshot");
    if (snapshot.categories) registerCategories(snapshot.categories);
    return snapshot;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function verifyEmail(token: string): Promise<{ emailVerified: boolean }> {
  return apiRequest<{ emailVerified: boolean }>("/api/auth/verify-email", {
    method: "POST",
    body: { token },
  });
}

export async function resendVerification(): Promise<{
  emailVerificationToken?: string;
}> {
  return apiRequest<{ emailVerificationToken?: string }>(
    "/api/auth/resend-verification",
    { method: "POST" },
  );
}

export async function getEmailStatus(): Promise<{ emailVerified: boolean }> {
  return apiRequest<{ emailVerified: boolean }>("/api/auth/email-status");
}

export async function forgotPassword(
  email: string,
): Promise<{ message: string; resetToken?: string }> {
  return apiRequest<{ message: string; resetToken?: string }>(
    "/api/auth/forgot-password",
    { method: "POST", body: { email } },
  );
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<void> {
  await apiRequest<void>("/api/auth/reset-password", {
    method: "POST",
    body: { token, newPassword },
  });
}

export async function beginConnection(
  provider: ProviderId,
  displayNameInput: string,
): Promise<Account> {
  const { account } = await apiRequest<{ account: Account }>(
    "/api/accounts",
    {
      method: "POST",
      body: { provider, displayName: displayNameInput },
    },
  );
  return account;
}

export async function completeConnection(accountId: string): Promise<Account> {
  const { account } = await apiRequest<{ account: Account }>(
    `/api/accounts/${accountId}/complete`,
    { method: "POST" },
  );
  return account;
}

export async function failConnection(
  accountId: string,
  reason: "cancelled" | "expired" | "provider_error",
): Promise<Account> {
  const { account } = await apiRequest<{ account: Account }>(
    `/api/accounts/${accountId}/fail`,
    { method: "POST", body: { reason } },
  );
  return account;
}

export async function syncAccount(
  accountId: string,
): Promise<{ account: Account; log: SyncLog }> {
  return apiRequest<{ account: Account; log: SyncLog }>(
    `/api/accounts/${accountId}/sync`,
    { method: "POST" },
  );
}

export async function syncAllAccounts(): Promise<{ synced: number }> {
  return apiRequest<{ synced: number }>("/api/accounts/sync-all", {
    method: "POST",
  });
}

export async function reauthorizeAccount(accountId: string): Promise<Account> {
  const { account } = await apiRequest<{ account: Account }>(
    `/api/accounts/${accountId}/reauthorize`,
    { method: "POST" },
  );
  return account;
}

export async function disconnectAccount(accountId: string): Promise<Account> {
  const { account } = await apiRequest<{ account: Account }>(
    `/api/accounts/${accountId}/disconnect`,
    { method: "POST" },
  );
  return account;
}

export async function addManualTransaction(
  input: ManualTransactionInput,
): Promise<Transaction> {
  const { transaction } = await apiRequest<{ transaction: Transaction }>(
    "/api/transactions",
    {
      method: "POST",
      body: {
        type: input.type,
        amount: input.amount,
        categoryId: input.categoryId,
        description: input.description,
        occurredAt: input.occurredAt.toISOString(),
        accountId: input.accountId,
        counterAccountId: input.counterAccountId ?? null,
      },
    },
  );
  return transaction;
}

export async function updateTransaction(
  transactionId: string,
  input: { categoryId: CategoryId; description: string },
): Promise<Transaction> {
  const { transaction } = await apiRequest<{ transaction: Transaction }>(
    `/api/transactions/${transactionId}`,
    { method: "PATCH", body: input },
  );
  return transaction;
}

export async function listTransactionAudits(
  transactionId: string,
): Promise<TransactionAudit[]> {
  const { audits } = await apiRequest<{ audits: TransactionAudit[] }>(
    `/api/transactions/${transactionId}/audits`,
  );
  return audits;
}

export async function ensureMonthlyReports(): Promise<Report[]> {
  const { reports } = await apiRequest<{ reports: Report[] }>("/api/reports");
  return reports;
}

export async function fetchReportCsv(reportId: string): Promise<string> {
  return apiRequest<string>(`/api/reports/${reportId}/csv`);
}

export async function createCategory(input: {
  name: string;
  type: "income" | "expense";
  color?: string;
  soft?: string;
}): Promise<CategoryView> {
  const { category } = await apiRequest<{ category: CategoryView }>(
    "/api/categories",
    { method: "POST", body: input },
  );
  return category;
}

export async function updateCategory(
  categoryId: string,
  input: {
    name?: string;
    type?: "income" | "expense";
    color?: string;
    soft?: string;
  },
): Promise<CategoryView> {
  const { category } = await apiRequest<{ category: CategoryView }>(
    `/api/categories/${categoryId}`,
    { method: "PATCH", body: input },
  );
  return category;
}

export async function deleteCategory(categoryId: string): Promise<void> {
  await apiRequest<void>(`/api/categories/${categoryId}`, {
    method: "DELETE",
  });
}

export async function refreshReport(reportId: string): Promise<Report> {
  const { report } = await apiRequest<{ report: Report }>(
    `/api/reports/${reportId}/refresh`,
    { method: "POST" },
  );
  return report;
}

export async function reseedDemoData(): Promise<void> {
  await apiRequest<void>("/api/account/reset-demo", { method: "POST" });
}

export async function updatePreferences(
  input: Partial<
    Pick<
      UserPreferences,
      | "timezone"
      | "theme"
      | "notifyBudget"
      | "notifyBills"
      | "notifyGoals"
      | "notifySync"
      | "notifyEmail"
      | "summaryFrequency"
      | "billReminderDays"
    >
  >,
): Promise<UserPreferences> {
  const { preferences } = await apiRequest<{ preferences: UserPreferences }>(
    "/api/preferences",
    { method: "PATCH", body: input },
  );
  return preferences;
}

export async function syncCloudNow(): Promise<string> {
  const { preferences } = await apiRequest<{ preferences: UserPreferences }>(
    "/api/cloud-sync",
    { method: "POST" },
  );
  return preferences.lastCloudSyncAt ?? new Date().toISOString();
}

export async function markNotificationRead(
  notificationId: string,
): Promise<void> {
  await apiRequest<{ notification: AppNotification }>(
    `/api/notifications/${notificationId}/read`,
    { method: "PATCH" },
  );
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<{ updated: number }>("/api/notifications/read-all", {
    method: "POST",
  });
}

export async function exportUserData(): Promise<string> {
  const data = await apiRequest<unknown>("/api/account/export");
  return JSON.stringify(data, null, 2);
}

export async function deleteUserAccount(): Promise<void> {
  await apiRequest<void>("/api/account", { method: "DELETE" });
}

export async function createBudget(input: {
  name: string;
  categoryId: CategoryId | null;
  amountLimit: number;
  month: string;
}): Promise<Budget> {
  const { budget } = await apiRequest<{ budget: Budget }>("/api/budgets", {
    method: "POST",
    body: input,
  });
  return budget;
}

export async function updateBudget(
  budgetId: string,
  input: {
    name: string;
    categoryId: CategoryId | null;
    amountLimit: number;
    month: string;
  },
): Promise<Budget> {
  const { budget } = await apiRequest<{ budget: Budget }>(
    `/api/budgets/${budgetId}`,
    { method: "PATCH", body: input },
  );
  return budget;
}

export async function setBudgetStatus(
  budgetId: string,
  status: BudgetStatus,
): Promise<Budget> {
  const { budget } = await apiRequest<{ budget: Budget }>(
    `/api/budgets/${budgetId}/status`,
    { method: "PATCH", body: { status } },
  );
  return budget;
}

export async function createGoal(input: {
  name: string;
  targetAmount: number;
  targetDate: string | null;
  icon: GoalIcon;
}): Promise<SavingsGoal> {
  const { goal } = await apiRequest<{ goal: SavingsGoal }>("/api/goals", {
    method: "POST",
    body: input,
  });
  return goal;
}

export async function updateGoal(
  goalId: string,
  input: {
    name: string;
    targetAmount: number;
    targetDate: string | null;
    icon: GoalIcon;
  },
): Promise<SavingsGoal> {
  const { goal } = await apiRequest<{ goal: SavingsGoal }>(
    `/api/goals/${goalId}`,
    { method: "PATCH", body: input },
  );
  return goal;
}

export async function addGoalProgress(
  goalId: string,
  amount: number,
): Promise<SavingsGoal> {
  const { goal } = await apiRequest<{ goal: SavingsGoal }>(
    `/api/goals/${goalId}/progress`,
    { method: "POST", body: { amount } },
  );
  return goal;
}

export async function setGoalStatus(
  goalId: string,
  status: GoalStatus,
): Promise<SavingsGoal> {
  const { goal } = await apiRequest<{ goal: SavingsGoal }>(
    `/api/goals/${goalId}/status`,
    { method: "PATCH", body: { status } },
  );
  return goal;
}

export async function createBill(input: {
  name: string;
  amount: number;
  categoryId: CategoryId;
  frequency: BillFrequency;
  nextDueAt: string;
  accountId: string | null;
  reminderEnabled: boolean;
}): Promise<RecurringBill> {
  const { bill } = await apiRequest<{ bill: RecurringBill }>("/api/bills", {
    method: "POST",
    body: input,
  });
  return bill;
}

export async function updateBill(
  billId: string,
  input: {
    name: string;
    amount: number;
    categoryId: CategoryId;
    frequency: BillFrequency;
    nextDueAt: string;
    accountId: string | null;
    reminderEnabled: boolean;
  },
): Promise<RecurringBill> {
  const { bill } = await apiRequest<{ bill: RecurringBill }>(
    `/api/bills/${billId}`,
    { method: "PATCH", body: input },
  );
  return bill;
}

export async function markBillPaid(
  billId: string,
  input: {
    paidOn: string;
    createTransaction: boolean;
    accountId: string | null;
  },
): Promise<{
  bill: RecurringBill;
  payment: BillPayment;
  transaction: Transaction | null;
}> {
  return apiRequest<{
    bill: RecurringBill;
    payment: BillPayment;
    transaction: Transaction | null;
  }>(`/api/bills/${billId}/pay`, { method: "POST", body: input });
}

export async function skipBillPeriod(billId: string): Promise<RecurringBill> {
  const { bill } = await apiRequest<{ bill: RecurringBill }>(
    `/api/bills/${billId}/skip`,
    { method: "POST" },
  );
  return bill;
}

export async function setBillStatus(
  billId: string,
  status: BillStatus,
): Promise<RecurringBill> {
  const { bill } = await apiRequest<{ bill: RecurringBill }>(
    `/api/bills/${billId}/status`,
    { method: "PATCH", body: { status } },
  );
  return bill;
}
