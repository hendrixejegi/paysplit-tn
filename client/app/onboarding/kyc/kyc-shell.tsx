import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./profile-basics.module.css";

export function KycShell({ firstName, step, headingId, children }: {
  firstName?: string; step: 0 | 1 | 2; headingId: string; children: ReactNode;
}) {
  const previous = <><Image src="/kyc/imgVuesaxLinearArrowLeft.svg" width={18} height={18} alt="" /> Previous</>;
  return <div className={styles.page}>
    <header className={styles.topbar}>
      <Link href="/dashboard" className={styles.brand}>
        <Image src="/kyc/imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit
      </Link>
      <nav className={styles.navigation} aria-label="Main navigation">
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/transactions">Transactions</Link><span>My Wallet</span><Link href="/split-rules">Split Rules</Link>
      </nav>
      <div className={styles.utilities}>
        <span className={styles.utilityIcon}><Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" /></span>
        <span className={styles.utilityIcon}><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></span>
        <span className={styles.profile}>
          <Image src="/kyc/imgAvatar.png" width={23} height={23} alt="" />
          {firstName || "Account"}
        </span>
      </div>
    </header>
    <main>
      <div className={styles.overview}>
        <h1>Complete KYC</h1>
        <nav aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link><span aria-hidden="true">/</span><span aria-current="page">Onboarding</span></nav>
      </div>
      <div className={styles.panel}>
        <aside className={styles.progress} aria-label="Verification progress">
          <Image className={styles.illustration} src="/kyc/img7Xm692033068119C1.png" width={144} height={144} alt="" />
          <ol>
            {["Profile Basics", "Identity Verification", "Biometrics Liveness"].map((label, index) => (
              <li key={label} aria-current={index === step ? "step" : undefined}>
                <Image src={index === step ? "/kyc/imgVuesaxBoldTickCircle.svg" : index < step ? "/kyc/identity-imgVuesaxBoldTickCircle.svg" : "/kyc/imgVuesaxLinearTickCircle.svg"} width={27.3} height={27.3} alt="" />
                {label}
              </li>
            ))}
          </ol>
          <p>We’ll use this number for verification and messages about your account.</p>
        </aside>
        <section className={styles.workArea} aria-labelledby={headingId}>
          <div className={styles.stepActions}>
            {step === 0 ? <button type="button" disabled>{previous}</button> :
              <Link href={step === 2 ? "/onboarding/kyc/identity" : "/onboarding/kyc"}>{previous}</Link>}
            <Link href="/dashboard">Skip step <Image src="/kyc/imgVuesaxLinearArrowRight.svg" width={18} height={18} alt="" /></Link>
          </div>
          {children}
        </section>
      </div>
    </main>
  </div>;
}
