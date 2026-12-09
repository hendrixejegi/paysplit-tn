"use client";

export default function AppError({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-3xl p-8">
    <h1 className="text-2xl font-semibold">PaySplit is temporarily unavailable</h1>
    <button className="mt-4 underline" type="button" onClick={reset}>Try again</button>
  </main>;
}
