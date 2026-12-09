import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { amount, dateLabel, list, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { transactionFilters, transactionParams, transactionTabs } from "@/lib/transaction-filters";
import dash from "../dashboard/dashboard.module.css";
import { ProfileDialog } from "../dashboard/profile-dialog";
import { TransactionDetail, type Receipt } from "./transaction-detail";
import { TransactionTable, type TransactionRow } from "./transaction-table";
import styles from "./transactions.module.css";

const limit = 10;
const safeId = (value: unknown) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : undefined;
const label = (value: unknown) => text(value)?.replaceAll("_", " ").replace(/^\p{L}/u, first => first.toUpperCase()) ?? "—";
const timestamp = (value: unknown) => dateLabel(value, {
  month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
});

function transaction(row: Record<string, unknown>): TransactionRow {
  const destination = record(row.destination);
  const type = text(row.destinationType ?? destination.type ?? row.type)?.toLowerCase();
  const currency = text(row.currency);
  const signed = minorAmount(row.signedAmount);
  const total = signed ?? minorAmount(row.amount ?? row.totalDisbursedAmount ?? row.disbursedAmount);
  const incoming = row.direction === "in" || type === "salary" || (signed ?? 0) > 0;
  return {
    id: safeId(row.id ?? row.transactionId),
    reference: text(row.settlementReference ?? row.reference) ?? "—",
    destination: text(row.destinationName ?? destination.name ?? row.recipientName ?? row.accountName ?? row.destination ?? row.narration) ?? "—",
    category: text(record(row.category).name ?? row.categoryName ?? row.category) ?? "—",
    date: timestamp(row.timestamp ?? row.date ?? row.createdAt),
    status: label(row.status),
    type: label(type),
    tone: incoming ? "incoming" : type === "wallet" ? "wallet" : "outgoing",
    amount: money(total, currency && /^[A-Z]{3}$/.test(currency) ? currency : "NGN"),
    receiptAmount: money(total === undefined ? undefined : Math.abs(total), currency && /^[A-Z]{3}$/.test(currency) ? currency : "NGN"),
  };
}

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return <Suspense fallback={<p className="p-8" role="status">Loading transactions…</p>}>
    <Transactions searchParams={searchParams} />
  </Suspense>;
}

async function Transactions({ searchParams }: Pick<PageProps<"/transactions">, "searchParams">) {
  const { token, data } = await requireUser();
  const query = await searchParams;
  const filters = transactionFilters(key => query[key]);
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const selectedId = safeId(query.transaction);
  const get = async (path: string, params?: object) => {
    try {
      return { data: (await backend.get<unknown>(`/api/v1/${path}`, { headers: bearer(token), params })).data, failed: false };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) redirect("/api/auth/expired");
      return { data: null, failed: true };
    }
  };
  const [history, detail, alerts, profile, salaryAccount] = await Promise.all([
    get("transactions", { ...filters, page, limit }),
    selectedId ? get(`transactions/${selectedId}`) : null,
    get("notifications", { limit: 3 }),
    get("users/me/profile"),
    get("salary-account"),
  ]);
  const payload = record(history.data);
  const pagination = record(payload.pagination ?? record(payload.data).pagination);
  const rows = list(history.data, "transactions").map(transaction);
  const total = amount(pagination.total);
  const pages = Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / limit)));
  const params = transactionParams(filters);

  function href(changes: Record<string, string | undefined> = {}) {
    const next = new URLSearchParams(params);
    if (page !== 1) next.set("page", String(page));
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return next.size ? `/transactions?${next}` : "/transactions";
  }

  let receipt: Receipt | null = null;
  if (detail && !detail.failed && detail.data) {
    const response = record(unwrap(detail.data));
    const info = transaction({ ...response, ...record(response.transaction ?? response.receipt) });
    receipt = { amount: info.receiptAmount, incoming: info.tone === "incoming", status: info.status,
      destination: info.destination, type: info.type, timestamp: info.date, reference: info.reference };
  }

  const profileData = record(unwrap(profile.data));
  const user = { ...record(data.user ?? data), ...record(profileData.user ?? profileData) };
  const firstName = text(user.firstName);
  const fullName = text(user.fullName) ?? ([firstName, text(user.lastName)].filter(Boolean).join(" ") || "Account");
  const notifications = list(alerts.data, "notifications");
  const unread = amount(record(alerts.data).unreadCount);
  const account = record(unwrap(salaryAccount.data));
  const funding = record(account.fundingAccount ?? account.virtualAccount);
  const tier = amount(user.tier);
  const visiblePages = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])]
    .filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);

  return <div className={dash.page}>
    <header className={dash.topbar}>
      <Link href="/dashboard" className={dash.brand}><Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit</Link>
      <nav className={dash.nav} aria-label="Main navigation">
        <Link href="/dashboard">Dashboard</Link><Link href="/transactions" aria-current="page">Transactions</Link><span>Destination</span><span>Split Rules</span>
      </nav>
      <div className={dash.utilities}>
        <a className={dash.iconControl} href="#transaction-search" aria-label="Search transactions"><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></a>
        <div className={dash.notifications}>
          <button type="button" className={dash.iconControl} popoverTarget="transaction-notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" />
            {Boolean(unread) && <span className={dash.unread}>{unread}</span>}
          </button>
          <div id="transaction-notifications" className={dash.notificationList} popover="auto">
            <h2>Notifications</h2>
            {notifications.length ? notifications.map((row, index) => <p key={text(row.id) ?? index}>{text(row.message ?? row.body ?? row.title) ?? "Notification"}</p>)
              : <p>{alerts.failed ? "Notifications are unavailable." : "No notifications yet."}</p>}
          </div>
        </div>
        <ProfileDialog firstName={firstName} fullName={fullName} photo={text(user.profileImageUrl ?? profileData.profileImageUrl)}
          tier={tier === undefined ? text(user.tier) : `Tier ${tier}`}
          accountNumber={text(account.accountNumber ?? funding.accountNumber)} accountName={text(account.accountName ?? funding.accountName)}
          bankName={text(account.bankName ?? funding.bankName)} />
      </div>
    </header>
    <main className={styles.main}>
      <div className={styles.overview}>
        <div><h1>Transactions</h1>
          <nav aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span aria-hidden="true">/</span><span aria-current="page">Transactions</span></nav>
        </div>
        <a id="transaction-statement" className="primary" href={`/api/dashboard/export${params.size ? `?${params}` : ""}`}>
          <Image src="/dashboard/VuesaxLinearExport.svg" width={18} height={18} alt="" /> Export Statement CSV
        </a>
      </div>
      <div className={styles.surface}>
        <section className={styles.panel} aria-labelledby="history-title">
          <header className={styles.panelHeader}>
            <h2 id="history-title">Transaction &amp; Splits History</h2>
            <div className={styles.controls}>
              <form action="/transactions" role="search" className={dash.search}>
                <Image src="/dashboard/VuesaxLinearSearchNormal.svg" width={18} height={18} alt="" />
                <input id="transaction-search" name="search" aria-label="Search transactions" placeholder="Search" defaultValue={filters.search} maxLength={100} />
                {[...params].filter(([key]) => key !== "search").map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
                <button className="sr-only" type="submit">Search</button>
              </form>
              <nav aria-label="Filter transactions" className={styles.tabs}>
                {transactionTabs.map(([value, name]) => <Link key={value} aria-current={(filters.type ?? "all") === value ? "true" : undefined}
                  href={href({ type: value === "all" ? undefined : value, page: undefined })}>{value === "all" ? "All" : value === "wallet" ? "Wallet" : "Beneficiary"}<span className="sr-only"> ({name})</span></Link>)}
              </nav>
            </div>
          </header>
          <TransactionTable key={href()} rows={rows.map(row => ({ ...row, href: row.id ? href({ transaction: row.id }) : undefined }))}
            unavailable={history.failed} />
          <footer className={styles.panelFooter}>
            <p>{history.failed ? "History unavailable" : `Showing ${rows.length}${total === undefined ? "" : ` of ${total.toLocaleString("en-NG")}`} activity entries`}</p>
            {pages > 1 && <nav className={styles.pagination} aria-label="Transaction pages">
              {page > 1 && <Link href={href({ page: String(page - 1) })} aria-label="Previous page">‹</Link>}
              {visiblePages.map((value, index) => <span key={value}>
                {index > 0 && value - visiblePages[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <Link href={href({ page: value === 1 ? undefined : String(value) })} aria-current={value === page ? "page" : undefined}>{value}</Link>
              </span>)}
              {page < pages && <Link href={href({ page: String(page + 1) })} aria-label="Next page">›</Link>}
            </nav>}
          </footer>
        </section>
      </div>
      {selectedId && <TransactionDetail key={selectedId} receipt={receipt} returnTo={href()} triggerId={`transaction-${selectedId}`} />}
    </main>
  </div>;
}
