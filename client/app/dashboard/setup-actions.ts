"use server";

import axios from "axios";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { amount, list, record, text, unwrap } from "@/lib/dashboard";

const incomeInput = z.object({
  employerName: z.string().trim().min(1).max(120),
  monthlyAmount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  paydayDay: z.number().int().min(1).max(31),
});

export async function loadSetupIncome() {
  const { token } = await requireUser();
  try {
    const { data } = await backend.get("/api/v1/setup/income", { headers: bearer(token) });
    const payload = record(unwrap(data));
    const income = record(payload.income ?? payload);
    const monthlyAmount = amount(income.monthlyAmount ?? income.monthlyAmountKobo);
    return { income: {
      employerName: text(income.employerName) ?? "",
      salary: monthlyAmount === undefined ? "" : String(monthlyAmount / 100),
      payday: String(amount(income.paydayDay ?? income.paydayDayOfMonth) ?? ""),
    } };
  } catch (problem) {
    if (axios.isAxiosError(problem) && problem.response?.status === 401) return { expired: true };
    return { error: "Couldn’t load your salary details. Try again." };
  }
}

export async function saveSetupIncome(input: unknown) {
  const { token } = await requireUser();
  const result = incomeInput.safeParse(input);
  if (!result.success) return { error: "Enter an employer, a valid salary amount, and a payday from 1 to 31." };
  try {
    await backend.put("/api/v1/setup/income", result.data, { headers: bearer(token) });
    return { saved: true };
  } catch (problem) {
    if (axios.isAxiosError(problem) && problem.response?.status === 401) return { expired: true };
    return { error: "Couldn’t save your salary details. Try again." };
  }
}

const accountInput = z.object({
  bankCode: z.string().regex(/^\d{2,12}$/),
  accountNumber: z.string().regex(/^\d{10}$/),
});
const recipientInput = accountInput.extend({
  categoryId: z.uuid(),
  narration: z.string().trim().max(100).optional(),
});
const ruleInput = z.object({
  name: z.string().trim().min(1).max(80),
  priority: z.number().int().min(1).max(100),
  destinationType: z.enum(["wallet", "beneficiary"]),
  destinationId: z.uuid(),
  method: z.enum(["fixed", "percentage"]),
  value: z.number().positive().max(Number.MAX_SAFE_INTEGER),
}).refine(({ method, value }) => method === "fixed" ? Number.isSafeInteger(value) : value <= 100 && Number(value.toFixed(2)) === value);
type SetupSaveResult = { saved?: boolean; expired?: boolean; error?: string; id?: string };

export async function loadSetupOptions() {
  const { token } = await requireUser();
  const get = async (endpoint: string) => {
    const { data } = await backend.get(`/api/v1/${endpoint}`, { headers: bearer(token) });
    return data;
  };
  const endpoints = ["categories", "banks", "wallets", "beneficiaries"] as const;
  const results = await Promise.allSettled(endpoints.map(endpoint => get(endpoint)));
  if (results.some(result => result.status === "rejected" && axios.isAxiosError(result.reason) && result.reason.response?.status === 401)) {
    return { expired: true as const };
  }
  function options(index: number, key: string, idKey = "id", nameKey = "name") {
    const result = results[index];
    if (result.status !== "fulfilled") return null;
    return list(result.value, key).flatMap(row => {
      const id = text(row[idKey]);
      const name = text(row[nameKey]) ?? text(row.name);
      return id && name ? [{ id, name }] : [];
    });
  }
  return { categories: options(0, "categories"), banks: options(1, "banks", "code"),
    wallets: options(2, "wallets"), recipients: options(3, "beneficiaries", "id", "accountName") };
}

export async function resolveSetupRecipient(input: unknown) {
  const { token } = await requireUser();
  const result = accountInput.safeParse(input);
  if (!result.success) return { error: "Choose a bank and enter a 10-digit account number." };
  try {
    const { data } = await backend.post("/api/v1/beneficiaries/resolve", result.data, { headers: bearer(token) });
    const name = text(record(unwrap(data)).accountName);
    return name ? { name } : { error: "No account name was returned. Check the details and try again." };
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) return { expired: true };
    return { error: status === 422 ? "Account not found. Check the bank and account number." : "Bank lookup is unavailable. Try again." };
  }
}

export async function saveSetupRecipient(input: unknown): Promise<SetupSaveResult> {
  const result = recipientInput.safeParse(input);
  if (!result.success) return { error: "Check the account details and choose a category." };
  return createSetupItem("beneficiaries", result.data);
}

export async function saveSetupRule(input: unknown): Promise<SetupSaveResult> {
  const result = ruleInput.safeParse(input);
  if (!result.success) return { error: "Check the rule name, destination, priority, and allocation." };
  const { destinationId, destinationType, ...rule } = result.data;
  return createSetupItem("split-rules", {
    ...rule, destinationType, [destinationType === "wallet" ? "walletId" : "beneficiaryId"]: destinationId,
  });
}

async function createSetupItem(endpoint: "beneficiaries" | "split-rules", input: object) {
  const { token } = await requireUser();
  const isRule = endpoint === "split-rules";
  try {
    const { data } = await backend.post(`/api/v1/${endpoint}`, input, { headers: bearer(token) });
    const payload = record(unwrap(data));
    return { saved: true, id: text(record(payload.beneficiary ?? payload.rule ?? payload).id) };
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) return { expired: true };
    if (status === 409) return { error: isRule ? "This destination already has a split rule." : "This recipient already exists." };
    if (status === 422) return { error: isRule ? "Check the destination and make sure the allocation fits your salary."
      : "Check the bank details and category, then try again." };
    return { error: isRule ? "Couldn’t create your split rule. Try again." : "Couldn’t add your recipient. Try again." };
  }
}
