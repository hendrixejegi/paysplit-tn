"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { SetupChecklist } from "./setup-checklist";
import styles from "./dashboard.module.css";
import panel from "./onboarding-dialog.module.css";

export function OnboardingDialog({ kycHref, needsKyc, currency, autoOpenSetup, percent }: {
  kycHref: string; needsKyc: boolean; currency: string; autoOpenSetup: boolean; percent: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [setupOpen, setSetupOpen] = useState(autoOpenSetup);
  const progress = Math.max(0, Math.min(100, percent));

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
          <div><h3>Complete your account setup</h3><p>{needsKyc
            ? "Verify your account to upgrade to Tier 2 and get a dedicated account number."
            : "Add your salary source and configure how PaySplit splits your salary."}</p></div>
          <div className={panel.ring} style={{ "--progress": `${progress}%` } as CSSProperties}
            role="img" aria-label={`${progress} percent complete`}><span>{progress}%</span></div>
        </div>
        <ol className={panel.steps}>
          <li>
            <div><h3>Signup Account</h3><p>Create your Paysplit account</p></div>
            <span className={panel.done}><span aria-hidden="true">✓</span> Done</span>
          </li>
          <li aria-current={needsKyc ? "step" : undefined}>
            <div><h3>Complete KYC</h3><p>Verify using a government-issued ID</p></div>
            {needsKyc ? <Link href={kycHref} className={panel.start} aria-label="Start KYC"
              onClick={() => dialog.current?.close()}>Start</Link>
              : <span className={panel.done}><span aria-hidden="true">✓</span> Done</span>}
          </li>
          <li aria-current={needsKyc ? undefined : "step"}>
            <div><h3>Setup Checklist</h3><p>Add salary source and set your first rule.</p></div>
            <button type="button" className={panel.start} aria-label="Start Setup Checklist"
              disabled={needsKyc} onClick={() => {
                dialog.current?.close();
                setSetupOpen(true);
              }}>Start</button>
          </li>
        </ol>
      </div>
    </dialog>
    {setupOpen && <SetupChecklist currency={currency} onClose={() => {
      setSetupOpen(false);
      const url = new URL(window.location.href);
      if (url.searchParams.get("setup") === "checklist") {
        url.searchParams.delete("setup");
        window.history.replaceState(null, "", url);
      }
      trigger.current?.focus();
    }} />}
  </>;
}
