"use client";

import { useState, type ReactNode } from "react";

export function CopyBeneficiaryAccount({ number, children }: { number: string; children: ReactNode }) {
  const [message, setMessage] = useState("");
  return <>
    <button type="button" aria-label="Copy account number" onClick={async () => {
      try {
        await navigator.clipboard.writeText(number);
        setMessage("Account number copied.");
      } catch {
        setMessage("Couldn’t copy the account number.");
      }
    }}>{children}</button>
    <span className="sr-only" role="status">{message}</span>
  </>;
}
