import { Suspense } from "react";
import { Landing } from "./landing";

export default function Home({ searchParams }: PageProps<"/">) {
  return <Suspense fallback={<Landing openLogin={false} />}>
    <LandingWithAuth searchParams={searchParams} />
  </Suspense>;
}

async function LandingWithAuth({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { auth } = await searchParams;
  return <Landing openLogin={auth === "login"} />;
}
