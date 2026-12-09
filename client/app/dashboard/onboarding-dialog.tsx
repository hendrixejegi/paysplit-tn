"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import styles from "./dashboard.module.css";
import panel from "./onboarding-dialog.module.css";

export function OnboardingDialog({ kycHref }: { kycHref: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  return <>
    <button ref={trigger} type="button" className={`primary ${styles.onboardingAction}`}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      Complete Onboarding
      <Image src="/auth/0-imgVuesaxLinearArrowRight1.svg" width={16} height={16} alt="" />
    </button>
    <dialog ref={dialog} className={`auth-dialog ${panel.dialog}`} aria-labelledby="onboarding-dialog-title"
      onClose={() => trigger.current?.focus()}>
      <header className={panel.header}>
        <h2 id="onboarding-dialog-title">Onboarding Progress</h2>
        <button type="button" className={panel.close} aria-label="Close onboarding progress" onClick={() => dialog.current?.close()}>
          <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
        </button>
      </header>
      <div className={panel.body}>
        <div className={panel.progress}>
          <div><strong>1 of 3</strong><p>Steps completed</p></div>
          <div className={panel.ring} role="img" aria-label="33 percent complete"><span>33%</span></div>
        </div>
        <ol className={panel.steps}>
          <li>
            <div><h3>Signup Account</h3><p>Create your Paysplit account</p></div>
            <span className={panel.done}><Image src="/kyc/imgVuesaxBoldTickCircle.svg" width={18} height={18} alt="" /> Done</span>
          </li>
          <li aria-current="step">
            <div><h3>Complete KYC</h3><p>Verify using a government-issued ID</p></div>
            <Link href={kycHref} className={`primary ${panel.start}`} aria-label="Start KYC">Start</Link>
          </li>
          <li>
            <div><h3>Setup Checklist</h3><p>Add salary source and set your first rule.</p></div>
            <span className={panel.pending}>Later</span>
          </li>
        </ol>
      </div>
    </dialog>
  </>;
}
