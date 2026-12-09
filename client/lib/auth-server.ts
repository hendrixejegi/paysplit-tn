import "server-only";
import axios from "axios";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isExpiredSession } from "./auth";

export const sessionCookie = "paysplit_session";
export const setupCookie = "paysplit_setup";
export const cookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const, path: "/",
};

export const backend = axios.create({
  baseURL: process.env.PAYSPLIT_API_URL ?? "https://paysplit-be-dev-14573850302.europe-west1.run.app",
  timeout: 12_000,
  maxRedirects: 0,
});

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function responseData(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return record.data && typeof record.data === "object" ? responseData(record.data) : record;
}

export async function getSession() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;

  try {
    const response = await backend.get("/api/v1/auth/me", { headers: bearer(token) });
    return { token, data: responseData(response.data) };
  } catch (error) {
    if (axios.isAxiosError(error) && isExpiredSession(error.response?.status)) {
      redirect("/api/auth/expired");
    }
    throw error;
  }
}

export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/?auth=login");
  return session;
}
