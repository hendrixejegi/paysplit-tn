import axios from "axios";
import { NextResponse } from "next/server";
import { backend, bearer, requireUser } from "@/lib/auth-server";

export async function GET() {
  const { token } = await requireUser();
  try {
    const { data } = await backend.get<ArrayBuffer>("/api/v1/transactions/export", {
      headers: bearer(token), responseType: "arraybuffer",
    });
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="paysplit-transactions.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
    }
    return NextResponse.json({ message: "The statement is temporarily unavailable." }, { status: 503 });
  }
}
