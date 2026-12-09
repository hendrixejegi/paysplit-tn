import { Suspense } from "react";
import { backend, bearer, requireUser, responseData } from "@/lib/auth-server";

export default function Kyc() {
  return <Suspense fallback={<p role="status" className="p-8">Checking your session…</p>}>
    <KycContent />
  </Suspense>;
}

async function KycContent() {
  const { token } = await requireUser();
  const request = await backend.get("/api/v1/kyc/status", { headers: bearer(token) }).catch(() => null);
  const step = responseData(request?.data).currentStep;
  return <main className="mx-auto max-w-3xl p-8">
    <h1 className="text-3xl font-semibold">Profile &amp; identity verification</h1>
    {typeof step === "string" && <p className="mt-4">Next step: {step.replaceAll("_", " ").toLowerCase()}</p>}
    {!request && <p className="mt-4">Verification progress is temporarily unavailable.</p>}
  </main>;
}
