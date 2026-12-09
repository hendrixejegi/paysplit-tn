"use server";

import axios from "axios";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cookies } from "next/headers";
import { backend, bearer, cookieOptions, requireUser, responseData, sessionCookie } from "@/lib/auth-server";
import { encodeKycCountry, kycCountryCookie, readKycCountry } from "@/lib/kyc-server";
import { kycProfile } from "@/lib/kyc-profile";
import { notificationSettings, passwordChange } from "@/lib/profile-settings";

export async function saveNotificationSettings(values: unknown) {
  const { token } = await requireUser();
  const input = notificationSettings.safeParse(values);
  if (!input.success) return { error: "Check your preferences and try again." };
  try {
    await backend.put("/api/v1/users/me/notification-preferences", input.data, { headers: bearer(token) });
  } catch (problem) {
    if (axios.isAxiosError(problem) && problem.response?.status === 401) redirect("/api/auth/expired");
    return { error: "Couldn’t save your preferences. Try again." };
  }
  revalidatePath("/profile");
  return { error: "" };
}

export async function changeProfilePassword(values: unknown) {
  const { token } = await requireUser();
  const input = passwordChange.safeParse(values);
  if (!input.success) return { error: input.error.issues[0].message };
  let data: unknown;
  try {
    ({ data } = await backend.post("/api/v1/auth/password/change", input.data, { headers: bearer(token) }));
  } catch (problem) {
    if (axios.isAxiosError(problem)) {
      const status = problem.response?.status;
      if (status === 401 && responseData(problem.response?.data).code === "INVALID_CURRENT_PASSWORD") {
        return { error: "Your current password is incorrect." };
      }
      if (status === 401) redirect("/api/auth/expired");
      if (status === 409) return { error: "Choose a different new password." };
    }
    return { error: "Couldn’t change your password. Try again." };
  }
  const response = responseData(data);
  const replacement = response.accessToken ?? response.token;
  const jar = await cookies();
  if (typeof replacement !== "string" || !replacement.trim() || /\s/.test(replacement)) {
    jar.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
    jar.set(kycCountryCookie, "", { ...cookieOptions, maxAge: 0 });
    redirect("/?auth=login");
  }
  const country = readKycCountry(jar.get(kycCountryCookie)?.value, token);
  jar.set(sessionCookie, replacement, cookieOptions);
  if (country) jar.set(kycCountryCookie, encodeKycCountry(country, replacement), cookieOptions);
  return { error: "" };
}

const name = z.string().trim().min(1).max(100);
const personalDetails = z.object({
  firstName: name.optional(),
  lastName: name.optional(),
  phoneNumber: kycProfile.shape.phoneNumber.optional(),
});

export async function savePersonalDetails(values: unknown) {
  const { token } = await requireUser();
  const input = personalDetails.safeParse(values);
  if (!input.success) {
    const fields = input.error.flatten().fieldErrors;
    return { error: "Check your details and try again.", fields };
  }
  if (!Object.values(input.data).some((value) => value !== undefined)) {
    return { error: "", fields: {} };
  }
  try {
    await backend.patch("/api/v1/users/me", input.data, { headers: bearer(token) });
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) redirect("/api/auth/expired");
    if (status === 409) return { error: "Names are locked after KYC approval.", fields: {} };
    if (status === 422) return { error: "", fields: { phoneNumber: ["Enter a valid phone number for your KYC country."] } };
    return { error: "Couldn’t save your details. Try again.", fields: {} };
  }
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/onboarding/kyc");
  return { error: "", fields: {} };
}
