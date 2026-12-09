import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { identityDocumentTypes, maxIdentityFileSize, nigeriaIdentity, validIdentityFile } from "@/lib/kyc-identity";
import { expiredKycSession, sameOriginKycRequest } from "@/lib/kyc-server";

const errorResponse = (message: string, status: number) => NextResponse.json({ message }, { status });

export async function POST(request: NextRequest, { params }: RouteContext<"/api/kyc/identity/[region]">) {
  if (!sameOriginKycRequest(request)) return errorResponse("This request must come from PaySplit.", 403);
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return expiredKycSession();

  const { region } = await params;
  let payload: FormData | { method: string; idNumber: string };
  if (region === "nigeria") {
    const input = nigeriaIdentity.safeParse(await request.json().catch(() => null));
    if (!input.success) return errorResponse("Choose a method and enter an 11-digit BVN or NIN.", 400);
    payload = input.data;
  } else if (region === "international") {
    const length = Number(request.headers.get("content-length"));
    if (length > 2 * maxIdentityFileSize + 32 * 1024) return errorResponse("Each document must be 2 MB or smaller.", 413);
    const incoming = await request.formData().catch(() => null);
    const method = identityDocumentTypes.safeParse(incoming?.get("documentType"));
    const front = incoming?.get("front");
    const back = incoming?.get("back");
    if (!method.success || !(front instanceof File) || !validIdentityFile(front) ||
        (back != null && (!(back instanceof File) || !validIdentityFile(back)))) {
      return errorResponse("Choose a document type and upload PNG or JPG images up to 2 MB each.", 400);
    }
    payload = new FormData();
    payload.append("documentType", method.data);
    payload.append("front", front);
    if (back instanceof File) payload.append("back", back);
  } else {
    return errorResponse("This verification region is unavailable.", 404);
  }

  try {
    await backend.post(`/api/v1/kyc/identity/${region}`, payload, { headers: bearer(token) });
    return NextResponse.json({ verified: true });
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    if (status === 401) return expiredKycSession();
    if (status === 422) return errorResponse("The details could not be verified. Check that they match your PaySplit account.", 422);
    if (status === 400 || status === 413 || status === 415) {
      return errorResponse("Check your verification details and try again.", status);
    }
    if (status === 429) return errorResponse("Your verification attempt limit has been reached. Try again tomorrow.", 429);
    return errorResponse("The verification service is temporarily unavailable. Try again later.", 503);
  }
}
