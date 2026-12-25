export type TxType = "income" | "expense" | "transfer";
export type CategoryId =
  | "food"
  | "transport"
  | "shopping"
  | "others"
  | "salary"
  | "freelance"
  | "income_other"
  | "transfer"
  | (string & {});
export type ProviderId = "bca" | "mandiri" | "bri" | "bni" | "gopay" | "ovo" | "dana" | "shopeepay";
export type AccountType = "bank" | "ewallet";
export type AccountStatus = "pending" | "connected" | "needs_reauth" | "error" | "disconnected";
export type RangeKey = "1M" | "3M" | "6M" | "1Y";
export type BudgetStatus = "active" | "inactive";
export type GoalStatus = "active" | "achieved" | "cancelled";
export type GoalIcon = "shield" | "plane" | "home" | "car" | "laptop" | "education" | "gift";
export type BillFrequency = "weekly" | "monthly" | "yearly";
export type BillStatus = "active" | "inactive" | "archived";
export type NotificationType = "budget" | "bill" | "goal" | "sync" | "summary";
export type SummaryFrequency = "off" | "daily" | "weekly" | "monthly";
export type ThemePreference = "light" | "dark";

export const GOAL_ICON_IDS: GoalIcon[] = ["shield", "plane", "home", "car", "laptop", "education", "gift"];
export const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB · UTC+7)" },
  { value: "Asia/Makassar", label: "Asia/Makassar (WITA · UTC+8)" },
  { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT · UTC+9)" },
];
export const FREQUENCY_LABELS: Record<BillFrequency, string> = { weekly: "Mingguan", monthly: "Bulanan", yearly: "Tahunan" };

export type CategoryMeta = { id: CategoryId; label: string; type: TxType; color: string; soft: string };
export type CategoryView = CategoryMeta & { isSystem: boolean };
export type ProviderMeta = { id: ProviderId; name: string; type: AccountType; mark: string; color: string; soft: string };

export type Account = {
  id: string;
  userId: string;
  provider: ProviderId;
  providerRef: string;
  displayName: string;
  accountType: AccountType;
  status: AccountStatus;
  balance: number | null;
  currency: "IDR";
  lastSyncedAt: string | null;
  connectedAt: string;
};

export type Transaction = {
  id: string;
  userId: string;
  accountId: string | null;
  providerTxnId: string | null;
  type: TxType;
  categoryId: CategoryId;
  description: string;
  amount: number;
  currency: "IDR";
  occurredAt: string;
  source: "provider" | "manual";
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  counterAccountId?: string | null;
};

export type Budget = {
  id: string;
  userId: string;
  name: string;
  categoryId: CategoryId | null;
  amountLimit: number;
  periodStart: string;
  periodEnd: string;
  status: BudgetStatus;
  createdAt: string;
  updatedAt: string;
};

export type SavingsGoal = {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | null;
  icon: GoalIcon;
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
};

export type RecurringBill = {
  id: string;
  userId: string;
  name: string;
  amount: number;
  categoryId: CategoryId;
  frequency: BillFrequency;
  nextDueAt: string;
  accountId: string | null;
  reminderEnabled: boolean;
  status: BillStatus;
  createdAt: string;
  updatedAt: string;
};

export type BillPayment = {
  id: string;
  userId: string;
  billId: string;
  amount: number;
  paidAt: string;
  transactionId: string | null;
};

export type AppNotification = {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  dedupeKey: string;
  createdAt: string;
};

export type UserPreferences = {
  userId: string;
  currency: "IDR";
  timezone: string;
  theme: ThemePreference;
  notifyBudget: boolean;
  notifyBills: boolean;
  notifyGoals: boolean;
  notifySync: boolean;
  notifyEmail: boolean;
  summaryFrequency: SummaryFrequency;
  billReminderDays: number;
  lastCloudSyncAt: string | null;
};

export type SyncLog = {
  id: string;
  userId: string;
  accountId: string;
  startedAt: string;
  finishedAt: string | null;
  status: "success" | "failed";
  recordsReceived: number;
  recordsImported: number;
  recordsSkipped: number;
  errorMessage: string | null;
};

export type TransactionAudit = {
  id: string;
  transactionId: string;
  userId: string;
  changes: Array<{ field: "category" | "description"; from: string; to: string }>;
  changedAt: string;
};

export type TrendPoint = { label: string; date: string; balance: number };

export type ReportPayload = {
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  transactionCount: number;
  categories: Array<{ categoryId: CategoryId; amount: number; percentage: number }>;
  trend: TrendPoint[];
};

export type Report = {
  id: string;
  userId: string;
  periodStart: string;
  periodEnd: string;
  label: string;
  payload: ReportPayload;
  generatedAt: string;
};

export const CATEGORY_LIST: CategoryMeta[] = [
  { id: "food", label: "Food & Beverage", type: "expense", color: "#e57852", soft: "#fbebe4" },
  { id: "transport", label: "Transport", type: "expense", color: "#2f6b4a", soft: "#e7f1e9" },
  { id: "shopping", label: "Shopping", type: "expense", color: "#c9a24b", soft: "#f7efd9" },
  { id: "others", label: "Others", type: "expense", color: "#7b93a0", soft: "#edf2f4" },
  { id: "salary", label: "Gaji", type: "income", color: "#2f6b4a", soft: "#e7f1e9" },
  { id: "freelance", label: "Freelance", type: "income", color: "#63836f", soft: "#e9f0e4" },
  { id: "income_other", label: "Pemasukan lain", type: "income", color: "#7b93a0", soft: "#edf2f4" },
  { id: "transfer", label: "Transfer internal", type: "transfer", color: "#7b93a0", soft: "#edf2f4" },
];

const categoryMetaMap: Record<string, CategoryMeta> = Object.fromEntries(CATEGORY_LIST.map((item) => [item.id, item]));

export function registerCategories(categories: CategoryView[]): void {
  for (const category of categories) {
    categoryMetaMap[category.id] = {
      id: category.id,
      label: category.label,
      type: category.type,
      color: category.color,
      soft: category.soft,
    };
  }
}

export const CATEGORY_MAP = new Proxy(categoryMetaMap, {
  get(target, property) {
    if (typeof property !== "string") return undefined;
    return (
      target[property] ?? {
        id: property,
        label: property,
        type: "expense" as TxType,
        color: "#7b93a0",
        soft: "#edf2f4",
      }
    );
  },
}) as Record<CategoryId, CategoryMeta>;
export const EXPENSE_CATEGORIES = CATEGORY_LIST.filter((item) => item.type === "expense");
export const INCOME_CATEGORIES = CATEGORY_LIST.filter((item) => item.type === "income");

export const PROVIDER_LIST: ProviderMeta[] = [
  { id: "bca", name: "BCA", type: "bank", mark: "BCA", color: "#1d5b93", soft: "#e8f0f7" },
  { id: "mandiri", name: "Mandiri", type: "bank", mark: "MDR", color: "#1f3d6b", soft: "#e8ecf4" },
  { id: "bri", name: "BRI", type: "bank", mark: "BRI", color: "#1c4f9c", soft: "#e7eef9" },
  { id: "bni", name: "BNI", type: "bank", mark: "BNI", color: "#0d6b62", soft: "#e4f1ef" },
  { id: "gopay", name: "GoPay", type: "ewallet", mark: "GP", color: "#0a7c8a", soft: "#e3f2f3" },
  { id: "ovo", name: "OVO", type: "ewallet", mark: "OVO", color: "#5b3f97", soft: "#efeaf8" },
  { id: "dana", name: "DANA", type: "ewallet", mark: "DNA", color: "#1b5faa", soft: "#e7f0fa" },
  { id: "shopeepay", name: "ShopeePay", type: "ewallet", mark: "SPY", color: "#c2571f", soft: "#faeee6" },
];

export const PROVIDER_MAP = Object.fromEntries(PROVIDER_LIST.map((item) => [item.id, item])) as Record<ProviderId, ProviderMeta>;

export const RANGE_ORDER: RangeKey[] = ["1M", "3M", "6M", "1Y"];
export const RANGE_DAYS: Record<RangeKey, number> = { "1M": 30, "3M": 90, "6M": 180, "1Y": 365 };
export const RANGE_TEXT: Record<RangeKey, string> = { "1M": "30 hari terakhir", "3M": "90 hari terakhir", "6M": "6 bulan terakhir", "1Y": "1 tahun terakhir" };
const BUCKET_COUNT: Record<RangeKey, number> = { "1M": 5, "3M": 3, "6M": 6, "1Y": 12 };
const DAY_MS = 86_400_000;

export const EVENT_LABELS: Record<string, string> = {
  "auth.registered": "Akun dibuat",
  "auth.login.succeeded": "Login berhasil",
  "auth.login.failed": "Login gagal",
  "auth.logout": "Logout",
  "auth.password.changed": "Kata sandi diubah",
  "auth.session.revoked": "Sesi dicabut",
  "profile.updated": "Profil diperbarui",
  "account.connected": "Akun terhubung",
  "account.disconnected": "Akun diputuskan",
};

export function formatIDR(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.abs(value))}`;
}

export function formatSignedIDR(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.abs(value))}`;
}

export function formatCompactIDR(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `Rp${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `Rp${Math.round(abs / 1_000).toLocaleString("id-ID")} rb`;
  return formatIDR(abs);
}

export function compactAxis(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000).toLocaleString("id-ID")} rb`;
  return `${sign}${abs.toLocaleString("id-ID")}`;
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

export function formatDelta(value: number | null): string {
  if (value === null) return "Baru";
  if (value === 0) return "0%";
  return `${value > 0 ? "+" : "-"}${formatPercent(Math.abs(value))}`;
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

let displayTimezone: string | null = null;

export function setDisplayTimezone(timezone: string | null): void {
  displayTimezone = timezone && timezone !== "local" ? timezone : null;
}

function withTimezone(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  return displayTimezone ? { ...options, timeZone: displayTimezone } : options;
}

export function toDate(input: string | Date): Date {
  return input instanceof Date ? input : new Date(input);
}

export function formatDateLong(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ day: "numeric", month: "long", year: "numeric" })).format(toDate(input));
}

export function formatDateShort(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ day: "numeric", month: "short", year: "numeric" })).format(toDate(input));
}

export function formatShortDay(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ day: "numeric", month: "short" })).format(toDate(input));
}

export function formatMonthYear(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ month: "long", year: "numeric" })).format(toDate(input));
}

export function formatMonthShort(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ month: "short" })).format(toDate(input));
}

export function formatTime(input: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", withTimezone({ hour: "2-digit", minute: "2-digit" })).format(toDate(input));
}

export function formatDateTime(input: string | Date): string {
  return `${formatDateShort(input)} · ${formatTime(input)}`;
}

export function formatRelativeTime(input: string | Date, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - toDate(input).getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return formatDateShort(input);
}

export function dateInputValue(input: string | Date): string {
  const d = toDate(input);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime()) || date.getMonth() !== Number(match[2]) - 1) return null;
  return date;
}

function inWindow(iso: string, start: Date, end: Date, endExclusive: boolean): boolean {
  const ms = toDate(iso).getTime();
  const endMs = end.getTime();
  return ms >= start.getTime() && (endExclusive ? ms < endMs : ms <= endMs);
}

export function totalsInRange(transactions: Transaction[], start: Date, end: Date, endExclusive = false): { income: number; expense: number; net: number; count: number } {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const tx of transactions) {
    if (!inWindow(tx.occurredAt, start, end, endExclusive)) continue;
    count += 1;
    if (tx.type === "income") income += tx.amount;
    else if (tx.type === "expense") expense += tx.amount;
  }
  return { income, expense, net: income - expense, count };
}

export function currentMonthWindow(now: Date = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { start, end: now, prevStart, prevEnd: start };
}

export function monthPeriod(now: Date, year: number, month: number): { start: Date; end: Date; label: string } {
  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const isCurrent = year === now.getFullYear() && month === now.getMonth();
  const end = isCurrent ? now : new Date(year, month + 1, 0, 23, 59, 59, 999);
  return { start, end, label: formatMonthYear(start) };
}

export function monthKey(input: string | Date): string {
  const d = toDate(input);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthKeyFromDate(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export type PeriodWindow = { range: RangeKey; start: Date; end: Date; prevStart: Date; prevEnd: Date };

export function rangeWindow(range: RangeKey, now: Date = new Date()): PeriodWindow {
  const end = new Date(now);
  const duration = RANGE_DAYS[range] * DAY_MS;
  const start = new Date(end.getTime() - duration);
  return { range, start, end, prevStart: new Date(start.getTime() - duration), prevEnd: start };
}

/** Bulatkan persentase ke bilangan bulat dengan metode sisa terbesar agar totalnya selalu 100. */
export function percentagesFor(amounts: number[]): number[] {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  if (total <= 0) return amounts.map(() => 0);
  const exact = amounts.map((amount) => (amount / total) * 100);
  const floors = exact.map(Math.floor);
  let remaining = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - floors[index] }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  const result = [...floors];
  let cursor = 0;
  while (remaining > 0) {
    result[order[cursor % order.length].index] += 1;
    cursor += 1;
    remaining -= 1;
  }
  return result;
}

export function expenseBreakdown(transactions: Transaction[], start: Date, end: Date, endExclusive = false) {
  const sums = new Map<CategoryId, number>();
  for (const tx of transactions) {
    if (tx.type !== "expense" || !inWindow(tx.occurredAt, start, end, endExclusive)) continue;
    sums.set(tx.categoryId, (sums.get(tx.categoryId) ?? 0) + tx.amount);
  }
  const active = EXPENSE_CATEGORIES.map((category) => ({ categoryId: category.id, amount: sums.get(category.id) ?? 0 })).filter((item) => item.amount > 0);
  const percentages = percentagesFor(active.map((item) => item.amount));
  return active.map((item, index) => ({ ...item, percentage: percentages[index] }));
}

export type FlowBucket = { start: Date; end: Date; label: string; income: number; expense: number };

function bucketRange(range: RangeKey, index: number, count: number, start: Date, end: Date): { start: Date; end: Date } {
  const span = end.getTime() - start.getTime();
  return {
    start: new Date(start.getTime() + (span * index) / count),
    end: new Date(index === count - 1 ? end.getTime() : start.getTime() + (span * (index + 1)) / count),
  };
}

function shortMonthLabel(date: Date, range: RangeKey): string {
  return range === "1M" ? formatShortDay(date) : formatMonthShort(date);
}

export function cashflowBuckets(transactions: Transaction[], range: RangeKey, now: Date = new Date()): FlowBucket[] {
  const { start, end } = rangeWindow(range, now);
  const count = BUCKET_COUNT[range];
  const span = end.getTime() - start.getTime();
  const buckets: FlowBucket[] = [];
  for (let index = 0; index < count; index += 1) {
    const bounds = bucketRange(range, index, count, start, end);
    buckets.push({ ...bounds, label: shortMonthLabel(bounds.start, range), income: 0, expense: 0 });
  }
  for (const tx of transactions) {
    const ms = toDate(tx.occurredAt).getTime();
    if (ms < start.getTime() || ms > end.getTime()) continue;
    if (tx.type === "transfer") continue;
    let index = Math.floor(((ms - start.getTime()) / span) * count);
    if (index >= count) index = count - 1;
    if (index < 0) index = 0;
    if (tx.type === "income") buckets[index].income += tx.amount;
    else buckets[index].expense += tx.amount;
  }
  return buckets;
}

export function balanceTrend(transactions: Transaction[], totalBalance: number, range: RangeKey, now: Date = new Date()): TrendPoint[] {
  const { start, end } = rangeWindow(range, now);
  const bucketCount = BUCKET_COUNT[range];
  const pointCount = bucketCount + 1;
  const span = end.getTime() - start.getTime();
  const endMs = end.getTime();
  const flows = transactions
    .map((tx) => ({ ms: toDate(tx.occurredAt).getTime(), net: tx.type === "income" ? tx.amount : tx.type === "expense" ? -tx.amount : 0 }))
    .filter((item) => item.ms <= endMs && item.net !== 0);
  const points: TrendPoint[] = [];
  for (let index = 0; index < pointCount; index += 1) {
    const time = start.getTime() + (span * index) / bucketCount;
    const after = flows.filter((item) => item.ms > time).reduce((sum, item) => sum + item.net, 0);
    const date = new Date(time);
    points.push({ label: shortMonthLabel(date, range), date: date.toISOString(), balance: Math.round(totalBalance - after) });
  }
  return points;
}

export function sumConnectedBalance(accounts: Account[]): number {
  return accounts.reduce((sum, account) => (account.status === "connected" && account.balance !== null ? sum + account.balance : sum), 0);
}

export function budgetUsage(budget: Budget, transactions: Transaction[]): { spent: number; remaining: number; percent: number } {
  const start = toDate(budget.periodStart);
  const end = toDate(budget.periodEnd);
  let spent = 0;
  for (const tx of transactions) {
    if (tx.type !== "expense" || !inWindow(tx.occurredAt, start, end, false)) continue;
    if (budget.categoryId && tx.categoryId !== budget.categoryId) continue;
    spent += tx.amount;
  }
  const percent = budget.amountLimit > 0 ? (spent / budget.amountLimit) * 100 : 0;
  return { spent, remaining: budget.amountLimit - spent, percent };
}

export function advanceDueDate(dateInput: string | Date, frequency: BillFrequency): string {
  const date = toDate(dateInput);
  const day = date.getDate();
  const time = [date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()] as const;
  if (frequency === "weekly") return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7, ...time).toISOString();
  const years = frequency === "yearly" ? 1 : 0;
  const monthOffset = frequency === "monthly" ? 1 : 0;
  const base = new Date(date.getFullYear() + years, date.getMonth() + monthOffset, 1, ...time);
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  base.setDate(Math.min(day, lastDay));
  return base.toISOString();
}

export function buildReportPayload(transactions: Transaction[], totalBalance: number, periodStart: Date, periodEnd: Date, now: Date = new Date()): ReportPayload {
  const totals = totalsInRange(transactions, periodStart, periodEnd);
  const categories = expenseBreakdown(transactions, periodStart, periodEnd);
  const span = Math.max(1, periodEnd.getTime() - periodStart.getTime());
  const flows = transactions
    .map((tx) => ({ ms: toDate(tx.occurredAt).getTime(), net: tx.type === "income" ? tx.amount : tx.type === "expense" ? -tx.amount : 0 }))
    .filter((item) => item.ms <= now.getTime() && item.net !== 0);
  const trend: TrendPoint[] = [];
  for (let index = 1; index <= 4; index += 1) {
    const time = periodStart.getTime() + (span * index) / 4;
    const after = flows.filter((item) => item.ms > time).reduce((sum, item) => sum + item.net, 0);
    const date = new Date(Math.min(time, periodEnd.getTime()));
    trend.push({ label: formatShortDay(date), date: date.toISOString(), balance: Math.round(totalBalance - after) });
  }
  return {
    totalIncome: totals.income,
    totalExpense: totals.expense,
    netCashFlow: totals.net,
    transactionCount: totals.count,
    categories,
    trend,
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildReportCsv(report: Report): string {
  const rows: Array<Array<string | number>> = [
    ["Laporan Keuangan Finora", report.label],
    ["Periode", `${formatDateLong(report.periodStart)} - ${formatDateLong(report.periodEnd)}`],
    ["Dibuat", formatDateTime(report.generatedAt)],
    [],
    ["Ringkasan"],
    ["Metrik", "Nilai"],
    ["Total pemasukan", report.payload.totalIncome],
    ["Total pengeluaran", report.payload.totalExpense],
    ["Arus kas bersih", report.payload.netCashFlow],
    ["Jumlah transaksi", report.payload.transactionCount],
    [],
    ["Kategori pengeluaran"],
    ["Kategori", "Nominal", "Persentase"],
    ...report.payload.categories.map((item) => [CATEGORY_MAP[item.categoryId].label, item.amount, `${item.percentage}%`]),
    [],
    ["Tren saldo"],
    ["Tanggal", "Saldo"],
    ...report.payload.trend.map((point) => [formatDateShort(point.date), point.balance]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
