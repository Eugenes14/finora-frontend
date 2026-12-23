import assert from "node:assert/strict";
import {
  advanceDueDate,
  balanceTrend,
  budgetUsage,
  buildReportCsv,
  buildReportPayload,
  cashflowBuckets,
  expenseBreakdown,
  formatDelta,
  formatIDR,
  formatSignedIDR,
  monthPeriod,
  percentagesFor,
  percentChange,
  rangeWindow,
  totalsInRange,
} from "../src/lib/finance.ts";

// Persentase selalu bulat dan berjumlah 100.
assert.deepEqual(percentagesFor([2_000_000, 1_750_000, 1_250_000, 1_250_000]), [32, 28, 20, 20]);
assert.deepEqual(percentagesFor([1, 1, 1]), [34, 33, 33]);
assert.deepEqual(percentagesFor([0, 0]), [0, 0]);
for (let size = 1; size <= 7; size += 1) {
  for (let trial = 0; trial < 60; trial += 1) {
    const amounts = Array.from({ length: size }, (_, index) => ((trial + 1) * 7919 * (index + 2)) % 9_973 + 1);
    const result = percentagesFor(amounts);
    assert.equal(result.reduce((sum, value) => sum + value, 0), 100, `sum 100 untuk ${amounts.join(",")}`);
    assert.ok(result.every((value) => Number.isInteger(value) && value >= 0));
  }
}

// Format mata uang & persentase.
assert.equal(formatIDR(12_750_000), "Rp12.750.000");
assert.equal(formatSignedIDR(8_500_000), "+Rp8.500.000");
assert.equal(formatSignedIDR(-450_000), "-Rp450.000");
assert.equal(formatDelta(null), "Baru");
assert.equal(formatDelta(8.28), "+8,3%");
assert.equal(formatDelta(-5.09), "-5,1%");

const now = new Date(2026, 11, 23, 12, 0, 0);
const tx = (occurredAt, type, amount, categoryId = type === "income" ? "salary" : "food") => ({
  id: `t-${occurredAt}-${amount}`,
  userId: "u1",
  accountId: "a1",
  providerTxnId: null,
  type,
  categoryId,
  description: "uji",
  amount,
  currency: "IDR",
  occurredAt: occurredAt.toISOString(),
  source: "manual",
  createdAt: occurredAt.toISOString(),
  updatedAt: occurredAt.toISOString(),
  edited: false,
});

// Jendela 1M = 30 hari dan periode pembanding sama panjang.
const window1M = rangeWindow("1M", now);
assert.equal(Math.round((window1M.end - window1M.start) / 86_400_000), 30);
assert.equal(Math.round((window1M.prevEnd - window1M.prevStart) / 86_400_000), 30);
assert.equal(window1M.prevEnd.getTime(), window1M.start.getTime());

const transactions = [
  tx(new Date(2026, 11, 20), "expense", 2_000_000, "food"),
  tx(new Date(2026, 11, 10), "expense", 1_750_000, "transport"),
  tx(new Date(2026, 11, 5), "expense", 1_250_000, "shopping"),
  tx(new Date(2026, 11, 1), "expense", 1_250_000, "others"),
  tx(new Date(2026, 11, 2), "income", 8_500_000),
  tx(new Date(2026, 10, 20), "income", 7_850_000),
  tx(new Date(2026, 10, 18), "expense", 6_585_000),
  tx(new Date(2026, 9, 1), "expense", 500_000, "shopping"), // di luar 1M
];

// Total dalam rentang inklusif.
const currentTotals = totalsInRange(transactions, new Date(2026, 11, 1), now);
assert.deepEqual(currentTotals, { income: 8_500_000, expense: 6_250_000, net: 2_250_000, count: 5 });
assert.equal(percentChange(8_500_000, 7_850_000).toFixed(2), "8.28");
assert.equal(percentChange(6_250_000, 6_585_000).toFixed(2), "-5.09");

// Rincian kategori + persentase terbulatkan.
const breakdown = expenseBreakdown(transactions, new Date(2026, 11, 1), now);
assert.deepEqual(
  breakdown.map((item) => [item.categoryId, item.amount, item.percentage]),
  [
    ["food", 2_000_000, 32],
    ["transport", 1_750_000, 28],
    ["shopping", 1_250_000, 20],
    ["others", 1_250_000, 20],
  ],
);
assert.equal(breakdown.reduce((sum, item) => sum + item.percentage, 0), 100);

// Bucket arus kas menjumlah sama dengan total rentang.
for (const range of ["1M", "3M", "6M", "1Y"]) {
  const buckets = cashflowBuckets(transactions, range, now);
  const window = rangeWindow(range, now);
  const expected = totalsInRange(transactions, window.start, window.end);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.income, 0), expected.income, `income ${range}`);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.expense, 0), expected.expense, `expense ${range}`);
  const trend = balanceTrend(transactions, 12_750_000, range, now);
  assert.equal(trend.at(-1).balance, 12_750_000, `titik akhir tren ${range}`);
  assert.ok(trend.length >= 2);
}

// Laporan bulanan: periode lampau berakhir di akhir bulan, bulan berjalan di "now".
const pastPeriod = monthPeriod(now, 2026, 10);
assert.equal(pastPeriod.label, "November 2026");
assert.equal(pastPeriod.end.getDate(), 30);
const currentPeriod = monthPeriod(now, 2026, 11);
assert.equal(currentPeriod.end.getTime(), now.getTime());

const reportPayload = buildReportPayload(transactions, 12_750_000, new Date(2026, 11, 1), now, now);
assert.deepEqual(
  { income: reportPayload.totalIncome, expense: reportPayload.totalExpense, net: reportPayload.netCashFlow, count: reportPayload.transactionCount },
  { income: 8_500_000, expense: 6_250_000, net: 2_250_000, count: 5 },
);
assert.equal(reportPayload.categories.reduce((sum, item) => sum + item.percentage, 0), 100);
const csv = buildReportCsv({
  id: "r1",
  userId: "u1",
  periodStart: new Date(2026, 11, 1).toISOString(),
  periodEnd: now.toISOString(),
  label: "Desember 2026",
  generatedAt: now.toISOString(),
  payload: reportPayload,
});
assert.match(csv, /Laporan Keuangan Finora,Desember 2026/);
assert.match(csv, /Arus kas bersih,2250000/);
assert.match(csv, /Food & Beverage,2000000,32%/);

// Transfer internal tidak boleh dihitung sebagai pemasukan/pengeluaran, budget, arus kas, atau tren saldo.
const transferTx = { ...tx(new Date(2026, 11, 15), "expense", 500_000, "food"), type: "transfer", categoryId: "transfer" };
const withTransfer = [...transactions, transferTx];
const withTransferTotals = totalsInRange(withTransfer, new Date(2026, 11, 1), now);
assert.equal(withTransferTotals.income, currentTotals.income);
assert.equal(withTransferTotals.expense, currentTotals.expense);
assert.equal(withTransferTotals.net, currentTotals.net);
const bucketsWithTransfer = cashflowBuckets(withTransfer, "1M", now);
const bucketsWithoutTransfer = cashflowBuckets(transactions, "1M", now);
assert.equal(bucketsWithTransfer.reduce((sum, bucket) => sum + bucket.expense, 0), bucketsWithoutTransfer.reduce((sum, bucket) => sum + bucket.expense, 0));
assert.equal(bucketsWithTransfer.reduce((sum, bucket) => sum + bucket.income, 0), bucketsWithoutTransfer.reduce((sum, bucket) => sum + bucket.income, 0));
assert.deepEqual(balanceTrend(withTransfer, 12_750_000, "1M", now), balanceTrend(transactions, 12_750_000, "1M", now));
const reportWithTransfer = buildReportPayload(withTransfer, 12_750_000, new Date(2026, 11, 1), now, now);
assert.equal(reportWithTransfer.totalIncome, 8_500_000);
assert.equal(reportWithTransfer.totalExpense, 6_250_000);
assert.equal(reportWithTransfer.categories.reduce((sum, item) => sum + item.amount, 0), 6_250_000);

// Budget: hanya expense pada periode & kategori yang sesuai; transfer diabaikan.
const budgetFood = {
  id: "b1",
  userId: "u1",
  name: "Belanja harian",
  categoryId: "food",
  amountLimit: 2_500_000,
  periodStart: new Date(2026, 11, 1).toISOString(),
  periodEnd: new Date(2026, 11, 31, 23, 59, 59, 999).toISOString(),
  status: "active",
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
};
const foodUsage = budgetUsage(budgetFood, withTransfer);
assert.equal(foodUsage.spent, 2_000_000);
assert.equal(foodUsage.remaining, 500_000);
assert.equal(foodUsage.percent, 80);
const totalUsage = budgetUsage({ ...budgetFood, categoryId: null, amountLimit: 6_000_000 }, withTransfer);
assert.equal(totalUsage.spent, 6_250_000);
assert.equal(totalUsage.percent > 100, true);

// Frekuensi tagihan berulang: mingguan, bulanan (clamp akhir bulan), tahunan (kabisat).
const weeklyDue = new Date(advanceDueDate(new Date(2026, 11, 23, 9, 0, 0), "weekly"));
assert.equal(weeklyDue.getDate(), 30);
const monthlyDue = new Date(advanceDueDate(new Date(2026, 0, 31, 9, 0, 0), "monthly"));
assert.equal(monthlyDue.getMonth(), 1);
assert.equal(monthlyDue.getDate(), 28);
const yearlyDue = new Date(advanceDueDate(new Date(2028, 1, 29, 9, 0, 0), "yearly"));
assert.equal(yearlyDue.getFullYear(), 2029);
assert.equal(yearlyDue.getMonth(), 1);
assert.equal(yearlyDue.getDate(), 28);

console.log("check-finance: semua asersi lulus");
