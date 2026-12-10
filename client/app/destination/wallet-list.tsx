"use client";

import { LoadingRegion, WalletShapes } from "@/app/skeleton";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { dateLabel, money } from "@/lib/dashboard";
import type { DestinationItem } from "@/lib/destination-data";
import { destinationQuery } from "@/lib/destination-queries";
import styles from "./destination.module.css";

export function WalletList({ initialWallets }: { initialWallets?: DestinationItem[] }) {
  const { data, isPending, isError, refetch } = useQuery({
    ...destinationQuery("wallets"),
    initialData: initialWallets,
  });
  if (isPending) return <LoadingRegion label="wallets"><WalletShapes /></LoadingRegion>;
  return <div className="mb-5 grid grid-cols-3 gap-4 max-[1000px]:grid-cols-2 max-[620px]:grid-cols-1 [&>p]:col-span-full [&>p]:p-6 [&>p]:text-center [&>p]:text-form-muted">
    {data?.length ? data.map(wallet => <WalletCard key={wallet.id} wallet={wallet} />)
      : isError ? <p role="alert">Wallets are unavailable. <button type="button" onClick={() => void refetch()}>Retry</button></p>
      : <p>You haven’t created any wallets yet.</p>}
  </div>;
}

function WalletCard({ wallet }: { wallet: DestinationItem }) {
  const { name, category, accent, balance, target } = wallet;
  const icon = /travel|vacation/i.test(category ?? "") ? "Airplane" : /emergency|health/i.test(category ?? "") ? "Health" : "Wallet";
  const colors = ["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"];
  const theme = accent && colors.includes(accent) ? accent : icon === "Airplane" ? "green" : icon === "Health" ? "orange" : "purple";
  const currency = wallet.currency ?? "NGN";
  const progress = target && target > 0
    ? Math.min(100, Math.max(0, wallet.progress ?? (balance === undefined ? 0 : balance / target * 100))) : undefined;
  return <article className={styles.wallet} data-theme={theme}>
    <header><span className={styles.walletIcon}><Image src={`/dashboard/VuesaxLinear${icon}.svg`} width={26} height={26} alt="" /></span>
      <div><h2>{name}</h2>{category && <p>{category}</p>}</div><strong>{money(balance, currency)}</strong>
    </header>
    <div className={styles.goal}>
      <div><span>{target && target > 0 ? `Target: ${money(target, currency)}` : "No target amount"}</span>
        {progress !== undefined && <strong>{progress < 100 ? Math.min(99, Math.round(progress)) : 100}%</strong>}</div>
      {progress !== undefined && <span className={styles.goalTrack}>
        <progress max={100} value={progress} aria-label={`${name} target progress`} />
        <span className={styles.goalMarker} style={{ left: `${progress}%` }} aria-hidden="true">
          <Image src="/dashboard/wallet-progress-marker.svg" alt="" width={43} height={43} />
        </span>
      </span>}
    </div>
    <footer><span>Created: {dateLabel(wallet.createdAt)}</span>
      <Link href={`/destination?mode=wallet&id=${wallet.id}`} scroll={false} prefetch={false}
        aria-label={`View wallet ${name}`}>View wallet →</Link></footer>
  </article>;
}
