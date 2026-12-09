import Link from "next/link";
import { amount, dateLabel, minorAmount, money, record, text } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import { WalletControls, WalletRuleButton } from "./wallet-controls";
import styles from "./destination.module.css";

export function WalletOverview({ id, wallet, currency, unavailable, categories }: {
  id: string; wallet: Record<string, unknown>; currency: string; unavailable: boolean;
  categories: { id: string; name: string }[];
}) {
  const name = text(wallet.name) ?? "Wallet";
  const balance = minorAmount(wallet.availableBalance ?? wallet.balance);
  const target = minorAmount(wallet.targetAmount);
  const progress = target && target > 0 ? Math.max(0, amount(wallet.progressPercent) ?? (balance ?? 0) / target * 100) : undefined;
  const linkedRule = record(wallet.linkedRule ?? wallet.rule);
  const ruleId = safeId(linkedRule.id ?? linkedRule.ruleId);
  const method = linkedRule.method === "percentage" ? "percentage" : linkedRule.method === "fixed" ? "fixed" : undefined;
  const allocation = amount(linkedRule.value);
  return <>
    <header className={styles.walletOverviewHeader}>
      <Link href="/destination" aria-label="Back to wallets">←</Link><h2>{name}</h2>
      {!unavailable && <WalletControls id={id} name={name} balance={balance} currency={currency} target={target}
        categoryId={text(wallet.categoryId ?? record(wallet.category).id)} accentColor={text(wallet.accentColor)}
        categories={categories} rule={ruleId && method && allocation !== undefined
          ? { id: ruleId, method, value: method === "fixed" ? allocation / 100 : allocation } : undefined} />}
    </header>
    {unavailable ? <p role="alert" className={styles.walletUnavailable}>Wallet details are unavailable.</p> : <>
      <div className={styles.walletMetrics}>
        {([["Available Balance", balance, "Available in wallet"],
          ["Total Allocated", minorAmount(wallet.totalAllocated ?? wallet.totalAllocatedAmount), "Cumulative salary split"],
          ["Total Moved back", minorAmount(wallet.totalMovedBack ?? wallet.totalMovedBackAmount), "Transferred to salary account"]] as const)
          .map(([label, value, description]) => <section key={label}>
            <h3>{label}</h3><strong>{money(value, currency)}</strong><p>{description}</p>
          </section>)}
        <section><h3>Goal Progress Target</h3>
          <div className={styles.goal}>
            <div><span>{target && target > 0 ? `Target: ${money(target, currency)}` : "No target amount"}</span>
              {progress !== undefined && <b>{Math.round(progress)}%</b>}</div>
            {progress !== undefined && <progress max={100} value={Math.min(100, progress)} aria-label="Goal progress" />}
          </div>
        </section>
      </div>
      <section className={styles.linkedRule} aria-labelledby="wallet-rule-title">
        <h3 id="wallet-rule-title">Linked Rule</h3>
        <div className={styles.ruleInfo}>
          {allocation === undefined || !method ? <p>No linked rule available.</p> : <>
            <div><p>Allocation Method/Value</p><strong>{method === "percentage" ? `${allocation}%` : money(allocation / 100, currency)}</strong></div>
            {linkedRule.updatedAt != null && <p>Last Modified: {dateLabel(linkedRule.updatedAt)}</p>}
            {ruleId && <WalletRuleButton />}
          </>}
        </div>
      </section>
    </>}
  </>;
}
