"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [warning, setWarning] = useState("");
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
    mutationCache: new MutationCache({
      onSuccess(result) {
        if (result && typeof result === "object" && "warning" in result && typeof result.warning === "string") {
          setWarning(result.warning);
        }
      },
    }),
  }));
  return <QueryClientProvider client={client}>
    {children}
    {warning && <div className="fixed right-4 bottom-4 left-4 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg">
      <p role="status">{warning}</p>
      <button type="button" className="underline" onClick={() => setWarning("")}>Dismiss</button>
    </div>}
  </QueryClientProvider>;
}
