import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { destinationItems } from "@/lib/destination-data";

export async function GET(request: Request, { params }: RouteContext<"/api/rule-destinations/[kind]">) {
  const headers = { "Cache-Control": "private, no-store" };
  const { kind } = await params;
  if (kind !== "wallets" && kind !== "beneficiaries") return new Response(null, { status: 404, headers });

  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  try {
    const { data } = await backend.get<unknown>(`/api/v1/${kind}`, {
      headers: bearer(token),
      params: kind === "beneficiaries" ? { limit: 100, status: "active" } : undefined,
      signal: request.signal,
    });
    return Response.json(destinationItems(data, kind), { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
