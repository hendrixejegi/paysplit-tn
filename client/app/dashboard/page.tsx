import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth-server";

export default function Dashboard() {
  return <Suspense fallback={<p role="status" className="p-8">Checking your session…</p>}>
    <DashboardContent />
  </Suspense>;
}

async function DashboardContent() {
  await requireUser();
  return <main className="mx-auto max-w-3xl p-8">
    <h1 className="text-3xl font-semibold">Dashboard</h1>
    <Link className="mt-4 inline-block underline" href="/onboarding/kyc">Continue to identity verification</Link>
  </main>;
}
