import type { TransactionRow } from "@/app/transactions/transaction-table";
import { dateLabel, minorAmount, money, record, text } from "./dashboard";

export const safeId = (value: unknown) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : undefined;
const label = (value: unknown) => text(value)?.replaceAll("_", " ").replace(/^\p{L}/u, first => first.toUpperCase()) ?? "—";
const timestamp = (value: unknown) => dateLabel(value, {
  month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
});

export function transaction(row: Record<string, unknown>): TransactionRow {
  const destination = record(row.destination);
  const type = text(row.destinationType ?? destination.type ?? row.type)?.toLowerCase();
  const currency = text(row.currency);
  const signed = minorAmount(row.signedAmount);
  const total = signed ?? minorAmount(row.amount ?? row.totalDisbursedAmount ?? row.disbursedAmount);
  const incoming = row.direction === "in" || type === "salary" || (signed ?? 0) > 0;
  return {
    id: safeId(row.id ?? row.transactionId),
    reference: text(row.settlementReference ?? row.reference) ?? "—",
    destination: text(row.destinationName ?? destination.name ?? row.recipientName ?? row.accountName ?? row.destination ?? row.narration) ?? "—",
    category: text(record(row.category).name ?? row.categoryName ?? row.category) ?? "—",
    date: timestamp(row.timestamp ?? row.date ?? row.createdAt),
    status: label(row.status),
    type: label(type),
    tone: incoming ? "incoming" : type === "wallet" ? "wallet" : "outgoing",
    amount: money(total, currency && /^[A-Z]{3}$/.test(currency) ? currency : "NGN"),
    receiptAmount: money(total === undefined ? undefined : Math.abs(total), currency && /^[A-Z]{3}$/.test(currency) ? currency : "NGN"),
  };
}
