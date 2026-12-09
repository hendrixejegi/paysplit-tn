"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";

const idSchema = z.uuid();
const positiveKobo = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const walletEdit = z.object({
  name: z.string().trim().min(1).max(60),
  categoryId: idSchema.optional(),
  accentColor: z.enum(["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"]).optional(),
  targetAmount: positiveKobo.nullable(),
});
const ruleEdit = z.object({
  method: z.enum(["fixed", "percentage"]),
  value: z.number().positive(),
}).refine(({ method, value }) => method === "fixed" ? positiveKobo.safeParse(value).success : value <= 100 && Number(value.toFixed(2)) === value);

export async function submitWalletDetails(action: "edit" | "move" | "rule", id: string, values: unknown) {
  const { token } = await requireUser();
  if (!idSchema.safeParse(id).success) return { error: "This item is unavailable." };
  const operation = {
    edit: { input: walletEdit, path: `wallets/${id}`, method: "patch" },
    move: { input: z.object({ amount: positiveKobo }), path: `wallets/${id}/move`, method: "post" },
    rule: { input: ruleEdit, path: `split-rules/${id}`, method: "patch" },
  }[action];
  if (!operation) return { error: "This action is unavailable." };
  const input = operation.input.safeParse(values);
  if (!input.success) return { error: "Check the details and try again." };
  try {
    await backend.request({ url: `/api/v1/${operation.path}`, method: operation.method, data: input.data, headers: bearer(token) });
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) redirect("/api/auth/expired");
    if (action === "move") return { error: status === 422 ? "The wallet has insufficient funds for this amount."
      : "Couldn’t confirm the transfer. Check your wallet balance and history before trying again." };
    return { error: "Couldn’t save your changes. Check the details and try again." };
  }
  revalidatePath("/destination");
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  return { saved: true };
}
