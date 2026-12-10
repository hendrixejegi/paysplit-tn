import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { cashFlowData, cashFlowDate } from "@/lib/dashboard-cash-flow";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  const query = new URL(request.url).searchParams;
  const from = cashFlowDate(query.get("from"));
  const to = cashFlowDate(query.get("to"));
  try {
    const { data } = await backend.get<unknown>("/api/v1/dashboard/cash-flow", {
      headers: bearer(token), signal: request.signal, params: { from, to },
    });
    return Response.json(cashFlowData(data, new Date(), from, to), { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
