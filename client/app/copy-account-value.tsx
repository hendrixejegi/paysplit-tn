"use client";

import { useState, type ReactNode } from "react";

export function CopyAccountValue({ value, field = "account number", className, children }: {
  value: string; field?: "account number" | "account ID"; className?: string; children: ReactNode;
}) {
  const [message, setMessage] = useState("");
  return <>
    <button className={className} type="button" aria-label={`Copy ${field}`} onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setMessage(`Copied ${field}.`);
      } catch {
        setMessage(`Couldn’t copy the ${field}.`);
      }
    }}>{children}</button>
    <span className="sr-only" role="status">{message}</span>
  </>;
}
