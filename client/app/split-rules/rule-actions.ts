"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { list, minorAmount, money, text } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import { saveSetupRule } from "../dashboard/setup-actions";

const idSchema = z.uuid();
const statusSchema = z.enum(["active", "paused"]);
const optionalFields = z.object({
  name: z.string().trim().min(1).max(80),
  priority: z.number().int().min(1).max(100),
  destinationType: z.enum(["wallet", "beneficiary"]),
  destinationId: idSchema,
  method: z.enum(["fixed", "percentage"]),
  value: z.number().positive().max(Number.MAX_SAFE_INTEGER),
}).refine(({ method, value }) => method === "fixed" ? Number.isSafeInteger(value) : value <= 100 && Number(value.toFixed(2)) === value);

export async function saveRule(id: string | undefined, values: unknown) {
  const parsed = optionalFields.safeParse(values);
  if (!parsed.success) return { error: "Check the rule name, priority, destination, and allocation." };
  if (!id) {
    const result = await saveSetupRule(parsed.data);
    if (result.expired) redirect("/api/auth/expired");
    if (result.saved) refreshRules();
    return result;
  }
  const { destinationId, destinationType, ...fields } = parsed.data;
  return updateRule(id, { ...fields, destinationType, [destinationType === "wallet" ? "walletId" : "beneficiaryId"]: destinationId });
}

export async function loadRuleDestinations(currency: string) {
  const { token } = await requireUser();
  const displayCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "NGN";
  async function load(key: "wallets" | "beneficiaries") {
    try {
      const { data } = await backend.get(`/api/v1/${key}`, {
        headers: bearer(token),
        params: key === "beneficiaries" ? { limit: 100, status: "active" } : undefined,
      });
      return list(data, key).flatMap(row => {
        const id = safeId(row.id);
        const name = text(row.name ?? row.accountName);
        const balance = key === "wallets" ? minorAmount(row.balance) : undefined;
        return id && name ? [{ id, name, balance: balance === undefined ? undefined : money(balance, displayCurrency) }] : [];
      });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) redirect("/api/auth/expired");
      return null;
    }
  }
  const [wallets, beneficiaries] = await Promise.all([load("wallets"), load("beneficiaries")]);
  return { wallets, beneficiaries };
}

export async function setRuleStatus(id: string, value: unknown) {
  const status = statusSchema.safeParse(value);
  if (!status.success) return { error: "This status is unavailable." };
  return updateRule(id, { status: status.data });
}

export async function deleteRule(id: string) {
  return updateRule(id);
}

async function updateRule(id: string, values?: object) {
  const { token } = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: "This rule is unavailable." };
  const url = `/api/v1/split-rules/${id}`;
  try {
    await backend.request({ url, method: values ? "patch" : "delete", data: values, headers: bearer(token) });
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) redirect("/api/auth/expired");
    if (status === 409) return { error: "This destination already has a split rule." };
    if (status === 422) return { error: "Check the destination and make sure the allocation fits your salary." };
    return { error: values ? "Couldn’t update this rule. Try again." : "Couldn’t delete this rule. Try again." };
  }
  refreshRules();
  return { saved: true };
}

function refreshRules() {
  revalidatePath("/split-rules");
  revalidatePath("/dashboard");
  revalidatePath("/destination");
}
