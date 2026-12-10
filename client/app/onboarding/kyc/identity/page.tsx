import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KycSkeleton } from "@/app/skeleton";
import { isVerifiedUser } from "@/lib/onboarding-server";
import { backend, requireUser, responseData } from "@/lib/auth-server";
import { kycCountries } from "@/lib/kyc-profile";
import { kycCountryCookie, readKycCountry } from "@/lib/kyc-server";
import { KycShell } from "../kyc-shell";
import styles from "../profile-basics.module.css";
import { IdentityVerification } from "./identity-verification";

export default function IdentityPage() {
  return <Suspense fallback={<KycSkeleton step={1} />}>
    <IdentityContent />
  </Suspense>;
}

async function IdentityContent() {
  const { token, data } = await requireUser();
  const user = data.user ? responseData(data.user) : data;
  if (await isVerifiedUser(token, data.onboarding ?? user.onboarding)) redirect("/dashboard");
  const savedCountry = readKycCountry((await cookies()).get(kycCountryCookie)?.value, token) ?? user.countryCode;
  if (typeof savedCountry !== "string") redirect("/onboarding/kyc");

  const response = await backend.get("/api/v1/kyc/countries").catch(() => null);
  const countries = kycCountries.safeParse(response?.data);
  const country = countries.success ? countries.data.find(({ code }) => code === savedCountry) : undefined;

  return <KycShell step={1} headingId="identity-title" firstName={typeof user.firstName === "string" ? user.firstName : undefined}>
    {country ? <IdentityVerification country={country} /> : <section className={styles.form}>
      <div>
        <h2 id="identity-title">Select Verification Region</h2>
        <p role="alert" className={styles.feedback}>Verification methods for your country are unavailable.</p>
        <Link href="/onboarding/kyc" className={styles.retry}>Return to Profile Basics</Link>
      </div>
    </section>}
  </KycShell>;
}
