import { dateLabel, emptyCashBuckets, list, minorAmount, record, text, unwrap } from "./dashboard";

export const cashFlowDate = (input: unknown) => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : undefined;

export function cashFlowData(value: unknown, now: Date, from?: string, to?: string) {
  const cash = record(unwrap(value));
  const cashTotals = record(cash.totals);
  const dataBuckets = list(value, "buckets").map((row) => ({
    label: text(row.label) ?? dateLabel(row.date ?? row.period ?? row.month,
      cash.granularity === "daily" ? { month: "short", day: "numeric" } : { month: "short", year: "2-digit" }),
    wallets: minorAmount(row.toWallets ?? row.wallets ?? row.walletAmount),
    beneficiaries: minorAmount(row.toBeneficiaries ?? row.beneficiaries ?? row.beneficiaryAmount),
  })).filter((row) => row.wallets !== undefined || row.beneficiaries !== undefined);
  const buckets = dataBuckets.length ? dataBuckets : emptyCashBuckets(now, from, to);
  const chartTotal = minorAmount(cashTotals.inflow ?? cash.total ?? cash.totalAmount) ??
    (buckets.length > 0 && !dataBuckets.length ? 0 : undefined);
  return { buckets, chartTotal };
}
