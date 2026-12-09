import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { amount, dateLabel, list, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { safeId, transaction } from "@/lib/transaction-display";
import { CreateWalletButton, CreateWalletDialog } from "../dashboard/create-wallet";
import dash from "../dashboard/dashboard.module.css";
import { ProfileDialog } from "../dashboard/profile-dialog";
import { TransactionTable } from "../transactions/transaction-table";
import table from "../transactions/transactions.module.css";
import { DestinationDialog, type DestinationDetails } from "./destination-dialog";
import { WalletOverview } from "./wallet-overview";
import { BeneficiaryOverview } from "./beneficiary-overview";
import styles from "./destination.module.css";

const limit = 10;
const tabs = [["wallet", "Wallets"], ["beneficiary", "Beneficiary"]] as const;
const walletFilters = [["all", "All"], ["in", "Money in"], ["out", "Money out"]] as const;
const historyFilters = [["all", "All"], ["allocated", "Allocated"], ["moved", "Moved"]] as const;
const beneficiaryFilters = [["all", "All"], ["active", "Active"], ["paused", "Paused"]] as const;
const currencyOf = (row: Record<string, unknown>) => {
  const value = text(row.currency);
  return value && /^[A-Z]{3}$/.test(value) ? value : "NGN";
};
const categoryOf = (row: Record<string, unknown>) => text(record(row.category).name ?? row.categoryName ?? row.category);
const beneficiaryName = (row: Record<string, unknown>) => text(row.accountName ?? row.recipientName ?? row.name) ?? "Beneficiary";
const masked = (row: Record<string, unknown>) => {
  const number = text(row.maskedAccountNumber ?? row.accountNumber);
  return number ? `•••••${number.slice(-4)}` : "—";
};

export default function DestinationPage({ searchParams }: PageProps<"/destination">) {
  return <Suspense fallback={<p className="p-8" role="status">Loading destinations…</p>}>
    <Destinations searchParams={searchParams} />
  </Suspense>;
}

async function Destinations({ searchParams }: Pick<PageProps<"/destination">, "searchParams">) {
  const { token, data } = await requireUser();
  const query = await searchParams;
  const beneficiary = query.tab === "beneficiary";
  const selected = safeId(query.id);
  const expandedWallet = !beneficiary && query.mode === "wallet" ? selected : undefined;
  const expandedBeneficiary = beneficiary && query.mode === "view" ? selected : undefined;
  const filterOptions = beneficiary ? beneficiaryFilters : expandedWallet ? historyFilters : walletFilters;
  const filter = filterOptions.find(([key]) => key === query.filter)?.[0] ?? "all";
  const search = text(query.search)?.trim().slice(0, 100);
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const mode = beneficiary
    ? query.mode === "add" ? "add" : selected && (query.mode === "edit" || query.mode === "remove") ? query.mode : undefined
    : undefined;
  const get = async (path: string, params?: object) => {
    try {
      const response = await backend.get<unknown>(`/api/v1/${path}`, { headers: bearer(token), params });
      return { data: response.data, failed: false };
    } catch (problem) {
      if (axios.isAxiosError(problem) && problem.response?.status === 401) redirect("/api/auth/expired");
      return { data: null, failed: true };
    }
  };
  const [walletsResponse, listResponse, categoryResponse, bankResponse, selectedResponse, profile, notifications, account] = await Promise.all([
    beneficiary || expandedWallet ? null : get("wallets"),
    expandedBeneficiary ? get(`beneficiaries/${expandedBeneficiary}/transactions`, { page, limit, search })
      : beneficiary ? get("beneficiaries", { page, limit, status: filter, search })
      : expandedWallet ? get(`wallets/${expandedWallet}/transactions`, { page, limit, filter, search })
        : get("transactions", { page, limit, type: "wallet", direction: filter, search }),
    !beneficiary || mode === "add" || mode === "edit" ? get("categories") : null,
    mode === "add" ? get("banks") : null,
    expandedWallet ? get(`wallets/${expandedWallet}`)
      : selected && (expandedBeneficiary || (mode && mode !== "add")) ? get(`beneficiaries/${selected}`) : null,
    get("users/me/profile"), get("notifications", { limit: 3 }), get("salary-account"),
  ]);
  const wallets = list(walletsResponse?.data, "wallets");
  const beneficiaryList = beneficiary && !expandedBeneficiary;
  const rows = list(listResponse.data, beneficiaryList ? "beneficiaries" : "transactions");
  const paginated = record(listResponse.data);
  const pagination = record(paginated.pagination ?? record(paginated.data).pagination);
  const total = amount(pagination.total);
  const pages = Math.max(1, Math.floor(amount(pagination.pages) ?? Math.ceil((total ?? 0) / limit)));
  const visiblePages = [...new Set([1, page - 1, page, page + 1, pages])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  const options = (value: unknown, key: string, idField: string) => list(value, key).flatMap(row => {
    const id = text(row[idField]);
    const name = text(row.name);
    return id && name ? [{ id, name }] : [];
  });
  const categories = options(categoryResponse?.data, "categories", "id");
  const banks = options(bankResponse?.data, "banks", "code");
  const profilePayload = record(unwrap(profile.data));
  const user = { ...record(data.user ?? data), ...record(profilePayload.user ?? profilePayload) };
  const salaryAccount = record(unwrap(account.data));
  const firstName = text(user.firstName);
  const fullName = text(user.fullName) ?? ([firstName, text(user.lastName)].filter(Boolean).join(" ") || "Account");
  const alerts = list(notifications.data, "notifications");
  const selectedPayload = record(unwrap(selectedResponse?.data));
  const wallet = { ...selectedPayload, ...record(selectedPayload.wallet) };
  const walletName = text(wallet.name) ?? "Wallet";
  const recipient = { ...selectedPayload, ...record(selectedPayload.beneficiary) };
  const recipientName = beneficiaryName(recipient);

  function href(changes: Record<string, string | undefined> = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      tab: beneficiary ? "beneficiary" : undefined, mode: expandedWallet ? "wallet" : expandedBeneficiary ? "view" : undefined,
      id: expandedWallet ?? expandedBeneficiary, filter: filter === "all" || expandedBeneficiary ? undefined : filter,
      search, page: page > 1 ? String(page) : undefined, ...changes,
    })) if (value) params.set(key, value);
    return params.size ? `/destination?${params}` : "/destination";
  }

  let details: DestinationDetails | undefined;
  if (beneficiary && selected && selectedResponse?.data && !selectedResponse.failed) {
    const payload = record(unwrap(selectedResponse.data));
    const row = { ...payload, ...record(payload.wallet ?? payload.beneficiary) };
    const currency = currencyOf(row);
    details = {
      id: selected, name: beneficiaryName(row),
      categoryId: text(row.categoryId ?? record(row.category).id), narration: text(row.narration), status: text(row.status),
      fields: [
        ["Bank Name", text(row.bankName ?? record(row.bank).name) ?? "—"], ["Account Number", masked(row)],
        ["Category", categoryOf(row) ?? "—"], ["Status", text(row.status) ?? "—"],
        ["Total Allocated", money(minorAmount(row.totalAllocated ?? row.totalAllocatedAmount), currency)],
      ],
    };
  }

  return <div className={dash.page}>
    <header className={dash.topbar}>
      <Link href="/dashboard" className={dash.brand}><Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit</Link>
      <nav className={dash.nav} aria-label="Main navigation">
        <Link href="/dashboard">Dashboard</Link><Link href="/transactions">Transactions</Link><Link href="/destination" aria-current="page">Destination</Link><Link href="/split-rules">Split Rules</Link>
      </nav>
      <div className={dash.utilities}>
        {!expandedBeneficiary && <a className={dash.iconControl} href="#destination-search" aria-label="Go to search"><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></a>}
        <div className={dash.notifications}>
          <button type="button" className={dash.iconControl} popoverTarget="destination-notifications" aria-label="Notifications">
            <Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" />
          </button>
          <div id="destination-notifications" className={dash.notificationList} popover="auto">
            <h2>Notifications</h2>
            {alerts.length ? alerts.map((row, index) => <p key={text(row.id) ?? index}>{text(row.message ?? row.body ?? row.title) ?? "Notification"}</p>)
              : <p>{notifications.failed ? "Notifications are unavailable." : "No notifications yet."}</p>}
          </div>
        </div>
        <ProfileDialog firstName={firstName} fullName={fullName} photo={text(user.profileImageUrl ?? profilePayload.profileImageUrl)}
          accountNumber={text(salaryAccount.accountNumber)} accountName={text(salaryAccount.accountName)} bankName={text(salaryAccount.bankName)} />
      </div>
    </header>
    <main className={table.main}>
      <div className={table.overview}><div><h1>Destinations</h1>
        <nav aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span aria-hidden="true">/</span>
          {expandedWallet ? <><Link href="/destination">Destinations</Link><span aria-hidden="true">/</span><span aria-current="page">{walletName}</span></>
            : expandedBeneficiary ? <><Link href="/destination?tab=beneficiary">Destinations</Link><span aria-hidden="true">/</span><span aria-current="page">{recipientName}</span></>
              : <span aria-current="page">Destinations</span>}</nav>
      </div></div>
      <div className={table.surface}>
        {expandedWallet ? <WalletOverview key={expandedWallet} id={expandedWallet} wallet={wallet} currency={currencyOf(wallet)}
          unavailable={!selectedResponse?.data || selectedResponse.failed} categories={categories} /> : expandedBeneficiary ?
          <header className={styles.walletOverviewHeader}>
            <Link href="/destination?tab=beneficiary" aria-label="Back to beneficiaries">←</Link><h2>{recipientName}</h2>
          </header> : <div className={styles.toolbar}>
          <nav className={table.tabs} aria-label="Destination type">
            {tabs.map(([key, name]) => <Link key={key} href={key === "wallet" ? "/destination" : "/destination?tab=beneficiary"}
              aria-current={(beneficiary ? "beneficiary" : "wallet") === key ? "page" : undefined}>{name}</Link>)}
          </nav>
          {beneficiary ? <Link className={`primary ${styles.add}`} href={href({ mode: "add" })} scroll={false} prefetch={false}>
            <Image src="/dashboard/VuesaxLinearAdd.svg" alt="" width={16} height={16} /> Add beneficiary
          </Link> : <CreateWalletButton compact />}
        </div>}
        {!beneficiary && !expandedWallet && <div className={styles.walletGrid}>
          {wallets.length ? wallets.map((wallet, index) =>
            <WalletCard key={safeId(wallet.id) ?? index} wallet={wallet}
              href={safeId(wallet.id) ? href({ mode: "wallet", id: safeId(wallet.id), filter: undefined, search: undefined, page: undefined }) : undefined} />)
            : <p>{walletsResponse?.failed ? "Wallets are unavailable." : "You haven’t created any wallets yet."}</p>}
        </div>}
        <div className={expandedBeneficiary ? styles.beneficiaryLayout : undefined}>
          {expandedBeneficiary && <BeneficiaryOverview beneficiary={recipient} name={recipientName} currency={currencyOf(recipient)}
            unavailable={!selectedResponse?.data || selectedResponse.failed} />}
        <section className={table.panel} aria-labelledby="destination-list-title">
          <header className={table.panelHeader}>
            <h2 id="destination-list-title">{expandedBeneficiary ? "Transfer History" : beneficiary ? "All Beneficiaries" : expandedWallet ? "Wallet Transaction History" : "All Wallet Activity"}</h2>
            {!expandedBeneficiary && <div className={table.controls}>
              <form action="/destination" role="search" className={dash.search}>
                <Image src="/dashboard/VuesaxLinearSearchNormal.svg" width={18} height={18} alt="" />
                <input id="destination-search" name="search" aria-label={beneficiary ? "Search beneficiaries" : "Search wallet activity"}
                  placeholder="Search" defaultValue={search} maxLength={100} />
                {beneficiary && <input type="hidden" name="tab" value="beneficiary" />}
                {expandedWallet && <><input type="hidden" name="mode" value="wallet" /><input type="hidden" name="id" value={expandedWallet} /></>}
                {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
                <button type="submit" className="sr-only">Search</button>
              </form>
              <nav className={table.tabs} aria-label={beneficiary ? "Filter beneficiaries" : "Filter wallet activity"}>
                {filterOptions.map(([key, name]) => <Link key={key} href={href({ filter: key === "all" ? undefined : key, page: undefined })}
                  aria-current={filter === key ? "true" : undefined}>{name}</Link>)}
              </nav>
            </div>}
          </header>
          {beneficiaryList ? <div className={table.tableWrap}><table>
            <thead><tr>{["Recipient / Entity", "Bank Name", "Account Number", "Category", "Next split", "Action"].map(label =>
              <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.length ? rows.map((row, index) => {
              const id = safeId(row.id);
              const name = beneficiaryName(row);
              return <tr key={id ?? index}>
                <td>{name}</td><td>{text(row.bankName ?? record(row.bank).name) ?? "—"}</td><td>{masked(row)}</td>
                <td><span className={table.category}>{categoryOf(row) ?? "—"}</span></td>
                <td>{dateLabel(row.nextSplitDate ?? row.nextSplitAt ?? record(row.linkedRule).nextRunAt, { month: "short", day: "numeric" })}</td>
                <td>{id && <div className={styles.rowActions}>
                  {([["view", "View", "◉"], ["edit", "Edit", "✎"], ["remove", "Remove", "×"]] as const).map(([action, label, icon]) =>
                    <Link key={action} href={href({ mode: action, id, ...(action === "view" ? { filter: undefined, page: undefined, search: undefined } : {}) })} scroll={false} prefetch={false}
                      aria-label={`${label} ${name}`} title={label}><span aria-hidden="true">{icon}</span></Link>)}
                </div>}</td>
              </tr>;
            }) : <tr><td colSpan={6} className={table.empty}>{listResponse.failed ? "Beneficiaries are unavailable." : "No beneficiaries to display."}</td></tr>}</tbody>
          </table></div> : <TransactionTable key={href()} unavailable={listResponse.failed} rows={rows.map(row => {
            const entry = transaction(row);
            return { ...entry, href: entry.id ? `/transactions?type=${beneficiary ? "beneficiary" : "wallet"}&transaction=${entry.id}` : undefined };
          })} />}
          <footer className={table.panelFooter}>
            <p>{listResponse.failed ? "History unavailable" : `Showing ${rows.length}${total === undefined ? "" : ` of ${total.toLocaleString("en-NG")}`} ${beneficiaryList ? "beneficiaries" : "activity entries"}`}</p>
            {pages > 1 && <nav aria-label="Destination pages" className={table.pagination}>
              {page > 1 && <Link aria-label="Previous page" href={href({ page: String(page - 1) })}>‹</Link>}
              {visiblePages.map((value, index) => <span key={value}>
                {index > 0 && value - visiblePages[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <Link aria-current={value === page ? "page" : undefined} href={href({ page: String(value) })}>{value}</Link>
              </span>)}
              {page < pages && <Link aria-label="Next page" href={href({ page: String(page + 1) })}>›</Link>}
            </nav>}
          </footer>
        </section>
        </div>
      </div>
      {!beneficiary && !expandedWallet && <CreateWalletDialog categories={categories} />}
      {mode && <DestinationDialog key={`${mode}:${selected ?? ""}`} mode={mode}
        details={details} categories={categories} banks={banks} returnTo={href()} />}
    </main>
  </div>;
}

function WalletCard({ wallet, href }: { wallet: Record<string, unknown>; href?: string }) {
  const name = text(wallet.name) ?? "Wallet";
  const category = categoryOf(wallet);
  const icon = /travel|vacation/i.test(category ?? "") ? "Airplane" : /emergency|health/i.test(category ?? "") ? "Health" : "Wallet";
  const accent = text(wallet.accentColor);
  const colors = ["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"];
  const theme = accent && colors.includes(accent) ? accent : icon === "Airplane" ? "green" : icon === "Health" ? "orange" : "purple";
  const currency = currencyOf(wallet);
  const balance = minorAmount(wallet.balance);
  const target = minorAmount(wallet.targetAmount);
  const progress = target && target > 0
    ? Math.max(0, amount(wallet.progressPercent) ?? (balance === undefined ? 0 : balance / target * 100)) : undefined;
  return <article className={styles.wallet} data-theme={theme}>
    <header><span className={styles.walletIcon}><Image src={`/dashboard/VuesaxLinear${icon}.svg`} width={26} height={26} alt="" /></span>
      <div><h2>{name}</h2>{category && <p>{category}</p>}</div><strong>{money(balance, currency)}</strong>
    </header>
    <div className={styles.goal}>
      <div><span>{target && target > 0 ? `Target: ${money(target, currency)}` : "No target amount"}</span>
        {progress !== undefined && <strong>{Math.round(progress)}%</strong>}</div>
      {progress !== undefined && <progress max={100} value={Math.min(progress, 100)} aria-label={`${name} target progress`} />}
    </div>
    <footer><span>Created: {dateLabel(wallet.createdAt)}</span>
      {href && <Link href={href} scroll={false} prefetch={false} aria-label={`View wallet ${name}`}>View wallet →</Link>}</footer>
  </article>;
}
