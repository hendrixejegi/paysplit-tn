"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { record, text, unwrap } from "@/lib/dashboard";

const wallet = z.object({
  name: z.string().trim().min(1).max(60),
  categoryId: z.uuid(),
  accentColor: z.enum(["blue", "green", "orange", "purple", "red", "yellow", "teal", "pink"]),
  targetAmount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
});

export async function createDashboardWallet(formData: FormData) {
  const { token } = await requireUser();
  const target = formData.get("targetAmount");
  const input = wallet.safeParse({
    name: formData.get("name"), categoryId: formData.get("categoryId"), accentColor: formData.get("accentColor"),
    targetAmount: target === null ? undefined : Number(target),
  });
  if (!input.success) return { error: "Enter a wallet name and choose a category and colour." };
  let walletId: string | undefined;
  try {
    const { data } = await backend.post("/api/v1/wallets", input.data, { headers: bearer(token) });
    const response = record(unwrap(data));
    walletId = text(record(response.wallet ?? response).id);
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 409) return { error: "You already have a wallet with that name." };
    if (status === 422) return { error: "Choose an available category and try again." };
    if (status === 403) return { error: "Your account cannot create a wallet yet." };
    return { error: "Couldn’t create the wallet. Try again." };
  }
  revalidatePath("/dashboard");
  revalidatePath("/destination");
  return { error: "", walletId };
}
