import { amount, dateLabel, list, record, text } from "./dashboard";
import { safeId } from "./transaction-display";

export const beneficiaryPageSize = 10;

export function beneficiaryHistory(value: unknown) {
  const payload = record(value);
  const pagination = record(payload.pagination ?? record(payload.data).pagination);
  const total = amount(pagination.total);
  return {
    rows: list(value, "beneficiaries").map(row => {
      const account = text(row.maskedAccountNumber ?? row.accountNumber);
      return {
        id: safeId(row.id),
        name: text(row.accountName ?? row.recipientName ?? row.name) ?? "Beneficiary",
        bank: text(row.bankName ?? record(row.bank).name) ?? "—",
        account: account ? `•••••${account.slice(-4)}` : "—",
        category: text(record(row.category).name ?? row.categoryName ?? row.category) ?? "—",
        nextSplit: dateLabel(row.nextSplitDate ?? row.nextSplitAt ?? record(row.linkedRule).nextRunAt,
          { month: "short", day: "numeric" }),
      };
    }),
    total,
    pages: Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / beneficiaryPageSize))),
  };
}
