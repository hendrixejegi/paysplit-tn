import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { transactionFilters } from "@/lib/transaction-filters";
import { transactionHistory, transactionPage, transactionPageSize } from "@/lib/transaction-history";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });

  const params = new URL(request.url).searchParams;
  try {
    const { data } = await backend.get<unknown>("/api/v1/transactions", {
      headers: bearer(token), signal: request.signal,
      params: { ...transactionFilters(key => params.get(key)), page: transactionPage(params.get("page")), limit: transactionPageSize },
    });
    return Response.json(transactionHistory(data), { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
