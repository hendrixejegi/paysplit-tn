"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { beneficiaryHistory } from "@/lib/beneficiary-history";
import { readQuery } from "@/lib/client-query";
import table from "../transactions/transactions.module.css";
import styles from "./destination.module.css";

type History = ReturnType<typeof beneficiaryHistory>;

export function BeneficiaryList({ initial, page, status, search }: {
  initial?: History; page: number; status: string; search?: string;
}) {
  const params = new URLSearchParams({ status, page: String(page) });
  if (search) params.set("search", search);
  const { data, isPending, isLoadingError, refetch } = useQuery({
    queryKey: ["beneficiary-history", status, search ?? "", page],
    queryFn: ({ client, signal }) => readQuery<History>(`/api/beneficiary-history?${params}`, client, signal),
    initialData: initial,
  });
  function href(nextPage: number, mode?: string, id?: string) {
    const query = new URLSearchParams({ tab: "beneficiary" });
    if (mode !== "view") {
      if (status !== "all") query.set("filter", status);
      if (search) query.set("search", search);
      if (nextPage > 1) query.set("page", String(nextPage));
    }
    if (mode && id) {
      query.set("mode", mode);
      query.set("id", id);
    }
    return `/destination?${query}`;
  }
  const rows = data?.rows ?? [];
  const pages = data?.pages ?? 1;
  const visible = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <>
    <div className={table.tableWrap}><table>
      <thead><tr>{["Recipient / Entity", "Bank Name", "Account Number", "Category", "Next split", "Action"].map(label =>
        <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((row, index) => <tr key={row.id ?? index}>
        <td>{row.name}</td><td>{row.bank}</td><td>{row.account}</td>
        <td><span className={table.category}>{row.category}</span></td><td>{row.nextSplit}</td>
        <td>{row.id && <div className={styles.rowActions}>
          {([["view", "View", "◉"], ["edit", "Edit", "✎"], ["remove", "Remove", "×"]] as const).map(([action, label, icon]) =>
            <Link key={action} href={href(page, action, row.id)} scroll={false} prefetch={false}
              aria-label={`${label} ${row.name}`} title={label}><span aria-hidden="true">{icon}</span></Link>)}
        </div>}</td>
      </tr>) : <tr><td colSpan={6} className={table.empty}>
        {isPending ? <span role="status">Loading beneficiaries…</span>
          : isLoadingError ? <button type="button" onClick={() => void refetch()}>Retry loading beneficiaries</button>
          : "No beneficiaries to display."}
      </td></tr>}</tbody>
    </table></div>
    {data && <footer className={table.panelFooter}>
      <p>Showing {rows.length}{data.total === undefined ? "" : ` of ${data.total.toLocaleString("en-NG")}`} beneficiaries</p>
      {pages > 1 && <nav aria-label="Destination pages" className={table.pagination}>
        {page > 1 && <Link aria-label="Previous page" href={href(page - 1)}>‹</Link>}
        {visible.map((value, index) => <span key={value}>
          {index > 0 && value - visible[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <Link aria-current={value === page ? "page" : undefined} href={href(value)}>{value}</Link>
        </span>)}
        {page < pages && <Link aria-label="Next page" href={href(page + 1)}>›</Link>}
      </nav>}
    </footer>}
  </>;
}
