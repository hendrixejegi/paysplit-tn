import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { requireUser } from "@/lib/auth-server";
import { getDashboardData } from "@/lib/dashboard-server";
import { amount, dateLabel, emptyCashBuckets, list, minorAmount, money, needsKyc, record, text, unwrap } from "@/lib/dashboard";
import { Balance } from "./balance";
import { CreateWalletButton, CreateWalletDialog } from "./create-wallet";
import { ProfileDialog } from "./profile-dialog";
import { OnboardingDialog } from "./onboarding-dialog";
import styles from "./dashboard.module.css";

const filters = [["all", "All Transactions"], ["wallet", "Wallets"], ["beneficiary", "Beneficiaries"]] as const;
const readDate = (input: unknown) => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : undefined;

export default function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  return <Suspense fallback={<p role="status" className="p-8">Loading dashboard…</p>}>
    <DashboardContent searchParams={searchParams} />
  </Suspense>;
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  const { token, data } = await requireUser();
  const query = await searchParams;
  const search = text(query.search)?.slice(0, 100);
  const type = filters.find(([value]) => value === query.type)?.[0] ?? "all";
  const from = readDate(query.from);
  const to = readDate(query.to);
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
  const notifications = list(api.notifications.data, "notifications");
  const unread = amount(record(api.notifications.data).unreadCount ?? record(unwrap(api.notifications.data)).unreadCount ?? summary.unreadNotifications);
  const cash = record(unwrap(api.cashFlow.data));
  const cashTotals = record(cash.totals);
  const dataBuckets = list(api.cashFlow.data, "buckets").map((row) => ({
    label: text(row.label) ?? dateLabel(row.date ?? row.period ?? row.month,
      cash.granularity === "daily" ? { month: "short", day: "numeric" } : { month: "short", year: "2-digit" }),
    wallets: minorAmount(row.toWallets ?? row.wallets ?? row.walletAmount),
    beneficiaries: minorAmount(row.toBeneficiaries ?? row.beneficiaries ?? row.beneficiaryAmount),
  })).filter((row) => row.wallets !== undefined || row.beneficiaries !== undefined);
  const now = new Date();
  const buckets = dataBuckets.length || api.cashFlow.unavailable ? dataBuckets : emptyCashBuckets(now, from, to);
  const chartTotal = minorAmount(cashTotals.inflow ?? cash.total ?? cash.totalAmount) ??
    (!api.cashFlow.unavailable && buckets.length > 0 && !dataBuckets.length ? 0 : undefined);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const accountActive = text(account.status) === "active" || Boolean(accountNumber);
  const accountCanCompleteKyc = needsKyc(summary.onboarding ?? data.onboarding ?? user.onboarding, account.status, api.kyc.data);
  const kycStep = text(record(unwrap(api.kyc.data)).currentStep)?.toLowerCase();
  const kycHref = kycStep === "liveness" || kycStep === "biometrics_liveness" ? "/onboarding/kyc/liveness"
    : kycStep === "identity" || kycStep === "identity_verification" ? "/onboarding/kyc/identity" : "/onboarding/kyc";
  const setupPayload = record(unwrap(api.setup.data));
  const setup = record(setupPayload.onboarding ?? (api.setup.unavailable ? summary.onboarding : setupPayload));
  const progress = record(setup.progress);
  const checklist = record(setup.setupChecklist);
  const percent = amount(progress.percent);
  const onboardingComplete = !accountCanCompleteKyc &&
    (percent === 100 || progress.setupCompleted === true || checklist.completed === true || checklist.isComplete === true);
  const autoOpenSetup = !accountCanCompleteKyc && !onboardingComplete && query.setup === "checklist";
  const notificationText = (row: Record<string, unknown>) => text(row.message ?? row.body ?? row.title);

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
          <div><Image src="/dashboard/VuesaxLinearNotification1.svg" width={14} height={14} alt="" /> Notification
            <button type="button" popoverTarget="dashboard-notifications">View <Image src="/dashboard/VuesaxLinearArrowRight1.svg" width={14} height={14} alt="" /></button>
          </div>
          <p>{notifications.map(notificationText).find(Boolean) ??
            (accountCanCompleteKyc ? "Welcome to PaySplit. Your next step is to complete onboarding."
              : api.notifications.unavailable ? "Notifications are unavailable." : "You’re all caught up.")}</p>
          <span className={styles.bannerIndicator} aria-hidden="true" />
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
        <section className={styles.cash}>
          <div className={styles.cashHeader}>
            <div><h2>Salary Allocation &amp; Split Cash Flow</h2><strong>{money(chartTotal, currency)}</strong></div>
            <div className={styles.chartControls}>
              <span className={styles.legend}><i /> Wallets <i /> Beneficiaries</span>
              <details className={styles.dates}>
                <summary>{from || to ? "Custom dates" : "Last 9 months"}</summary>
                <form action="/dashboard">
                  {search && <input type="hidden" name="search" value={search} />}<input type="hidden" name="type" value={type} />
                  <label>From <input type="date" name="from" defaultValue={from} max={to} /></label>
                  <label>To <input type="date" name="to" defaultValue={to} min={from} /></label>
                  <button type="submit">Apply</button>
                </form>
              </details>
            </div>
          </div>
          <CashChart buckets={buckets} currency={currency} unavailable={api.cashFlow.unavailable} />
        </section>
        <section className={styles.partition}>
          <h2>Salary Partition</h2>
          <Partition partition={partition} currency={currency} />
        </section>
        <section className={styles.activity}>
          <div className={styles.activityHeader}>
            <h2>Recent Activity &amp; Splits</h2>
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
            <table><thead><tr>{["Destination / Rule", "Category", "Date", "Status", "Amount"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
              <tbody>{transactions.length ? transactions.map((row, i) => {
                const status = text(row.status);
                return <tr key={text(row.id ?? row.reference) ?? i}>
                  <td><span className={styles.destination}><Image src="/dashboard/MoreOptions.svg" width={14} height={14} alt="" />{text(row.destinationName ?? row.destination ?? row.ruleName ?? row.narration) ?? "—"}</span></td>
                  <td>{text(record(row.category).name) ?? humanize(text(row.category) ?? "—")}</td><td>{dateLabel(row.date ?? row.createdAt)}</td>
                  <td><span className={styles.transactionStatus} data-status={status?.toLowerCase()}>{humanize(status ?? "—")}</span></td>
                  <td>{money(minorAmount(row.signedAmount ?? row.amount), text(row.currency) ?? currency)}</td>
                </tr>;
              }) : <tr><td colSpan={5} className={styles.empty}>
                {api.transactions.unavailable ? "Recent activity is unavailable." : <div className={styles.emptyState}>
                  <strong>{search || type !== "all" ? "No matching activity" : "No activity yet"}</strong>
                  <p>{search || type !== "all" ? "Try another search or filter." : "Activities will be displayed here."}</p>
                </div>}
              </td></tr>}</tbody>
            </table>
          </div>
          {transactions.length > 0 && <p className={styles.activityFooter}>Showing {transactions.length} recent {transactions.length === 1 ? "entry" : "entries"}</p>}
        </section>
        <section className={styles.wallets}>
          <h2>Wallets</h2>
          {wallets.length ? wallets.map((wallet, i) => {
            const category = text(record(wallet.category).name ?? wallet.category) ?? "";
            const vacation = /travel|vacation/i.test(category);
            const emergency = /emergency|health/i.test(category);
            const theme = vacation ? "travel" : emergency ? "emergency" : "other";
            const icon = vacation ? "Airplane" : emergency ? "Health" : "Wallet";
            return <div key={text(wallet.id) ?? i} className={styles.wallet} data-category={theme}>
              <span className={styles.walletIcon}><Image src={`/dashboard/VuesaxLinear${icon}.svg`} width={27} height={27} alt="" /></span>
              <span><strong>{text(wallet.name) ?? "Wallet"}</strong><small>{category}</small></span>
              <span>{money(minorAmount(wallet.balance), text(wallet.currency) ?? currency)}</span>
            </div>;
          }) : api.wallets.unavailable ? <p className={styles.empty}>Wallets are unavailable.</p> :
            <div className={styles.emptyState}>
              <strong>No wallet yet</strong>
              <p>You have no wallet to display yet. Create a wallet.</p>
              <CreateWalletButton compact />
            </div>}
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

function CashChart({ buckets, currency, unavailable }: {
  buckets: { label: string; wallets?: number; beneficiaries?: number }[]; currency: string; unavailable: boolean;
}) {
  if (!buckets.length) return <p className={styles.chartEmpty}>{unavailable ? "Cash-flow data is unavailable." : "No cash-flow data for this period."}</p>;
  const peak = Math.max(0, ...buckets.flatMap(({ wallets, beneficiaries }) => [Math.abs(wallets ?? 0), Math.abs(beneficiaries ?? 0)]));
  const ceiling = peak || 1;
  const axisMoney = new Intl.NumberFormat("en-NG", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 });
  return <div className={styles.chartFrame}>
    <div className={styles.axis} aria-hidden="true">
      {[1, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -1].map((fraction) =>
        <span key={fraction}>{peak || fraction === 0 ? axisMoney.format(ceiling * fraction) : ""}</span>)}
    </div>
    <div className={styles.chartScroll}>
    <ul className={styles.chart} aria-label="Cash flow by period">
      {buckets.map(({ label, wallets, beneficiaries }, i) => (
        <li key={i} title={`${label}: Wallets ${money(wallets, currency)}, Beneficiaries ${money(beneficiaries, currency)}`}>
          <span className="sr-only">Wallets {money(wallets, currency)}, Beneficiaries {money(beneficiaries, currency)}</span>
          <div className={styles.bars} aria-hidden="true">
            {Boolean(wallets) && <i className={styles.walletBar} style={{ height: `${Math.abs(wallets ?? 0) / ceiling * 46}%` }} />}
            {Boolean(beneficiaries) && <i className={styles.beneficiaryBar} style={{ height: `${Math.abs(beneficiaries ?? 0) / ceiling * 46}%` }} />}
          </div>
          <span>{label}</span>
        </li>
      ))}
    </ul>
    </div>
  </div>;
}

function Partition({ partition, currency }: { partition: Record<string, unknown>; currency: string }) {
  const remaining = minorAmount(partition.remaining ?? partition.salaryRemaining);
  const wallets = minorAmount(partition.toWallets ?? partition.wallets ?? partition.walletAmount);
  const beneficiaries = minorAmount(partition.toBeneficiaries ?? partition.beneficiaries ?? partition.beneficiaryAmount);
  const total = remaining !== undefined && wallets !== undefined && beneficiaries !== undefined
    ? Math.max(0, remaining) + Math.max(0, wallets) + Math.max(0, beneficiaries) : 0;
  const walletPercent = total > 0 ? Math.max(0, wallets ?? 0) / total * 100 : 0;
  const beneficiaryPercent = total > 0 ? Math.max(0, beneficiaries ?? 0) / total * 100 : 0;
  return <div className={styles.partitionBody}>
    <div className={styles.gauge} style={{ "--beneficiaries": `${beneficiaryPercent}%`, "--wallet-start": `${100 - walletPercent}%` } as CSSProperties}>
      <div><small>Salary Remaining</small><strong>{money(remaining, currency)}</strong>
        {total > 0 && <span>{Math.round(Math.max(0, remaining ?? 0) / total * 100)}% left</span>}
      </div>
    </div>
    <div className={styles.partitionBreakdown}>
      <p><strong>{money(wallets ?? 0, currency)}</strong><small>Wallets</small></p>
      <p><strong>{money(beneficiaries ?? 0, currency)}</strong><small>Beneficiaries</small></p>
    </div>
  </div>;
}
