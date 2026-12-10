"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { ruleSchema, type Allocation } from "@/lib/split-rule-validation";
import { validateRuleBudget } from "@/lib/split-rule-budget";
import { saveSetupRule } from "../dashboard/setup-actions";

const idSchema = z.uuid();
const statusSchema = z.enum(["active", "paused"]);

export async function saveRule(id: string | undefined, values: unknown) {
  const parsed = ruleSchema.safeParse(values);
  if (!parsed.success) return { error: "Check the rule name, priority, destination, and allocation." };
  if (!id) {
    const result = await saveSetupRule(parsed.data);
    if (result.expired) redirect("/api/auth/expired");
    if (result.saved) refreshRules();
    return result;
  }
  const { destinationId, destinationType, ...fields } = parsed.data;
  return updateRule(id, { ...fields, destinationType, [destinationType === "wallet" ? "walletId" : "beneficiaryId"]: destinationId }, { allocation: fields });
}

export async function setRuleStatus(id: string, value: unknown) {
  const status = statusSchema.safeParse(value);
  if (!status.success) return { error: "This status is unavailable." };
  return updateRule(id, { status: status.data }, status.data === "active" ? {} : undefined);
}

export async function deleteRule(id: string) {
  return updateRule(id);
}

async function updateRule(id: string, values?: object, check?: { allocation?: Allocation }) {
  const { token } = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: "This rule is unavailable." };
  const budget = check ? await validateRuleBudget(token, { id, ...check }) : {};
  if (budget.expired) redirect("/api/auth/expired");
  if (budget.error) return { error: budget.error };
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
  return { saved: true, warning: budget.warning };
}

function refreshRules() {
  revalidatePath("/split-rules");
  revalidatePath("/dashboard");
  revalidatePath("/destination");
}
