"use client";

import { AllocationShape, LoadingRegion, LoadingStatus, TableSkeletonRows } from "@/app/skeleton";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { readQuery } from "@/lib/client-query";
import { amount, dateLabel, list, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import dash from "../dashboard/dashboard.module.css";
import table from "../transactions/transactions.module.css";
import { ruleDetails } from "./rule-details";
import styles from "./split-rules.module.css";

const tabs = [["all", "All"], ["active", "Active"], ["paused", "Paused"]] as const;
const colors = ["#2da4ef", "#17bdbd", "#171918", "#0b637b", "#244598"];
const limit = 10;
const actions = ["status", "edit", "delete"] as const;

function RuleActionIcon({ action, paused }: { action: (typeof actions)[number]; paused: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {action === "status" && (paused
      ? <path d="m9 5 11 7-11 7z" />
      : <path d="M8 5h2v14H8zM14 5h2v14h-2z" />)}
    {action === "edit" && <>
      <path d="M11 4H8a5 5 0 0 0-5 5v7a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5v-3" />
      <path d="m10 13-.6 3.1 3.1-.6 7.6-7.6a2.2 2.2 0 0 0-3.1-3.1L10 13ZM15.8 6.7l3.1 3.1" />
    </>}
    {action === "delete" && <path d="M3 6h18M9 6V4h6v2M5 6l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13M10 10v6m4-6v6" />}
  </svg>;
}

export function RuleListPanel({ page, status, search, displayCurrency, initialHistory, initialSummary }: {
  page: number; status: string; search?: string; displayCurrency: string;
  initialHistory?: unknown; initialSummary?: unknown;
}) {
  function href(changes: Record<string, string | undefined> = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      status: status === "all" ? undefined : status, search, page: page > 1 ? String(page) : undefined, ...changes,
    })) if (value) params.set(key, value);
    return params.size ? `/split-rules?${params}` : "/split-rules";
  }
  const params = new URLSearchParams({ status, page: String(page) });
  if (search) params.set("search", search);
  const history = useQuery({
    queryKey: ["split-rules", "history", status, search ?? "", page],
    queryFn: ({ client, signal }) => readQuery<unknown>(`/api/split-rule-data/history?${params}`, client, signal),
    initialData: initialHistory,
  });
  const summary = useQuery({
    queryKey: ["split-rules", "summary"],
    queryFn: ({ client, signal }) => readQuery<unknown>("/api/split-rule-data/summary", client, signal),
    initialData: initialSummary,
  });
  const summaryData = record(unwrap(summary.data));
  const rows = list(history.data, "rules");
  const response = record(history.data);
  const pagination = record(response.pagination ?? record(response.data).pagination);
  const total = amount(pagination.total);
  const pages = Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / limit)));
  const visiblePages = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <>
        {summary.isPending ? <LoadingRegion label="allocation summary"><AllocationShape /></LoadingRegion> :
          <AllocationSummary summary={summaryData} currency={displayCurrency} unavailable={summary.isLoadingError} />}
        {summary.isLoadingError && <button type="button" onClick={() => void summary.refetch()}>Retry loading summary</button>}
        <section className={table.panel} aria-labelledby="rule-list-title">
          <header className={table.panelHeader}>
            <h2 id="rule-list-title">All Salary Rules</h2>
            <div className={table.controls}>
              <form action="/split-rules" role="search" className={dash.search}>
                <Image src="/dashboard/VuesaxLinearSearchNormal.svg" width={18} height={18} alt="" />
                <input name="search" id="rule-search" aria-label="Search split rules" placeholder="Search" maxLength={100} defaultValue={search} />
                {status !== "all" && <input type="hidden" name="status" value={status} />}
                <button className="sr-only" type="submit">Search</button>
              </form>
              <nav aria-label="Filter split rules" className={table.tabs}>
                {tabs.map(([key, title]) => <Link key={key} aria-current={key === status ? "true" : undefined}
                  href={href({ status: key === "all" ? undefined : key, page: undefined })}>{title}</Link>)}
              </nav>
            </div>
          </header>
          {history.isPending && <LoadingStatus label="split rules" />}
          <div className={`${table.tableWrap} ${styles.rulesTable}`}><table aria-busy={history.isPending}>
            <thead><tr>{["Rule Name", "Destination", "Method", "Date Created", "Allocated This Month", "Action"].map(title =>
              <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>{history.isPending ? <TableSkeletonRows columns={6} /> : rows.length ? rows.map((row, index) => {
              const id = safeId(row.id ?? row.ruleId);
              const entry = ruleDetails(row, id ?? "");
              const titles = { status: entry.status === "paused" ? "Resume" : "Pause", edit: "Edit", delete: "Delete" };
              return <tr key={id ?? index}>
                <td>{entry.name}{entry.status === "paused" && <span className={styles.paused}>Paused</span>}</td>
                <td>{entry.destination}</td>
                <td>{entry.method === "percentage" && entry.value !== undefined ? `${entry.value}%` : money(entry.value, displayCurrency)}</td>
                <td>{dateLabel(row.createdAt ?? row.dateCreated, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</td>
                <td>{money(minorAmount(row.allocatedThisMonth ?? row.allocatedThisMonthAmount), displayCurrency)}</td>
                <td>{id && <div className={styles.rowActions}>
                  {actions.map(action => <Link key={action} href={href({ mode: action, id })} scroll={false} prefetch={false}
                    aria-label={`${titles[action]} ${entry.name}`} title={titles[action]}>
                    <RuleActionIcon action={action} paused={entry.status === "paused"} />
                  </Link>)}
                </div>}</td>
              </tr>;
            }) : <tr><td colSpan={6} className={table.empty}>{history.isLoadingError ? "Split rules are unavailable." : "No split rules to display."}</td></tr>}</tbody>
          </table></div>
          <footer className={table.panelFooter}>
            {!history.isPending && <p>Showing {rows.length}{total === undefined ? "" : ` of ${total.toLocaleString("en-NG")}`} rules</p>}
            {history.isLoadingError && <button type="button" onClick={() => void history.refetch()}>Retry loading rules</button>}
            {pages > 1 && <nav aria-label="Split rule pages" className={table.pagination}>
              {page > 1 && <Link aria-label="Previous page" href={href({ page: String(page - 1) })}>‹</Link>}
              {visiblePages.map((value, index) => <span key={value}>
                {index > 0 && value - visiblePages[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <Link href={href({ page: String(value) })} aria-current={value === page ? "page" : undefined}>{value}</Link>
              </span>)}
              {page < pages && <Link aria-label="Next page" href={href({ page: String(page + 1) })}>›</Link>}
            </nav>}
          </footer>
        </section>
  </>;
}

function AllocationSummary({ summary, currency, unavailable }: { summary: Record<string, unknown>; currency: string; unavailable: boolean }) {
  const baseline = amount(summary.monthlySalaryBaseline ?? summary.baselineSalary ?? summary.salaryBaseline ?? summary.monthlySalary);
  const allocated = amount(summary.totalAllocated ?? summary.allocatedAmount);
  const remainder = amount(summary.remainder ?? summary.remaining ?? summary.spendAccountRemainder)
    ?? (baseline !== undefined && allocated !== undefined ? baseline - allocated : undefined);
  const percent = amount(summary.allocatedPercent ?? summary.percentOfSalary ?? summary.allocationPercent)
    ?? (baseline && allocated !== undefined ? allocated / baseline * 100 : undefined);
  const segments = list(summary.allocationBar ?? summary.segments, "segments").flatMap((row, index) => {
    const name = text(row.label ?? row.name ?? row.destinationName);
    const value = amount(row.percent ?? row.percentage) ?? (baseline ? (amount(row.amount ?? row.allocatedAmount) ?? 0) / baseline * 100 : 0);
    const color = text(row.color);
    return name && value > 0 ? [{ name, value, color: color && /^#[a-f\d]{6}$/i.test(color) ? color : colors[index % colors.length] }] : [];
  });
  const visible = segments.length ? segments : percent && percent > 0 ? [{ name: "Allocated", value: percent, color: colors[0] }] : [];
  return <section className={styles.summary} aria-label="Salary allocation summary">
    {unavailable ? <p role="alert">Salary allocation summary is unavailable.</p> : <>
      <dl className={styles.figures}>
        <div><dt>Monthly Salary Baseline</dt><dd>{money(minorAmount(baseline), currency)}</dd></div>
        <div><dt>Total Allocated</dt><dd>{money(minorAmount(allocated), currency)}</dd></div>
        <div><dt>Spend Account Remainder</dt><dd>{money(minorAmount(remainder), currency)}</dd></div>
      </dl>
      <div className={styles.progressLabel}>
        <p>Allocation Progress{percent !== undefined && <strong> {new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(percent)}% of salary</strong>}</p>
        {remainder !== undefined && <p>{money(minorAmount(Math.abs(remainder)), currency)} {remainder < 0 ? "over baseline" : "unallocated"}</p>}
      </div>
      <div className={styles.progressBar} aria-hidden="true">
        {visible.map(({ name, value, color }, index) => <span key={`${name}-${index}`} style={{ flexBasis: `${Math.min(100, value)}%`, backgroundColor: color }} />)}
      </div>
      <ul className={styles.legend}>
        {visible.map(({ name, color }, index) => <li key={`${name}-${index}`}><span style={{ backgroundColor: color }} />{name}</li>)}
        <li><span />Spend Balance</li>
      </ul>
    </>}
  </section>;
}
