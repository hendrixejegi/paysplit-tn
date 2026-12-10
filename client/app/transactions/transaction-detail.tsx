"use client";

import { LoadingRegion, SkeletonBlock } from "@/app/skeleton";

import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { readQuery } from "@/lib/client-query";
import { csvUrl } from "@/lib/transaction-csv";
import styles from "./transactions.module.css";

export type Receipt = {
  amount: string;
  incoming: boolean;
  status: string;
  destination: string;
  type: string;
  timestamp: string;
  reference: string;
};

export function TransactionDetailTrigger({ transactionId, label, className, children }: {
  transactionId: string; label: string; className?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} id={`transaction-${transactionId}`} type="button" className={className}
      aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children}</button>
    {open && <TransactionDetail transactionId={transactionId} onDismiss={() => {
      setOpen(false);
      trigger.current?.focus();
    }} />}
  </>;
}

export function TransactionDetail({ receipt: initialReceipt, transactionId, returnTo, triggerId, onDismiss }: {
  receipt?: Receipt | null; transactionId?: string; returnTo?: string; triggerId?: string; onDismiss?: () => void;
}) {
  const router = useRouter();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const query = useQuery({
    queryKey: ["transaction-detail", transactionId],
    enabled: Boolean(transactionId),
    queryFn: ({ client, signal }) => readQuery<Receipt>(`/api/transaction-detail/${transactionId}`, client, signal),
  });
  const receipt = query.data ?? initialReceipt;
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    dialog.current?.close();
    if (triggerId) document.getElementById(triggerId)?.focus();
    if (returnTo) router.replace(returnTo, { scroll: false });
    onDismiss?.();
  }

  const lines = receipt ? [
    ["Recipient / Destination", receipt.destination],
    ["Destination Type", receipt.type],
    ["Timestamp", receipt.timestamp],
    ["Settlement Reference", receipt.reference],
  ] : [];
  const csv = receipt && [
    ["Amount", receipt.amount], ["Status", receipt.status], ...lines,
  ];

  return <dialog ref={dialog} className={`auth-dialog ${styles.dialog}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className={styles.dialogHeader}>
      <h2 id={titleId}>Transaction Details</h2>
      <button type="button" onClick={close} aria-label="Close transaction details">
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <div className={styles.dialogBody}>
      {receipt ? <>
        <div className={styles.receiptTotal}>
          <p>{receipt.incoming ? "Total Received Amount" : "Total Disbursed Amount"}</p>
          <strong>{receipt.amount}</strong>
          <span className={styles.status} data-status={receipt.status.toLowerCase()}>{receipt.status}</span>
        </div>
        <dl>{lines.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </> : transactionId && query.isPending ? <LoadingRegion label="transaction details">
        <div className={styles.receiptTotal}>
          <SkeletonBlock className="w-36" /><SkeletonBlock className="h-9 w-44" /><SkeletonBlock className="w-16" />
        </div>
        <dl>{["destination", "type", "timestamp", "reference"].map(key => <div key={key}>
          <dt><SkeletonBlock className="w-5/6" /></dt><dd><SkeletonBlock className="ml-auto w-3/4" /></dd>
        </div>)}</dl>
      </LoadingRegion> : <>
        <p role="alert">Transaction details are unavailable.</p>
        {transactionId && <button type="button" onClick={() => void query.refetch()}>Retry</button>}
      </>}
    </div>
    {csv && <footer className={styles.dialogFooter}>
      <a href={csvUrl(csv)} download="paysplit-transaction.csv">
        <Image src="/dashboard/VuesaxLinearExport.svg" width={18} height={18} alt="" /> Export
      </a>
    </footer>}
  </dialog>;
}
