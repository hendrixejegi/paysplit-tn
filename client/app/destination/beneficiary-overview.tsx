import Image from "next/image";
import { amount, dateLabel, minorAmount, money, record, text } from "@/lib/dashboard";
import { safeId } from "@/lib/transaction-display";
import { CopyBeneficiaryAccount } from "./copy-beneficiary-account";
import { LinkedRuleForm, WalletRuleButton } from "./wallet-controls";
import styles from "./destination.module.css";

export function BeneficiaryOverview({ beneficiary, name, currency, unavailable }: {
  beneficiary: Record<string, unknown>; name: string; currency: string; unavailable: boolean;
}) {
  if (unavailable) return <p role="alert" className={styles.walletUnavailable}>Beneficiary details are unavailable.</p>;
  const rule = record(beneficiary.linkedRule ?? beneficiary.rule);
  const id = safeId(rule.id ?? rule.ruleId);
  const method = rule.method === "percentage" || rule.method === "fixed" ? rule.method : undefined;
  const value = amount(rule.value);
  const number = text(beneficiary.accountNumber);
  const fullNumber = number && /^\d{10}$/.test(number) ? number : undefined;
  return <aside className={styles.beneficiaryOverview} aria-label="Beneficiary overview">
    <div className={styles.beneficiaryAllocation}>
      <h3><a href="#destination-list-title">
        Total Allocated
        <Image src="/dashboard/VuesaxLinearArrowRight2.svg" width={16} height={16} alt="" />
      </a></h3>
      <strong>{money(minorAmount(beneficiary.totalAllocated ?? beneficiary.totalAllocatedAmount), currency)}</strong>
      <p>Cumulative salary split</p>
    </div>
    <section className={styles.beneficiaryRule} aria-labelledby="beneficiary-linked-rule">
      <h3 id="beneficiary-linked-rule" className={styles.beneficiaryRuleTitle}>Linked Rule</h3>
      <div className={styles.beneficiaryCard}>
        {method && value !== undefined ? <>
          <p>Allocation Method &amp; Value</p>
          <strong>{method === "percentage" ? `${value}%` : money(value / 100, currency)}</strong>
          {id && <><WalletRuleButton icon /><LinkedRuleForm rule={{ id, method, value: method === "fixed" ? value / 100 : value }} currency={currency} /></>}
          {rule.updatedAt != null && <p>Last Modified: {dateLabel(rule.updatedAt)}</p>}
        </> : <p>No linked rule available.</p>}
      </div>
    </section>
    <dl className={styles.beneficiaryCard}>
      <div>
        <dt>Account Number</dt>
        <dd className={styles.beneficiaryNumber}>{fullNumber ?? text(beneficiary.maskedAccountNumber) ?? number ?? "—"}</dd>
        {fullNumber && <CopyBeneficiaryAccount number={fullNumber}><Image src="/dashboard/profile-VuesaxBoldCopy.svg" width={20} height={20} alt="" /></CopyBeneficiaryAccount>}
      </div>
      {[
        ["Account Name", name],
        ["Bank Name", text(beneficiary.bankName ?? record(beneficiary.bank).name)],
        ["Category", text(record(beneficiary.category).name ?? beneficiary.categoryName ?? beneficiary.category)],
        ["Narration", text(beneficiary.narration)],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}
    </dl>
  </aside>;
}
