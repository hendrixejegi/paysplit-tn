import type { ReactNode } from "react";
import dash from "./dashboard/dashboard.module.css";
import destination from "./destination/destination.module.css";
import kyc from "./onboarding/kyc/profile-basics.module.css";
import profile from "./profile/profile.module.css";
import table from "./transactions/transactions.module.css";
import styles from "./skeleton.module.css";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`${styles.block} ${className}`} />;
}

export function LoadingRegion({ label, children, className }: {
  label: string; children: ReactNode; className?: string;
}) {
  return <div className={className}>
    <LoadingStatus label={label} />
    <div aria-hidden="true" aria-busy="true" inert>{children}</div>
  </div>;
}

export function LoadingStatus({ label }: { label: string }) {
  return <span className="sr-only" role="status">Loading {label}…</span>;
}

function Lines({ count = 2 }: { count?: number }) {
  return <div className={styles.lines}>
    {Array.from({ length: count }, (_, i) => <SkeletonBlock key={i} className={i % 2 ? "w-1/2" : "w-3/4"} />)}
  </div>;
}

export function TableSkeletonRows({ columns, rows = 4 }: { columns: number; rows?: number }) {
  return Array.from({ length: rows }, (_, row) => <tr aria-hidden="true" key={row}>
    {Array.from({ length: columns }, (_, col) => <td key={col}>
      <SkeletonBlock className={col === 0 ? "min-w-12 w-4/5" : "min-w-8 w-3/5"} />
    </td>)}
  </tr>);
}

function TableShape({ columns = 6 }: { columns?: number }) {
  return <div className={table.tableWrap}><table>
    <thead><tr>{Array.from({ length: columns }, (_, col) =>
      <th key={col}><SkeletonBlock className="min-w-10 w-3/4" /></th>)}</tr></thead>
    <tbody><TableSkeletonRows columns={columns} /></tbody>
  </table></div>;
}

export function WalletShapes({ compact = false }: { compact?: boolean }) {
  const grid = compact ? "grid gap-3" : "mb-5 grid grid-cols-3 gap-4 max-[1000px]:grid-cols-2 max-[620px]:grid-cols-1";
  return <div className={grid}>{Array.from({ length: 3 }, (_, i) =>
    <div key={i} className={compact ? styles.compactWallet : destination.wallet}>
      <div className="grid grid-cols-[auto_1fr] items-center gap-3">
        <SkeletonBlock className="h-10 w-10 rounded-xl" /><Lines />
      </div>
      {!compact && <div className="mt-5 grid gap-4"><SkeletonBlock className="h-2 w-full" /><Lines /></div>}
    </div>)}</div>;
}

export function ChartShape() {
  return <div className={styles.chart}>
    <div className={styles.plot} />
    <div className="flex justify-between gap-3 pt-3">
      {Array.from({ length: 6 }, (_, i) => <SkeletonBlock key={i} className="h-2 w-9" />)}
    </div>
  </div>;
}

export function FormShape({ fields = 4, firstWide = false }: { fields?: number; firstWide?: boolean }) {
  return <div className="grid grid-cols-2 gap-4 max-[520px]:grid-cols-1">
    {Array.from({ length: fields }, (_, i) => <div key={i} className={`grid gap-2 ${firstWide && i === 0 ? "col-span-full" : ""}`}>
      <SkeletonBlock className="w-24" /><SkeletonBlock className="h-12 w-full rounded-xl" />
    </div>)}
  </div>;
}

export function AllocationShape() {
  return <div className={styles.allocation}>
    <div className="grid grid-cols-3 gap-4 max-[520px]:grid-cols-2">
      {[0, 1, 2].map(i => <Lines key={i} />)}
    </div>
    <SkeletonBlock className="mt-5 h-4 w-full" />
  </div>;
}

function NavigationShape({ mode = "app" }: { mode?: "app" | "landing" | "kyc" }) {
  const landing = mode === "landing";
  return <div className={landing ? "landing-bar" : mode === "kyc" ? kyc.topbar : dash.topbar}>
    <SkeletonBlock className="h-7 w-24" />
    <div className={landing ? `marketing-labels ${styles.publicNav}` : mode === "kyc" ? kyc.navigation : dash.nav}>
      {[0, 1, 2, 3].map(i => <div className="px-2 py-3" key={i}><SkeletonBlock className="w-12" /></div>)}
    </div>
    <div className={landing ? "landing-actions" : mode === "kyc" ? kyc.utilities : dash.utilities}>
      <SkeletonBlock className="h-9 w-9 rounded-xl" /><SkeletonBlock className="h-9 w-16 rounded-xl" />
    </div>
  </div>;
}

function PageHeading() {
  return <div className={table.overview}><div className="w-48"><Lines /></div></div>;
}

export function LedgerShape({ columns = 7, tableOnly = false }: { columns?: number; tableOnly?: boolean }) {
  if (tableOnly) return <TableShape columns={columns} />;
  return <div className={table.panel}>
    <div className={table.panelHeader}><SkeletonBlock className="w-44" /><SkeletonBlock className="h-9 w-36 rounded-xl" /></div>
    <TableShape columns={columns} />
  </div>;
}

export function DashboardSkeleton() {
  return <LoadingRegion label="dashboard" className={dash.page}>
    <NavigationShape />
    <div className={`${dash.hero} ${styles.dark}`}>
      <div className="grid gap-3"><SkeletonBlock className="h-9 w-4/5" /><Lines count={1} /></div>
      <div className={dash.banner}><SkeletonBlock className="h-16 w-full rounded-2xl" /></div>
      <div className={dash.heroActions}><SkeletonBlock className="h-10 w-28 rounded-xl" /></div>
    </div>
    <div className={dash.overview}>
      {[0, 1, 2, 3].map(i => <div key={i} className={i === 0 ? dash.balance : dash.metric}>
        <Lines /><SkeletonBlock className="mt-4 h-7 w-2/3" />
      </div>)}
    </div>
    <div className={dash.panels}>
      <div className={dash.cash}><Lines /><ChartShape /></div>
      <div className={styles.card}><Lines /><SkeletonBlock className={styles.partition} /></div>
      <LedgerShape /><div className={styles.card}><WalletShapes compact /></div>
    </div>
  </LoadingRegion>;
}

export function DataPageSkeleton({ page }: { page: "transactions" | "wallets" | "beneficiaries" | "split rules" }) {
  return <LoadingRegion label={page} className={dash.page}>
    <NavigationShape />
    <div className={table.main}>
      <PageHeading />
      <div className={table.surface}>
        {page === "split rules" && <AllocationShape />}
        {(page === "wallets" || page === "beneficiaries") && <div className={destination.toolbar}>
          <SkeletonBlock className="h-10 w-40 rounded-xl" /><SkeletonBlock className="h-10 w-32 rounded-xl" />
        </div>}
        {page === "wallets" && <WalletShapes />}
        <LedgerShape columns={page === "transactions" ? 8 : 6} />
      </div>
    </div>
  </LoadingRegion>;
}

export function ProfileSkeleton() {
  return <LoadingRegion label="profile" className={dash.page}>
    <NavigationShape />
    <div className={profile.overview}><div className="w-48"><Lines /></div></div>
    <div className={profile.layout}>
      <div className={styles.card}>
        <SkeletonBlock className="mb-4 h-20 w-20 rounded-full" /><Lines count={3} />
      </div>
      <div className="grid gap-4">
        {[0, 1, 2].map(i => <div className={styles.card} key={i}><Lines count={1} /><FormShape fields={i === 1 ? 2 : 4} /></div>)}
      </div>
    </div>
  </LoadingRegion>;
}

const kycLabels = ["profile basics", "identity verification", "liveness verification"];

export function KycSkeleton({ step }: { step: 0 | 1 | 2 }) {
  return <LoadingRegion label={kycLabels[step]} className={kyc.page}>
    <NavigationShape mode="kyc" />
    <div className={kyc.overview}><div className="w-48"><Lines /></div></div>
    <div className={kyc.panel}>
      <div className={kyc.progress}>
        <SkeletonBlock className={`${kyc.illustration} h-36 w-36 rounded-full`} />
        <ol>{kycLabels.map(label => <li key={label}>
          <SkeletonBlock className="h-7 w-7 rounded-full" /><SkeletonBlock className="w-20 max-w-full" />
        </li>)}</ol>
      </div>
      <div className={kyc.workArea}>
        <div className={kyc.stepActions}><SkeletonBlock className="w-16" /><SkeletonBlock className="w-16" /></div>
        <div className={kyc.form}>
          <div className="grid gap-5">
            <Lines />
            {step === 0 ? <FormShape fields={2} firstWide />
              : step === 1 ? <><FormShape fields={3} firstWide /><SkeletonBlock className="h-24 w-full rounded-xl" /></>
              : <SkeletonBlock className="mx-auto aspect-video h-auto w-full max-w-md rounded-2xl" />}
          </div>
          <SkeletonBlock className="ml-auto h-11 w-28 rounded-xl" />
        </div>
      </div>
    </div>
  </LoadingRegion>;
}

export function LandingSkeleton() {
  return <LoadingRegion label="PaySplit" className={`landing ${styles.dark}`}>
    <NavigationShape mode="landing" />
    <div className="landing-hero">
      <div className="hero-message"><SkeletonBlock className="h-14 w-[min(75%,340px)]" />
        <SkeletonBlock className="mt-3 h-14 w-[min(60%,270px)]" />
        <div className="store-badges"><SkeletonBlock className="h-14 w-32 rounded-3xl" /><SkeletonBlock className="h-14 w-32 rounded-3xl" /></div>
      </div>
      <div className={styles.heroPreview}><SkeletonBlock className="aspect-video w-full rounded-2xl" /></div>
    </div>
  </LoadingRegion>;
}
