"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readQuery } from "@/lib/client-query";
import type { transactionHistory } from "@/lib/transaction-history";
import { TransactionTable } from "./transaction-table";
import styles from "./transactions.module.css";

type History = ReturnType<typeof transactionHistory>;

export function TransactionHistoryPanel({ params, page, initialHistory }: {
  params: string; page: number; initialHistory?: History;
}) {
  function href(nextPage: number, id?: string) {
    const query = new URLSearchParams(params);
    if (nextPage > 1) query.set("page", String(nextPage));
    if (id) query.set("transaction", id);
    return query.size ? `/transactions?${query}` : "/transactions";
  }

  const { data, isError, isPending, refetch } = useQuery({
    queryKey: ["transaction-history", params, page],
    queryFn: ({ client, signal }) => readQuery<History>(
      `/api/transaction-history?${new URLSearchParams(params)}&page=${page}`, client, signal,
    ),
    initialData: initialHistory,
  });
  if (isPending) return <p className="p-6" role="status">Loading transactions…</p>;
  const rows = data?.rows ?? [];
  const pages = data?.pages ?? 1;
  const visible = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])]
    .filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <>
    <TransactionTable key={href(page)} rows={rows.map(row => ({ ...row, href: row.id ? href(page, row.id) : undefined }))}
      unavailable={isError && !data} />
    <footer className={styles.panelFooter}>
      {isError && !data ? <button type="button" onClick={() => void refetch()}>Retry loading history</button>
        : <p>Showing {rows.length}{data?.total === undefined ? "" : ` of ${data.total.toLocaleString("en-NG")}`} activity entries</p>}
      {pages > 1 && <nav className={styles.pagination} aria-label="Transaction pages">
        {page > 1 && <Link href={href(page - 1)} aria-label="Previous page">‹</Link>}
        {visible.map((value, index) => <span key={value}>
          {index > 0 && value - visible[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <Link href={href(value)} aria-current={value === page ? "page" : undefined}>{value}</Link>
        </span>)}
        {page < pages && <Link href={href(page + 1)} aria-label="Next page">›</Link>}
      </nav>}
    </footer>
  </>;
}
