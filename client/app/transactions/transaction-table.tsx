"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import styles from "./transactions.module.css";

export type TransactionRow = {
  id?: string; href?: string; reference: string; destination: string; category: string;
  date: string; status: string; type: string; tone: "wallet" | "incoming" | "outgoing";
  amount: string; receiptAmount: string;
};

export function csvUrl(rows: string[][]) {
  const csv = rows.map(row => row.map(value => {
    const cell = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${cell.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  return `data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + csv)}`;
}

const columns = ["Reference", "Destination", "Category", "Date", "Status", "Amount"];

export function TransactionTable({ rows, unavailable }: { rows: TransactionRow[]; unavailable: boolean }) {
  const [selected, setSelected] = useState<string[]>([]);
  const selectable = rows.flatMap(row => row.id ? [row.id] : []);
  const selectedRows = rows.filter(row => row.id && selected.includes(row.id));
  const allSelected = selectable.length > 0 && selectedRows.length === selectable.length;
  return <>
    {selectedRows.length > 0 && <div className={styles.selection}>
      <span>{selectedRows.length} selected</span>
      <a href={csvUrl([columns, ...selectedRows.map(row =>
        [row.reference, row.destination, row.category, row.date, row.status, row.amount])])} download="paysplit-selected-transactions.csv">
        Export selected
      </a>
    </div>}
    <div className={styles.tableWrap}>
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Select all transactions on this page" checked={allSelected}
            disabled={!selectable.length} onChange={event => setSelected(event.target.checked ? selectable : [])} /></th>
          {columns.map(column => <th scope="col" key={column}>{column}</th>)}
          <th scope="col"><span className="sr-only">Details</span></th>
        </tr></thead>
        <tbody>{rows.length ? rows.map((row, index) => <tr key={row.id ?? index}>
          <td><input type="checkbox" aria-label={`Select transaction ${row.reference === "—" ? index + 1 : row.reference}`}
            checked={Boolean(row.id && selected.includes(row.id))} disabled={!row.id}
            onChange={event => {
              const id = row.id;
              if (!id) return;
              setSelected(previous => event.target.checked ? [...previous, id] : previous.filter(value => value !== id));
            }} /></td>
          <td>{row.reference}</td>
          <td><span className={styles.destination} data-tone={row.tone}>
            <span className={styles.destinationIcon} aria-hidden="true">↗</span>{row.destination}
          </span></td>
          <td><span className={styles.category}>{row.category}</span></td>
          <td>{row.date}</td>
          <td><span className={styles.status} data-status={row.status.toLowerCase()}>{row.status}</span></td>
          <td className={styles.amount} data-tone={row.tone}>{row.amount}</td>
          <td>{row.href && <Link id={`transaction-${row.id}`} href={row.href} scroll={false} prefetch={false}
            className={styles.rowAction} aria-label={`View transaction details for ${row.reference === "—" ? row.destination : row.reference}`}>
            <Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={18} height={18} alt="" />
          </Link>}</td>
        </tr>) : <tr><td colSpan={8} className={styles.empty}>
          {unavailable ? "Transaction history is temporarily unavailable." : "No transactions to display."}
        </td></tr>}</tbody>
      </table>
    </div>
  </>;
}
