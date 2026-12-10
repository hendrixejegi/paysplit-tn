import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { beneficiaryHistory, beneficiaryPageSize } from "@/lib/beneficiary-history";
import { transactionPage } from "@/lib/transaction-history";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  const query = new URL(request.url).searchParams;
  const status = ["all", "active", "paused"].find(value => value === query.get("status")) ?? "all";
  try {
    const { data } = await backend.get<unknown>("/api/v1/beneficiaries", {
      headers: bearer(token), signal: request.signal,
      params: {
        status, page: transactionPage(query.get("page")), limit: beneficiaryPageSize,
        search: query.get("search")?.trim().slice(0, 100) || undefined,
      },
    });
    return Response.json(beneficiaryHistory(data), { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
