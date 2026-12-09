export const transactionTabs = [["all", "All Transactions"], ["wallet", "Wallets"], ["beneficiary", "Beneficiaries"]] as const;
export const transactionStatuses = ["pending", "success", "failed", "reversed"] as const;

export function transactionFilters(get: (key: string) => unknown) {
  const date = (value: unknown) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : undefined;
  };
  const search = get("search");
  return {
    type: ["all", "wallet", "beneficiary", "salary"].find(value => value === get("type")),
    direction: ["all", "in", "out"].find(value => value === get("direction")),
    status: transactionStatuses.find(value => value === get("status")),
    search: typeof search === "string" ? search.trim().slice(0, 100) || undefined : undefined,
    from: date(get("from")),
    to: date(get("to")),
  };
}

export function transactionParams(filters: ReturnType<typeof transactionFilters>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value && value !== "all") params.set(key, value);
  }
  return params;
}
