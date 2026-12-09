import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { backend, bearer, cookieOptions, sessionCookie } from "@/lib/auth-server";
import { kycProfile } from "@/lib/kyc-profile";
import { encodeKycCountry, expiredKycSession, kycCountryCookie, sameOriginKycRequest } from "@/lib/kyc-server";

export async function PUT(request: NextRequest) {
  if (!sameOriginKycRequest(request)) {
    return NextResponse.json({ message: "This request must come from PaySplit." }, { status: 403 });
  }

  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return expiredKycSession();

  const profile = kycProfile.safeParse(await request.json().catch(() => null));
  if (!profile.success) {
    return NextResponse.json({ fields: profile.error.flatten().fieldErrors }, { status: 400 });
  }

  try {
    await backend.put("/api/v1/kyc/profile", profile.data, { headers: bearer(token) });
    const response = NextResponse.json({ saved: true });
    response.cookies.set(kycCountryCookie, encodeKycCountry(profile.data.countryCode, token), cookieOptions);
    return response;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    if (status === 401) return expiredKycSession();
    if (status === 400 || status === 422) {
      return NextResponse.json({ message: "Check that the mobile number is valid for the selected country." }, { status: 400 });
    }
    if (status === 429) {
      return NextResponse.json({ message: "Too many requests. Wait a moment and try again." }, { status });
    }
    return NextResponse.json({ message: "We couldn’t save your profile. Try again." }, { status: 503 });
  }
}
