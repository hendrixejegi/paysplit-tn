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
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close();
      }} onClose={() => trigger.current?.focus()}>
      <header className={panel.header}>
        <h2 id="onboarding-dialog-title" tabIndex={-1}>Complete Onboarding</h2>
      </header>
      <div className={panel.body}>
        <div className={panel.progress}>
          <div><h3>Complete your account setup</h3><p>Verify your account to upgrade to Tier 2. Unlock splitting and get a dedicated account number</p></div>
          <div className={panel.ring} role="img" aria-label="34 percent complete"><span>34%</span></div>
        </div>
        <ol className={panel.steps}>
          <li>
            <div><h3>Signup Account</h3><p>Create your Paysplit account</p></div>
            <span className={panel.done}><span aria-hidden="true">✓</span> Done</span>
          </li>
          <li aria-current="step">
            <div><h3>Complete KYC</h3><p>Verify using a government-issued ID</p></div>
            <Link href={kycHref} className={panel.start} aria-label="Start KYC">Start</Link>
          </li>
          <li>
            <div><h3>Setup Checklist</h3><p>Add salary source and set your first rule.</p></div>
            <button type="button" className={panel.start} aria-label="Start Setup Checklist"
              disabled title="Setup Checklist is not available yet">Start</button>
          </li>
        </ol>
      </div>
    </dialog>
  </>;
}
