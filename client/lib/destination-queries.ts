"use client";

import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { readQuery } from "./client-query";
import type { DestinationItem } from "./destination-data";

type Kind = "wallets" | "beneficiaries";
const destinationsKey = ["rule-destinations"] as const;

export function destinationQuery(kind: Kind) {
  return queryOptions({
    queryKey: [...destinationsKey, kind],
    queryFn: ({ client, signal }) => readQuery<DestinationItem[]>(`/api/rule-destinations/${kind}`, client, signal),
  });
}

export function useInvalidateDestinations() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: destinationsKey }),
    client.invalidateQueries({ queryKey: ["setup", "options"] }),
    client.invalidateQueries({ queryKey: ["beneficiary-history"] }),
  ]);
}
