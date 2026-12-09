import "server-only";
import { createHmac } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { cookieOptions, sessionCookie } from "./auth-server";

export const kycCountryCookie = "paysplit_kyc_country";

export function encodeKycCountry(countryCode: string, accessToken: string) {
  const signature = createHmac("sha256", accessToken).update(countryCode).digest("base64url");
  return `${countryCode}.${signature}`;
}

export function readKycCountry(value: string | undefined, accessToken: string) {
  const countryCode = value?.slice(0, 2);
  return countryCode && /^[A-Z]{2}$/.test(countryCode) &&
    encodeKycCountry(countryCode, accessToken) === value ? countryCode : undefined;
}

export function sameOriginKycRequest(request: NextRequest) {
  const origin = URL.parse(request.headers.get("origin") ?? "");
  return origin && ["http:", "https:"].includes(origin.protocol) &&
    origin.host === request.headers.get("host") && request.headers.get("sec-fetch-site") !== "cross-site";
}

export function expiredKycSession() {
  const response = NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set(kycCountryCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
