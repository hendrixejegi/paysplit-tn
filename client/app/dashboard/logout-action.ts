"use server";

import axios from "axios";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backend, bearer, cookieOptions, sessionCookie, setupCookie } from "@/lib/auth-server";
import { kycCountryCookie } from "@/lib/kyc-server";

export async function logoutFromDashboard() {
  const store = await cookies();
  const token = store.get(sessionCookie)?.value;
  if (token) {
    try {
      await backend.post("/api/v1/auth/logout", undefined, { headers: bearer(token) });
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) {
        return { error: "Couldn’t sign out. Try again." };
      }
    }
  }
  for (const name of [sessionCookie, setupCookie, kycCountryCookie]) {
    store.set(name, "", { ...cookieOptions, maxAge: 0 });
  }
  redirect("/");
}
