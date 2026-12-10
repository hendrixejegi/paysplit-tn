import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DataPageSkeleton } from "@/app/skeleton";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { list, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import { ProfileDialog } from "../dashboard/profile-dialog";
import dash from "../dashboard/dashboard.module.css";
import table from "../transactions/transactions.module.css";
import { AddRuleButton, RuleDialog } from "./rule-dialog";
import { ruleDetails } from "./rule-details";
import { RuleListPanel } from "./rule-list-panel";

const tabs = [["all", "All"], ["active", "Active"], ["paused", "Paused"]] as const;
const limit = 10;

export default function SplitRulesPage({ searchParams }: PageProps<"/split-rules">) {
  return <Suspense fallback={<DataPageSkeleton page="split rules" />}><Rules searchParams={searchParams} /></Suspense>;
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
        <AddRuleButton currency={displayCurrency} />
      </div>
      <div className={table.surface}>
        <RuleListPanel page={page} status={status} search={search} displayCurrency={displayCurrency}
          initialHistory={history.failed ? undefined : history.data} initialSummary={summary.failed ? undefined : summary.data} />
      </div>
      {mode && <RuleDialog key={`${mode}:${id ?? ""}`} mode={mode} rule={rule}
        wallets={options(wallets?.data, "wallets")} beneficiaries={options(beneficiaries?.data, "beneficiaries")} returnTo={href()} />}
    </main>
  </div>;
}
