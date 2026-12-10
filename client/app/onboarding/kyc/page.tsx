import { Suspense } from "react";
import { KycSkeleton } from "@/app/skeleton";
import { isVerifiedUser } from "@/lib/onboarding-server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { KycShell } from "./kyc-shell";
import { backend, requireUser, responseData } from "@/lib/auth-server";
import { kycCountries } from "@/lib/kyc-profile";
import { kycCountryCookie, readKycCountry } from "@/lib/kyc-server";
import { ProfileBasics } from "./profile-basics";

export default function Kyc() {
  return <Suspense fallback={<KycSkeleton step={0} />}>
    <KycContent />
  </Suspense>;
}

async function KycContent() {
  const { token, data } = await requireUser();
  const user = data.user ? responseData(data.user) : data;
  if (await isVerifiedUser(token, data.onboarding ?? user.onboarding)) redirect("/dashboard");
  const savedCountry = readKycCountry((await cookies()).get(kycCountryCookie)?.value, token) ?? user.countryCode;
  const response = await backend.get("/api/v1/kyc/countries").catch(() => null);
  const countries = kycCountries.safeParse(response?.data);

  return <KycShell step={0} headingId="profile-basics-title" firstName={typeof user.firstName === "string" ? user.firstName : undefined}>
    <ProfileBasics countries={countries.success ? countries.data : []}
      savedCountry={typeof savedCountry === "string" ? savedCountry : undefined}
      savedPhone={typeof user.phoneNumber === "string" ? user.phoneNumber : undefined} />
  </KycShell>;
}
