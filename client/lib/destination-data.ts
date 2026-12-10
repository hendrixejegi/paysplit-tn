import { amount, list, minorAmount, record, text } from "./dashboard";
import { safeId } from "./transaction-display";

export type DestinationItem = {
  id: string; name: string; balance?: number; target?: number; progress?: number;
  category?: string; accent?: string; createdAt?: string; currency?: string;
};

export function destinationItems(data: unknown, kind: "wallets" | "beneficiaries"): DestinationItem[] {
  return list(data, kind).flatMap(row => {
    const id = safeId(row.id);
    const name = text(row.name ?? row.accountName);
    if (!id || !name) return [];
    if (kind === "beneficiaries") return [{ id, name }];

    const currency = text(row.currency);
    return [{
      id, name,
      balance: minorAmount(row.balance),
      target: minorAmount(row.targetAmount),
      progress: amount(row.progressPercent),
      category: text(record(row.category).name ?? row.categoryName ?? row.category),
      accent: text(row.accentColor),
      createdAt: text(row.createdAt),
      currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : undefined,
    }];
  });
}
