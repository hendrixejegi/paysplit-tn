import axios from "axios";
import { cookies } from "next/headers";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";

export async function GET(request: Request, { params }: RouteContext<"/api/split-rule-data/[part]">) {
  const headers = { "Cache-Control": "private, no-store" };
  const { part } = await params;
  if (part !== "history" && part !== "summary") return new Response(null, { status: 404, headers });
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  const query = new URL(request.url).searchParams;
  const page = Number(query.get("page"));
  const status = ["all", "active", "paused"].find(value => value === query.get("status")) ?? "all";
  const search = query.get("search")?.trim().slice(0, 100) || undefined;
  try {
    const { data } = await backend.get<unknown>(part === "summary" ? "/api/v1/split-rules/summary" : "/api/v1/split-rules", {
      headers: bearer(token), signal: request.signal,
      params: part === "history" ? { page: Number.isSafeInteger(page) && page > 0 ? page : 1, limit: 10, status, search } : undefined,
    });
    return Response.json(data, { headers });
  } catch (error) {
    const status = axios.isAxiosError(error) && error.response?.status === 401 ? 401 : 502;
    return new Response(null, { status, headers });
  }
}
