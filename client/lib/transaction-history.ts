import { amount, list, record } from "./dashboard";
import { transaction } from "./transaction-display";

export const transactionPageSize = 10;

export function transactionPage(input: unknown) {
  const page = Number(input);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function transactionHistory(data: unknown) {
  const payload = record(data);
  const pagination = record(payload.pagination ?? record(payload.data).pagination);
  const total = amount(pagination.total);
  return {
    rows: list(data, "transactions").map(transaction),
    total,
    pages: Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / transactionPageSize))),
  };
}
