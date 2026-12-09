"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { backend, bearer, requireUser } from "@/lib/auth-server";

const identifier = z.uuid();
const settings = z.object({
  categoryId: identifier,
  narration: z.string().trim().max(100).nullable(),
  status: z.enum(["active", "paused"]),
});
type SaveResult = { error?: string; expired?: boolean; saved?: boolean };

export async function changeBeneficiary(id: string, values: unknown): Promise<SaveResult> {
  if (!identifier.safeParse(id).success) return { error: "This beneficiary is unavailable." };
  const result = settings.safeParse(values);
  if (!result.success) return { error: "Choose a category and check the narration." };
  return writeBeneficiary(id, result.data);
}

export async function removeBeneficiary(id: string): Promise<SaveResult> {
  if (!identifier.safeParse(id).success) return { error: "This beneficiary is unavailable." };
  return writeBeneficiary(id);
}

async function writeBeneficiary(id: string, values?: z.infer<typeof settings>) {
  const { token } = await requireUser();
  const path = `/api/v1/beneficiaries/${id}`;
  const config = { headers: bearer(token) };
  try {
    if (values) await backend.patch(path, values, config);
    else await backend.delete(path, config);
  } catch (problem) {
    if (axios.isAxiosError(problem) && problem.response?.status === 401) return { expired: true };
    return { error: values ? "Couldn’t update this beneficiary." : "Couldn’t remove this beneficiary." };
  }
  revalidatePath("/destination");
  revalidatePath("/dashboard");
  return { saved: true };
}
