"use client";

import { LoadingStatus, TableSkeletonRows } from "@/app/skeleton";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import type { beneficiaryHistory } from "@/lib/beneficiary-history";
import { readQuery } from "@/lib/client-query";
import table from "../transactions/transactions.module.css";
import styles from "./destination.module.css";

type History = ReturnType<typeof beneficiaryHistory>;
const actions = [["view", "View"], ["edit", "Edit"], ["remove", "Remove"]] as const;

function ActionIcon({ action }: { action: (typeof actions)[number][0] }) {
  if (action === "view") {
    return <Image src="/dashboard/VuesaxLinearEye.svg" width={18} height={18} alt="" />;
  }
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {action === "edit" ? <>
      <path d="M11 4H8a5 5 0 0 0-5 5v7a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5v-3" />
      <path d="m10 13-.6 3.1 3.1-.6 7.6-7.6a2.2 2.2 0 0 0-3.1-3.1L10 13ZM15.8 6.7l3.1 3.1" />
    </> : <>
      <path d="M3 6h18M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5 6l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13M10 10v6m4-6v6" />
    </>}
  </svg>;
}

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
    {isPending && <LoadingStatus label="beneficiaries" />}
    <div className={table.tableWrap}><table aria-busy={isPending}>
      <thead><tr>{["Recipient / Entity", "Bank Name", "Account Number", "Category", "Next split", "Action"].map(label =>
        <th scope="col" key={label} className={label === "Action" ? styles.actionColumn : undefined}>{label}</th>)}</tr></thead>
      <tbody>{isPending ? <TableSkeletonRows columns={6} /> : rows.length ? rows.map((row, index) => <tr key={row.id ?? index}>
        <td>{row.name}</td><td>{row.bank}</td><td>{row.account}</td>
        <td><span className={table.category}>{row.category}</span></td><td className={styles.nextSplit}>{row.nextSplit}</td>
        <td>{row.id && <div className={styles.rowActions}>
          {actions.map(([action, label]) =>
            <Link key={action} href={href(page, action, row.id)} scroll={false} prefetch={false}
              aria-label={`${label} ${row.name}`} title={label}><ActionIcon action={action} /></Link>)}
        </div>}</td>
      </tr>) : <tr><td colSpan={6} className={table.empty}>
        {isLoadingError ? <button type="button" onClick={() => void refetch()}>Retry loading beneficiaries</button>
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
