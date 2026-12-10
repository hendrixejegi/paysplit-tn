import "server-only";
import axios from "axios";
import { redirect } from "next/navigation";
import { backend, bearer } from "./auth-server";

export async function getDashboardData(token: string, filters: { search?: string; type?: string; from?: string; to?: string }) {
  const get = async (path: string, params?: Record<string, string | number | undefined>) => {
    try {
      const { data } = await backend.get<unknown>(`/api/v1/${path}`, { headers: bearer(token), params });
      return { data, unavailable: false };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) redirect("/api/auth/expired");
      return { data: null, unavailable: true };
    }
  };
  const [summary, cashFlow, transactions, wallets, notifications, account, categories, kyc, profile, setup, rules] = await Promise.all([
    get("dashboard/summary"), get("dashboard/cash-flow", { from: filters.from, to: filters.to }),
    get("transactions", { limit: 5, search: filters.search, type: filters.type, from: filters.from, to: filters.to }),
    get("wallets"), get("notifications", { limit: 3 }), get("salary-account"), get("categories"), get("kyc/status"),
    get("users/me/profile"), get("setup/progress"), get("split-rules", { limit: 1 }),
  ]);
  return { summary, cashFlow, transactions, wallets, notifications, account, categories, kyc, profile, setup, rules };
}
