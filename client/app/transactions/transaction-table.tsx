"use client";

import Image from "next/image";
import { useState } from "react";
import { csvUrl } from "@/lib/transaction-csv";
import { TransactionDetailTrigger } from "./transaction-detail";
import styles from "./transactions.module.css";

export type TransactionRow = {
  id?: string; reference: string; destination: string; category: string;
  date: string; status: string; type: string; tone: "wallet" | "incoming" | "outgoing";
  amount: string; receiptAmount: string;
};

const columns = ["Reference", "Destination", "Category", "Date", "Status", "Amount"];
const csvRow = (row: TransactionRow) => [row.reference, row.destination, row.category, row.date, row.status, row.amount];

export function TransactionTable({ rows, unavailable, transferHistory = false }: {
  rows: TransactionRow[]; unavailable: boolean; transferHistory?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const selectable = rows.flatMap(row => row.id ? [row.id] : []);
  const selectedRows = rows.filter(row => row.id && selected.includes(row.id));
  const allSelected = selectable.length > 0 && selectedRows.length === selectable.length;
  return <>
    {selectedRows.length > 0 && <div className={styles.selection}>
      <span>{selectedRows.length} selected</span>
      <a href={csvUrl([columns, ...selectedRows.map(csvRow)])} download="paysplit-selected-transactions.csv">
        Export selected
      </a>
    </div>}
    <div className={`${styles.tableWrap} ${transferHistory ? styles.transferHistory : ""}`}>
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Select all transactions on this page" checked={allSelected}
            disabled={!selectable.length} onChange={event => setSelected(event.target.checked ? selectable : [])} /></th>
          {columns.map(column => <th scope="col" key={column}>{column}</th>)}
          <th scope="col"><span className="sr-only">{transferHistory ? "Export" : "Details"}</span></th>
        </tr></thead>
        <tbody>{rows.length ? rows.map((row, index) => <tr key={row.id ?? index}>
          <td><input type="checkbox" aria-label={`Select transaction ${row.reference === "—" ? index + 1 : row.reference}`}
            checked={Boolean(row.id && selected.includes(row.id))} disabled={!row.id}
            onChange={event => {
              const id = row.id;
              if (!id) return;
              setSelected(previous => event.target.checked ? [...previous, id] : previous.filter(value => value !== id));
            }} /></td>
          <td title={row.reference}>{transferHistory && row.id
            ? <TransactionDetailTrigger transactionId={row.id} className={styles.referenceAction} label={`View transaction details for ${row.reference}`}>
              {row.reference}
            </TransactionDetailTrigger>
            : row.reference}</td>
          <td><span className={styles.destination} data-tone={row.tone}>
            <span className={styles.destinationIcon} aria-hidden="true">↗</span><span title={row.destination}>{row.destination}</span>
          </span></td>
          <td><span className={styles.category}>{row.category}</span></td>
          <td title={row.date}>{row.date}</td>
          <td><span className={styles.status} data-status={row.status.toLowerCase()}>{row.status}</span></td>
          <td className={styles.amount} data-tone={row.tone}>{row.amount}</td>
          <td>{transferHistory ? <a className={`${styles.rowAction} ${styles.exportAction}`} href={csvUrl([columns, csvRow(row)])}
            download="paysplit-transaction.csv" aria-label={`Export transaction ${row.reference === "—" ? row.destination : row.reference}`}>
            <Image src="/dashboard/VuesaxLinearExport.svg" width={16} height={16} alt="" />
          </a> : row.id && <TransactionDetailTrigger transactionId={row.id}
            className={styles.rowAction} label={`View transaction details for ${row.reference === "—" ? row.destination : row.reference}`}>
            <Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={18} height={18} alt="" />
          </TransactionDetailTrigger>}</td>
        </tr>) : <tr><td colSpan={8} className={styles.empty}>
          {unavailable ? "Transaction history is temporarily unavailable." : "No transactions to display."}
        </td></tr>}</tbody>
      </table>
    </div>
  </>;
}
