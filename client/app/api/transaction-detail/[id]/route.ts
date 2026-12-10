import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { record, unwrap } from "@/lib/dashboard";
import { safeId, transaction } from "@/lib/transaction-display";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const id = safeId((await params).id);
  if (!id) return new Response(null, { status: 400, headers });
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  try {
    const { data } = await backend.get<unknown>(`/api/v1/transactions/${id}`, {
      headers: bearer(token), signal: request.signal,
    });
    const response = record(unwrap(data));
    const info = transaction({ ...response, ...record(response.transaction ?? response.receipt) });
    return Response.json({
      amount: info.receiptAmount, incoming: info.tone === "incoming", status: info.status,
      destination: info.destination, type: info.type, timestamp: info.date, reference: info.reference,
    }, { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
