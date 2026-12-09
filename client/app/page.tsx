import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import { Landing } from "./landing";

export default function Home({ searchParams }: PageProps<"/">) {
  return <Suspense fallback={<p role="status" className="p-8">Checking your session…</p>}>
    <LandingWithAuth searchParams={searchParams} />
  </Suspense>;
}

async function LandingWithAuth({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  if (await getSession()) redirect("/dashboard");
  const { auth } = await searchParams;
  return <Landing openLogin={auth === "login"} />;
}
