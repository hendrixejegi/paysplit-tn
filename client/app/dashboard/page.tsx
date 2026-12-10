import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardSkeleton } from "@/app/skeleton";
import { TransactionDetailTrigger } from "../transactions/transaction-detail";
import { safeId, transactionDestination } from "@/lib/transaction-display";
import { transactionParams } from "@/lib/transaction-filters";
import { requireUser } from "@/lib/auth-server";
import { getDashboardData } from "@/lib/dashboard-server";
import { destinationItems } from "@/lib/destination-data";
import { amount, dateLabel, hasCompletedSetup, hasVerifiedKyc, list, minorAmount, money, needsKyc, record, text, unwrap } from "@/lib/dashboard";
import { cashFlowData, cashFlowDate } from "@/lib/dashboard-cash-flow";
import { DashboardCashFlow } from "./dashboard-cash-flow";
import { Balance } from "./balance";
import { CreateWalletButton, CreateWalletDialog } from "./create-wallet";
import { DashboardWallets } from "./dashboard-wallets";
import { ProfileDialog } from "./profile-dialog";
import { OnboardingDialog } from "./onboarding-dialog";
import styles from "./dashboard.module.css";

function NotificationCard({ layer, message }: { layer: "back" | "middle" | "front"; message: string }) {
  const front = layer === "front";
  const view = <>View <Image src="/dashboard/VuesaxLinearArrowRight1.svg" width={14} height={14} alt="" /></>;

  return <div className={styles.bannerCard} data-layer={layer} aria-hidden={front ? undefined : true}>
    <div className={styles.bannerHeader}>
      <span><Image src="/dashboard/VuesaxLinearNotification1.svg" width={14} height={14} alt="" /> Notification</span>
      {front ? <button type="button" popoverTarget="dashboard-notifications">{view}</button> : <span>{view}</span>}
    </div>
    <p>{message}</p>
  </div>;
}

const filters = [["all", "All Transactions"], ["wallet", "Wallets"], ["beneficiary", "Beneficiaries"]] as const;

export default function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  return <Suspense fallback={<DashboardSkeleton />}>
    <DashboardContent searchParams={searchParams} />
  </Suspense>;
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const { token, data } = await requireUser();
  const query = await searchParams;
  const search = text(query.search)?.slice(0, 100);
  const type = filters.find(([value]) => value === query.type)?.[0] ?? "all";
  const from = cashFlowDate(query.from);
  const to = cashFlowDate(query.to);
  const api = await getDashboardData(token, { search, type, from, to });
  const summary = record(unwrap(api.summary.data));
  const account = { ...record(summary.salaryAccount), ...record(unwrap(api.account.data)) };
  const fundingAccount = record(account.fundingAccount ?? account.virtualAccount);
  const accountNumber = text(account.accountNumber ?? fundingAccount.accountNumber);
  const accountName = text(account.accountName ?? fundingAccount.accountName);
  const currencyCode = text(summary.currency ?? account.currency);
  const currency = currencyCode && /^[A-Z]{3}$/.test(currencyCode) ? currencyCode : "NGN";
  const user = record(data.user ?? data);
  const profile = record(unwrap(api.profile.data));
  const photo = text(({ ...user, ...profile, ...record(profile.user) }).profileImageUrl);
  const name = text(user.firstName);
  const fullName = text(user.fullName) ?? [name, text(user.lastName)].filter(Boolean).join(" ");
  const bankName = text(account.bankName ?? fundingAccount.bankName);
  const tierNumber = amount(user.tier ?? account.tier);
  const tier = tierNumber !== undefined ? `Tier ${tierNumber}` : text(user.tier ?? account.tier);
  const balance = minorAmount(account.balance ?? summary.balance ?? summary.salaryAccountBalance);
  const allocation = record(summary.splitAllocation);
  const walletsTotal = record(summary.wallets ?? summary.walletsTotal ?? summary.totalInWallets);
  const next = record(summary.nextSplitRun ?? summary.nextSplit);
  const partition = record(summary.partition ?? summary.salaryPartition);
  const walletRows = list(api.wallets.data, "wallets");
  const walletNames = new Map(walletRows.map(wallet => [safeId(wallet.id), text(wallet.name)]));
  const wallets = walletRows.slice(0, 3);
  const activeWalletCount = amount(walletsTotal.activeCount);
  const targetWalletCount = amount(walletsTotal.withTargetCount ?? walletsTotal.targetCount);
  const walletTotal = minorAmount(walletsTotal.total ?? walletsTotal.amount ?? summary.walletsTotal ?? summary.totalInWallets);
  const walletBalances = walletRows.map(wallet => minorAmount(wallet.balance));
  const displayedWalletTotal = walletTotal ?? (!api.wallets.unavailable && walletBalances.every(value => value !== undefined)
    ? walletBalances.reduce<number>((sum, value) => sum + (value ?? 0), 0) : undefined);
  const categories = list(api.categories.data, "categories").flatMap((category) => {
    const id = text(category.id);
    const name = text(category.name);
    return id && name ? [{ id, name }] : [];
  });
  const transactions = list(api.transactions.data, "transactions");
  const transactionPayload = record(api.transactions.data);
  const transactionTotal = amount(record(transactionPayload.pagination ?? record(transactionPayload.data).pagination).total);
  function ledgerHref() {
    const params = transactionParams({ type, search, from, to, status: undefined, direction: undefined });
    return params.size ? `/transactions?${params}` : "/transactions";
  }
  const notifications = list(api.notifications.data, "notifications");
  const unread = amount(record(api.notifications.data).unreadCount ?? record(unwrap(api.notifications.data)).unreadCount ?? summary.unreadNotifications);
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const accountActive = text(account.status) === "active" || Boolean(accountNumber);
  const onboarding = summary.onboarding ?? data.onboarding ?? user.onboarding;
  const verified = hasVerifiedKyc(onboarding, api.kyc.data);
  const accountCanCompleteKyc = !verified && needsKyc(onboarding, account.status, api.kyc.data);
  const kycStep = text(record(unwrap(api.kyc.data)).currentStep)?.toLowerCase();
  const kycHref = kycStep === "liveness" || kycStep === "biometrics_liveness" ? "/onboarding/kyc/liveness"
    : kycStep === "identity" || kycStep === "identity_verification" ? "/onboarding/kyc/identity" : "/onboarding/kyc";
  const setupPayload = record(unwrap(api.setup.data));
  const setup = record(setupPayload.onboarding ?? (api.setup.unavailable ? summary.onboarding : setupPayload));
  const progress = record(setup.progress);
  const percent = amount(progress.percent);
  const onboardingComplete = hasCompletedSetup(verified, setup, api.wallets.data, api.rules.data);
  const autoOpenSetup = !accountCanCompleteKyc && !onboardingComplete && query.setup === "checklist";
  const notificationText = (row: Record<string, unknown>) => text(row.message ?? row.body ?? row.title);
  const bannerMessages = notifications.map(notificationText).filter(message => message !== undefined);
  const bannerMessage = bannerMessages[0] ?? (accountCanCompleteKyc
    ? "Welcome to PaySplit. Your next step is to complete onboarding."
    : api.notifications.unavailable ? "Notifications are unavailable." : "You’re all caught up.");

  function filterLink(value: string) {
    const params = new URLSearchParams({ type: value });
    if (search) params.set("search", search);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return `/dashboard?${params}`;
  }

  return <div className={styles.page}>
    <header className={styles.topbar}>
      <Link href="/dashboard" className={styles.brand}><Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit</Link>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/dashboard" aria-current="page">Dashboard</Link><Link href="/transactions">Transactions</Link><Link href="/destination">Destination</Link><Link href="/split-rules">Split Rules</Link>
      </nav>
      <div className={styles.utilities}>
        <a className={styles.iconControl} href="#activity-search" aria-label="Search activity"><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></a>
        <div className={styles.notifications}>
          <button type="button" className={styles.iconControl} popoverTarget="dashboard-notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" />
            {Boolean(unread) && <span className={styles.unread}>{unread}</span>}
          </button>
          <div id="dashboard-notifications" className={styles.notificationList} popover="auto">
            <h2>Notifications</h2>
            {notifications.length ? notifications.map((row, i) => <p key={text(row.id) ?? i}>{notificationText(row) ?? "Notification"}</p>)
              : <p>{api.notifications.unavailable ? "Notifications are unavailable." : "No notifications yet."}</p>}
          </div>
        </div>
        <ProfileDialog firstName={name} fullName={fullName || accountName || "Account"} tier={tier} photo={photo}
          accountNumber={accountNumber} accountName={accountName} bankName={bankName} />
      </div>
    </header>
    <main>
      <section className={styles.hero} aria-label="Dashboard overview">
        <div>
          <h1>{greeting}{name ? `, ${name}!` : "!"}</h1>
          <p>{dateLabel(now.toISOString(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
        </div>
        <div className={styles.banner}>
          <NotificationCard layer="back" message={bannerMessages[2] ?? bannerMessage} />
          <NotificationCard layer="middle" message={bannerMessages[1] ?? bannerMessage} />
          <NotificationCard layer="front" message={bannerMessage} />
        </div>
        <div className={styles.heroActions}>
          <a href="/api/dashboard/export">Export <Image src="/dashboard/VuesaxLinearExport.svg" width={16} height={16} alt="" /></a>
          <CreateWalletButton />
        </div>
      </section>
      {!onboardingComplete && <section className={styles.onboarding} aria-labelledby="dashboard-onboarding">
        <div>
          <Image src="/kyc/img7Xm692033068119C1.png" width={52} height={52} alt="" />
          <div>
            <h2 id="dashboard-onboarding">Complete Onboarding</h2>
            <p>{accountCanCompleteKyc ? "Verify your account to unlock splitting and get a dedicated account number."
              : "Complete your setup checklist to start splitting your salary."}</p>
          </div>
        </div>
        <OnboardingDialog key={String(autoOpenSetup)} kycHref={kycHref} needsKyc={accountCanCompleteKyc}
          currency={currency} autoOpenSetup={autoOpenSetup} percent={percent ?? (accountCanCompleteKyc ? 34 : 67)} />
      </section>}
      <div className={styles.overview}>
        <section className={styles.balance} aria-label="Salary account balance">
          <p>Salary Account Balance</p>
          <Balance value={money(balance, currency)} />
          {accountNumber && <span className={styles.accountMask}>••••{accountNumber.slice(-4)} {accountName}</span>}
          {accountActive ? <details className={styles.accountDetails}>
            <summary>View Account Details</summary>
            <dl><dt>Account number</dt><dd>{accountNumber ?? "Unavailable"}</dd>
              <dt>Bank</dt><dd>{bankName ?? "Unavailable"}</dd>
              <dt>Account name</dt><dd>{accountName ?? "Unavailable"}</dd></dl>
          </details> : accountCanCompleteKyc ? <Link href="/onboarding/kyc">Complete KYC</Link>
            : <span className={styles.muted}>{text(account.status) ? humanize(text(account.status)!) : "Account details unavailable"}</span>}
        </section>
        <Metric label="Split Allocation" value={money(minorAmount(allocation.amount ?? allocation.total ?? summary.splitAllocation), currency)}>
          <span>{amount(allocation.activeRules ?? allocation.activeCount ?? allocation.ruleCount) === 0 ? "No split rules set" : `${amount(allocation.activeRules ?? allocation.activeCount ?? allocation.ruleCount) ?? "—"} splits running`}</span>
          {amount(allocation.percentOfSalary ?? allocation.percentage) !== undefined && <span className={styles.growth}><Image src="/dashboard/ArrowUp.svg" width={15} height={15} alt="" /> {amount(allocation.percentOfSalary ?? allocation.percentage)}% of salary</span>}
        </Metric>
        <Metric label="Total in Wallets" value={money(displayedWalletTotal, currency)}>
          <span>{activeWalletCount === undefined ? "Active wallets" : `${activeWalletCount} active ${activeWalletCount === 1 ? "wallet" : "wallets"}`}</span>
          <span>{!api.wallets.unavailable && !wallets.length ? "No wallet created" : targetWalletCount === undefined ? "—" : `${targetWalletCount} with targets`}</span>
        </Metric>
        <Metric label="Expected Next Split Run" value={dateLabel(next.date ?? next.expectedDate ?? summary.nextSplitRun)}>
          <span>Fund status</span><span className={styles.fund}>{humanize(text(next.fundStatus ?? next.status) ?? "unavailable")}</span>
        </Metric>
      </div>
      <div className={styles.panels}>
        <DashboardCashFlow from={from} to={to} search={search} type={type} currency={currency}
          initial={api.cashFlow.unavailable ? undefined : cashFlowData(api.cashFlow.data, now, from, to)} />
        <section className={styles.partition} aria-labelledby="salary-partition-title">
          <header className={styles.partitionHeader}>
            <h2 id="salary-partition-title">Salary Partition</h2>
            <Link href="/split-rules">See rules <span className={styles.partitionChevron} aria-hidden="true" /></Link>
          </header>
          <Partition partition={partition} currency={currency} />
        </section>
        <section className={styles.activity} aria-labelledby="recent-activity-title">
          <div className={styles.activityHeader}>
            <h2 id="recent-activity-title">Recent Activity &amp; Splits</h2>
            <form action="/dashboard" className={styles.search}>
              <Image src="/dashboard/VuesaxLinearSearchNormal.svg" width={20} height={20} alt="" />
              <input aria-label="Search recent activity" id="activity-search" name="search" placeholder="Search" defaultValue={search} maxLength={100} />
              <input type="hidden" name="type" value={type} />
              {from && <input type="hidden" name="from" value={from} />}{to && <input type="hidden" name="to" value={to} />}
            </form>
            <nav aria-label="Filter recent activity" className={styles.tabs}>
              {filters.map(([value, label]) => <Link key={value} href={filterLink(value)} aria-current={type === value ? "true" : undefined}>{label}</Link>)}
            </nav>
          </div>
          <div className={styles.tableWrap}>
            <table><thead><tr>{["Destination / Rule", "Category", "Date", "Status", "Amount"].map(label => <th scope="col" key={label}>{label}</th>)}<th scope="col"><span className="sr-only">Details</span></th></tr></thead>
              <tbody>{transactions.length ? transactions.map((row, i) => {
                const status = text(row.status);
                const destination = record(row.destination);
                const destinationType = text(row.destinationType ?? destination.type ?? row.type)?.toLowerCase();
                const walletId = safeId(row.walletId ?? destination.walletId ?? record(row.wallet).id
                  ?? (destinationType === "wallet" ? row.destinationId ?? destination.id : undefined));
                const name = transactionDestination(row, walletId ? walletNames.get(walletId) : undefined);
                const id = safeId(row.id ?? row.transactionId);
                const value = minorAmount(row.signedAmount ?? row.amount);
                return <tr key={text(row.id ?? row.reference) ?? i}>
                  <td><span className={styles.destination}><Image src="/dashboard/MoreOptions.svg" width={14} height={14} alt="" />{name ?? "—"}</span></td>
                  <td><span className={styles.activityCategory}>{text(record(row.category).name ?? row.categoryName) ?? humanize(text(row.category) ?? "—")}</span></td><td>{dateLabel(row.date ?? row.timestamp ?? row.createdAt)}</td>
                  <td><span className={styles.transactionStatus} data-status={status?.toLowerCase()}>{humanize(status ?? "—")}</span></td>
                  <td className={styles.activityAmount}>{value !== undefined && value > 0 ? "+" : ""}{money(value, text(row.currency) ?? currency)}</td>
                  <td>{id && <TransactionDetailTrigger className={styles.activityDetail} transactionId={id} label={`View transaction details for ${name ?? text(row.reference) ?? id}`}>
                    <Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={14} height={14} alt="" />
                  </TransactionDetailTrigger>}</td>
                </tr>;
              }) : <tr><td colSpan={6} className={styles.empty}>
                {api.transactions.unavailable ? "Recent activity is unavailable." : <div className={styles.emptyState}>
                  <strong>{search || type !== "all" ? "No matching activity" : "No activity yet"}</strong>
                  <p>{search || type !== "all" ? "Try another search or filter." : "Activities will be displayed here."}</p>
                </div>}
              </td></tr>}</tbody>
            </table>
          </div>
          <footer className={styles.activityFooter}>
            <span>{transactions.length > 0 && `Showing ${transactions.length}${transactionTotal === undefined ? "" : ` of ${transactionTotal}`} activity ${transactionTotal === 1 || (transactionTotal === undefined && transactions.length === 1) ? "entry" : "entries"}`}</span>
            <Link href={ledgerHref()}>
              View Full Ledger <span className={styles.partitionChevron} aria-hidden="true" />
            </Link>
          </footer>
        </section>
        <section className={styles.wallets} aria-labelledby="dashboard-wallets-title">
          <header className={styles.walletsHeader}>
            <h2 id="dashboard-wallets-title">Wallets</h2>
            <Link href="/destination" aria-label="View all wallets">
              <Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={16} height={16} alt="" />
            </Link>
          </header>
          <DashboardWallets currency={currency} initialWallets={api.wallets.unavailable
            ? undefined : destinationItems(api.wallets.data, "wallets")} />
        </section>
      </div>
      <CreateWalletDialog categories={categories} />
    </main>
  </div>;
}

function humanize(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/^\p{L}/u, first => first.toUpperCase());
}

function Metric({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return <section className={styles.metric}>
    <h2>{label}<Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={16} height={16} alt="" /></h2>
    <strong>{value}</strong><p>{children}</p>
  </section>;
}

function Partition({ partition, currency }: { partition: Record<string, unknown>; currency: string }) {
  const remaining = minorAmount(partition.remaining ?? partition.salaryRemaining);
  const wallets = minorAmount(partition.toWallets ?? partition.wallets ?? partition.walletAmount);
  const beneficiaries = minorAmount(partition.toBeneficiaries ?? partition.beneficiaries ?? partition.beneficiaryAmount);
  const total = remaining !== undefined && wallets !== undefined && beneficiaries !== undefined
    ? Math.max(0, remaining) + Math.max(0, wallets) + Math.max(0, beneficiaries) : 0;
  const walletPercent = total > 0 ? Math.max(0, wallets ?? 0) / total * 100 : 0;
  const beneficiaryPercent = total > 0 ? Math.max(0, beneficiaries ?? 0) / total * 100 : 0;
  const segments = [
    { size: beneficiaryPercent, start: 0, className: styles.beneficiaryArc },
    { size: walletPercent, start: 100 - walletPercent, className: styles.walletArc },
  ];
  return <div className={styles.partitionBody}>
    <div className={styles.gauge}>
      <svg className={styles.partitionRing} viewBox="0 0 200 200" aria-hidden="true">
        <circle className={styles.partitionTrack} cx="100" cy="100" r="94" />
        <circle className={styles.partitionGuide} cx="100" cy="100" r="79" />
        {segments.filter(({ size }) => size > 0).map(({ size, start, className }) => {
          const inset = size < 100 ? Math.min(1.1, size / 3) : 0;
          return <circle key={className} className={className} cx="100" cy="100" r="94" pathLength="100"
            transform="rotate(-90 100 100)" strokeDasharray={`${size - inset * 2} 100`}
            strokeDashoffset={-(start + inset)} />;
        })}
      </svg>
      <div><small>Salary Remaining</small><strong>{money(remaining, currency)}</strong>
        {total > 0 && <span>{Math.round(Math.max(0, remaining ?? 0) / total * 100)}% Left</span>}
      </div>
    </div>
    <div className={styles.partitionBreakdown}>
      <Link href="/destination">
        <span><strong>{money(wallets ?? 0, currency)}</strong><small>Wallets</small></span>
        <span className={styles.partitionChevron} aria-hidden="true" />
      </Link>
      <Link href="/destination?tab=beneficiary">
        <span><strong>{money(beneficiaries ?? 0, currency)}</strong><small>Beneficiaries</small></span>
        <span className={styles.partitionChevron} aria-hidden="true" />
      </Link>
    </div>
  </div>;
}
