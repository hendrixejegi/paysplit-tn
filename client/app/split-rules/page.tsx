import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { amount, dateLabel, list, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import { ProfileDialog } from "../dashboard/profile-dialog";
import dash from "../dashboard/dashboard.module.css";
import table from "../transactions/transactions.module.css";
import { RuleDialog, type RuleDetails } from "./rule-dialog";
import styles from "./split-rules.module.css";

const tabs = [["all", "All"], ["active", "Active"], ["paused", "Paused"]] as const;
const colors = ["#2da4ef", "#17bdbd", "#171918", "#0b637b", "#244598"];
const limit = 10;

function ruleDetails(row: Record<string, unknown>, id: string): RuleDetails {
  const destination = record(row.destination ?? row.wallet ?? row.beneficiary);
  const method = row.method === "percentage" ? "percentage" : "fixed";
  const value = amount(row.value);
  return {
    id, name: text(row.name) ?? "Split rule", destinationType: (row.destinationType ?? destination.type) === "beneficiary" ? "beneficiary" : "wallet",
    priority: amount(row.priority), status: text(row.status), method,
    destinationId: safeId(row.destinationId ?? row.walletId ?? row.beneficiaryId ?? destination.id),
    destination: text(row.destinationName ?? destination.name ?? destination.accountName ?? row.destination) ?? "—",
    value: method === "fixed" && value !== undefined ? value / 100 : value,
  };
}

export default function SplitRulesPage({ searchParams }: PageProps<"/split-rules">) {
  return <Suspense fallback={<p className="p-8" role="status">Loading split rules…</p>}><Rules searchParams={searchParams} /></Suspense>;
}

async function Rules({ searchParams }: Pick<PageProps<"/split-rules">, "searchParams">) {
  const { token, data } = await requireUser();
  const query = await searchParams;
  const status = tabs.find(([key]) => key === query.status)?.[0] ?? "all";
  const search = text(query.search)?.trim().slice(0, 100) || undefined;
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const id = safeId(query.id);
  const mode = query.mode === "add" ? "add"
    : id && (query.mode === "edit" || query.mode === "status" || query.mode === "delete") ? query.mode : undefined;
  const editing = mode === "add" || mode === "edit";
  const get = async (path: string, params?: object) => {
    try {
      const response = await backend.get<unknown>(`/api/v1/${path}`, { headers: bearer(token), params });
      return { data: response.data, failed: false };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) redirect("/api/auth/expired");
      return { data: null, failed: true };
    }
  };
  const [summary, history, selected, wallets, beneficiaries, notifications, salary] = await Promise.all([
    get("split-rules/summary"), get("split-rules", { page, limit, status, search }),
    id && mode && mode !== "add" ? get(`split-rules/${id}`) : null,
    editing ? get("wallets") : null, editing ? get("beneficiaries", { limit: 100, status: "active" }) : null,
    get("notifications", { limit: 3 }), get("salary-account"),
  ]);
  const user = record(data.user ?? data);
  const account = record(unwrap(salary.data));
  const firstName = text(user.firstName);
  const fullName = text(user.fullName) ?? ([firstName, text(user.lastName)].filter(Boolean).join(" ") || "Account");
  const alerts = list(notifications.data, "notifications");
  const rows = list(history.data, "rules");
  const response = record(history.data);
  const pagination = record(response.pagination ?? record(response.data).pagination);
  const total = amount(pagination.total);
  const pages = Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / limit)));
  const visiblePages = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  const summaryData = record(unwrap(summary.data));
  const currency = text(summaryData.currency ?? account.currency);
  const displayCurrency = currency && /^[A-Z]{3}$/.test(currency) ? currency : "NGN";
  const selectedPayload = record(unwrap(selected?.data));
  const rule = id && selected?.data ? ruleDetails({ ...selectedPayload, ...record(selectedPayload.rule) }, id) : undefined;
  function href(changes: Record<string, string | undefined> = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ status: status === "all" ? undefined : status, search,
      page: page > 1 ? String(page) : undefined, ...changes })) if (value) params.set(key, value);
    return params.size ? `/split-rules?${params}` : "/split-rules";
  }
  function options(payload: unknown, key: "wallets" | "beneficiaries") {
    return list(payload, key).flatMap(row => {
      const id = safeId(row.id);
      const name = text(row.name ?? row.accountName);
      const balance = key === "wallets" ? minorAmount(row.balance) : undefined;
      return id && name ? [{ id, name, balance: balance === undefined ? undefined : money(balance, displayCurrency) }] : [];
    });
  }

  return <div className={dash.page}>
    <header className={dash.topbar}>
      <Link href="/dashboard" className={dash.brand}><Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit</Link>
      <nav className={dash.nav} aria-label="Main navigation">
        <Link href="/dashboard">Dashboard</Link><Link href="/transactions">Transactions</Link>
        <Link href="/destination">Destination</Link><Link href="/split-rules" aria-current="page">Split Rules</Link>
      </nav>
      <div className={dash.utilities}>
        <a href="#rule-search" className={dash.iconControl} aria-label="Search rules"><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></a>
        <div className={dash.notifications}>
          <button type="button" className={dash.iconControl} popoverTarget="rule-notifications" aria-label="Notifications">
            <Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" />
          </button>
          <div id="rule-notifications" className={dash.notificationList} popover="auto">
            <h2>Notifications</h2>
            {alerts.length ? alerts.map((row, index) => <p key={text(row.id) ?? index}>{text(row.message ?? row.body ?? row.title) ?? "Notification"}</p>)
              : <p>{notifications.failed ? "Notifications are unavailable." : "No notifications yet."}</p>}
          </div>
        </div>
        <ProfileDialog firstName={firstName} fullName={fullName} photo={text(user.profileImageUrl)}
          accountNumber={text(account.accountNumber)} accountName={text(account.accountName)} bankName={text(account.bankName)} />
      </div>
    </header>
    <main className={table.main}>
      <div className={table.overview}>
        <div><h1>Split Rules</h1><nav aria-label="Breadcrumb">
          <Link href="/dashboard">Dashboard</Link><span aria-hidden="true">/</span><span aria-current="page">Split Rules</span>
        </nav></div>
        <Link className="primary" href={href({ mode: "add" })} scroll={false} prefetch={false}>
          <Image src="/dashboard/VuesaxLinearAdd.svg" width={16} height={16} alt="" /> Add New Rule
        </Link>
      </div>
      <div className={table.surface}>
        <AllocationSummary summary={summaryData} currency={displayCurrency} unavailable={summary.failed} />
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
          <div className={table.tableWrap}><table>
            <thead><tr>{["Rule Name", "Destination", "Method", "Date Created", "Allocated This Month", "Action"].map(title =>
              <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>{rows.length ? rows.map((row, index) => {
              const id = safeId(row.id ?? row.ruleId);
              const entry = ruleDetails(row, id ?? "");
              const statusLabel = entry.status === "paused" ? "Resume" : "Pause";
              return <tr key={id ?? index}>
                <td>{entry.name}{entry.status === "paused" && <span className={styles.paused}>Paused</span>}</td>
                <td>{entry.destination}</td>
                <td>{entry.method === "percentage" && entry.value !== undefined ? `${entry.value}%` : money(entry.value, displayCurrency)}</td>
                <td>{dateLabel(row.createdAt ?? row.dateCreated, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</td>
                <td>{money(minorAmount(row.allocatedThisMonth ?? row.allocatedThisMonthAmount), displayCurrency)}</td>
                <td>{id && <div className={styles.rowActions}>
                  {([["status", statusLabel, entry.status === "paused" ? "▶" : "Ⅱ"], ["edit", "Edit", "✎"], ["delete", "Delete", "×"]] as const)
                    .map(([action, title, icon]) => <Link key={action} href={href({ mode: action, id })} scroll={false} prefetch={false}
                      aria-label={`${title} ${entry.name}`} title={title}><span aria-hidden="true">{icon}</span></Link>)}
                </div>}</td>
              </tr>;
            }) : <tr><td colSpan={6} className={table.empty}>{history.failed ? "Split rules are unavailable." : "No split rules to display."}</td></tr>}</tbody>
          </table></div>
          <footer className={table.panelFooter}>
            <p>{history.failed ? "Rules unavailable" : `Showing ${rows.length}${total === undefined ? "" : ` of ${total.toLocaleString("en-NG")}`} rules`}</p>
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
      </div>
      {mode && <RuleDialog key={`${mode}:${id ?? ""}`} mode={mode} rule={rule}
        wallets={options(wallets?.data, "wallets")} beneficiaries={options(beneficiaries?.data, "beneficiaries")} returnTo={href()} />}
    </main>
  </div>;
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
