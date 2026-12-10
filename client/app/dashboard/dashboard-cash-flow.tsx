"use client";

import { ChartShape, LoadingRegion, SkeletonBlock } from "@/app/skeleton";

import { useQuery } from "@tanstack/react-query";
import { money } from "@/lib/dashboard";
import { readQuery } from "@/lib/client-query";
import type { cashFlowData } from "@/lib/dashboard-cash-flow";
import styles from "./dashboard.module.css";

type CashFlow = ReturnType<typeof cashFlowData>;

export function DashboardCashFlow({ from, to, search, type, currency, initial }: {
  from?: string; to?: string; search?: string; type: string; currency: string; initial?: CashFlow;
}) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const { data, isPending, isLoadingError: unavailable, refetch } = useQuery({
    queryKey: ["dashboard-cash-flow", from ?? "", to ?? ""],
    queryFn: ({ client, signal }) => readQuery<CashFlow>(`/api/dashboard/cash-flow?${params}`, client, signal),
    initialData: initial,
  });
  const { buckets = [], chartTotal } = data ?? {};
  return (
        <section className={styles.cash}>
          <div className={styles.cashHeader}>
            <div><h2>Salary Allocation &amp; Split Cash Flow</h2>
              {isPending ? <SkeletonBlock className="mt-2 h-6 w-32" /> : <strong>{money(chartTotal, currency)}</strong>}
            </div>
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
          {isPending ? <LoadingRegion label="cash flow"><ChartShape /></LoadingRegion> :
            <CashChart buckets={buckets} currency={currency} unavailable={unavailable} />}
          {unavailable && <button type="button" onClick={() => void refetch()}>Retry loading cash flow</button>}
        </section>
  );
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
    <ul className={styles.chart} data-dense={buckets.length > 9} aria-label="Cash flow by period">
      {buckets.map(({ label, wallets, beneficiaries }, i) => (
        <li key={i} title={`${label}: Wallets ${money(wallets, currency)}, Beneficiaries ${money(beneficiaries, currency)}`}>
          <span className="sr-only">Wallets {money(wallets, currency)}, Beneficiaries {money(beneficiaries, currency)}</span>
          <div className={styles.bars} aria-hidden="true">
            {Boolean(wallets) && <i className={styles.walletBar} style={{ height: `${Math.abs(wallets ?? 0) / ceiling * 46}%` }} />}
            {Boolean(beneficiaries) && <i className={styles.beneficiaryBar} style={{ height: `${Math.abs(beneficiaries ?? 0) / ceiling * 46}%` }} />}
          </div>
          <span className={styles.periodLabel} title={label}>{label}</span>
        </li>
      ))}
    </ul>
    </div>
  </div>;
}
