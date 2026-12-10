"use client";

import { LoadingRegion, WalletShapes } from "@/app/skeleton";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { money } from "@/lib/dashboard";
import type { DestinationItem } from "@/lib/destination-data";
import { destinationQuery } from "@/lib/destination-queries";
import { CreateWalletButton } from "./create-wallet";
import styles from "./dashboard.module.css";

export function DashboardWallets({ initialWallets, currency }: {
  initialWallets?: DestinationItem[];
  currency: string;
}) {
  const { data, isError, isPending, refetch } = useQuery({
    ...destinationQuery("wallets"),
    initialData: initialWallets,
  });
  if (data?.length) return <ul className={styles.walletList}>{data.slice(0, 3).map(wallet => {
    const category = wallet.category ?? "";
    const vacation = /travel|vacation/i.test(category);
    const emergency = /emergency|health/i.test(category);
    const theme = vacation ? "travel" : emergency ? "emergency" : "other";
    const icon = vacation ? "Airplane" : emergency ? "Health" : "Wallet";
    return <li key={wallet.id} className={styles.wallet} data-category={theme}>
      <span className={styles.walletIcon}><Image src={`/dashboard/VuesaxLinear${icon}.svg`} width={27} height={27} alt="" /></span>
      <span className={styles.walletLabel}><strong>{wallet.name}</strong>{category && <small>{category}</small>}</span>
      <span className={styles.walletBalance}>{money(wallet.balance, wallet.currency ?? currency)}</span>
    </li>;
  })}</ul>;
  if (isPending) return <LoadingRegion label="wallets"><WalletShapes compact /></LoadingRegion>;
  if (isError) return <p role="alert" className={styles.empty}>
    Wallets are unavailable. <button type="button" onClick={() => void refetch()}>Retry</button>
  </p>;
  return <div className={styles.emptyState}>
    <strong>No wallet yet</strong>
    <p>You have no wallet to display yet. Create a wallet.</p>
    <CreateWalletButton compact />
  </div>;
}
