import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { record, unwrap } from "@/lib/dashboard";
import { notificationSettings } from "@/lib/profile-settings";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  try {
    const { data } = await backend.get<unknown>("/api/v1/users/me/notification-preferences", {
      headers: bearer(token), signal: request.signal,
    });
    const payload = unwrap(data);
    const parsed = notificationSettings.safeParse(record(payload).preferences ?? payload);
    return parsed.success ? Response.json(parsed.data, { headers }) : new Response(null, { status: 502, headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
