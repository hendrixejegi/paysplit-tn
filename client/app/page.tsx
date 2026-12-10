import { Suspense } from "react";
import { LandingSkeleton } from "@/app/skeleton";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import { Landing } from "./landing";

export default function Home({ searchParams }: PageProps<"/">) {
  return <Suspense fallback={<LandingSkeleton />}>
    <LandingWithAuth searchParams={searchParams} />
  </Suspense>;
}

async function LandingWithAuth({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  if (await getSession()) redirect("/dashboard");
  const { auth } = await searchParams;
  return <Landing openLogin={auth === "login"} />;
}
