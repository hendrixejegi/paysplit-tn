import { Suspense } from "react";
import { requireUser, responseData } from "@/lib/auth-server";
import { KycShell } from "../kyc-shell";
import { LivenessCheck } from "./liveness-check";

export default function LivenessPage() {
  return <Suspense fallback={<p role="status" className="p-8">Checking your session…</p>}>
    <LivenessContent />
  </Suspense>;
}

async function LivenessContent() {
  const { data } = await requireUser();
  const user = data.user ? responseData(data.user) : data;
  return <KycShell step={2} headingId="liveness-title" firstName={typeof user.firstName === "string" ? user.firstName : undefined}>
    <LivenessCheck />
  </KycShell>;
}
