import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { maxIdentityFileSize, validIdentityFile } from "@/lib/kyc-identity";
import { expiredKycSession, sameOriginKycRequest } from "@/lib/kyc-server";

const failure = (message: string, status: number) => NextResponse.json({ message }, { status });

export async function POST(request: NextRequest) {
  if (!sameOriginKycRequest(request)) return failure("This request must come from PaySplit.", 403);
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return expiredKycSession();
  if (Number(request.headers.get("content-length")) > maxIdentityFileSize + 32 * 1024) {
    return failure("Your selfie must be 2 MB or smaller.", 413);
  }
  const incoming = await request.formData().catch(() => null);
  const selfie = incoming?.get("selfie");
  if (!(selfie instanceof File) || !validIdentityFile(selfie)) {
    return failure("Take a JPEG or PNG selfie up to 2 MB.", 400);
  }

  const body = new FormData();
  body.set("selfie", selfie, selfie.type === "image/png" ? "selfie.png" : "selfie.jpg");
  try {
    await backend.post("/api/v1/kyc/liveness", body, { headers: bearer(token) });
    return NextResponse.json({ approved: true });
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) return expiredKycSession();
    if (status === 409) return failure("Complete Identity Verification before taking a selfie.", 409);
    if (status === 422) return failure("We couldn’t verify your selfie. Face the camera in good lighting and try again.", 422);
    if (status === 429) return failure("Your verification attempt limit has been reached. Try again later.", 429);
    return failure("The verification service is temporarily unavailable. Try again later.", 503);
  }
}
