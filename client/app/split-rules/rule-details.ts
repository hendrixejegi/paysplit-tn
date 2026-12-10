import { amount, record, text } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import type { RuleDetails } from "./rule-dialog";

export function ruleDetails(row: Record<string, unknown>, id: string): RuleDetails {
  const destination = record(row.destination ?? row.wallet ?? row.beneficiary);
  const method = row.method === "percentage" ? "percentage" : "fixed";
  const value = amount(row.value);
  return {
    id, name: text(row.name) ?? "Split rule", destinationType: (row.destinationType ?? destination.type) === "beneficiary" ? "beneficiary" : "wallet",
    priority: amount(row.priority), status: text(row.status), method,
    destinationId: safeId(row.destinationId ?? row.walletId ?? row.beneficiaryId ?? destination.id),
    destination: text(row.destinationName ?? destination.name ?? destination.accountName ?? row.destination) ?? "—",
    value: method === "fixed" && value !== undefined ? value / 100 : value,
  };
}
