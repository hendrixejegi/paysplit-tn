"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { csvUrl } from "./transaction-table";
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

export function TransactionDetail({ receipt, returnTo, triggerId }: {
  receipt: Receipt | null; returnTo: string; triggerId: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    dialog.current?.close();
    document.getElementById(triggerId)?.focus();
    router.replace(returnTo, { scroll: false });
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

  return <dialog ref={dialog} className={`auth-dialog ${styles.dialog}`} aria-labelledby="transaction-detail-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className={styles.dialogHeader}>
      <h2 id="transaction-detail-title">Transaction Details</h2>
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
      </> : <p role="alert">Transaction details are unavailable.</p>}
    </div>
    {csv && <footer className={styles.dialogFooter}>
      <a href={csvUrl(csv)} download="paysplit-transaction.csv">
        <Image src="/dashboard/VuesaxLinearExport.svg" width={18} height={18} alt="" /> Export
      </a>
    </footer>}
  </dialog>;
}
