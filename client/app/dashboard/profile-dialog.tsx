"use client";

import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { ProfileAvatar } from "../profile/profile-avatar";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutFromDashboard } from "./logout-action";
import dashboard from "./dashboard.module.css";
import styles from "./profile-dialog.module.css";

export function ProfileDialog({ firstName, fullName, tier, accountNumber, accountName, bankName, photo }: {
  photo?: string;
  firstName?: string; fullName: string; tier?: string;
  accountNumber?: string; accountName?: string; bankName?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();
  const trigger = useRef<HTMLButtonElement>(null);
  const logOutButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (dialog.current?.open) {
      (confirming ? cancelButton : logOutButton).current?.focus();
    }
  }, [confirming]);

  function backToProfile() {
    setError("");
    setConfirming(false);
  }

  async function copyNumber() {
    if (!accountNumber) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopyStatus("Account number copied.");
    } catch {
      setCopyStatus("Couldn’t copy the account number.");
    }
  }

  async function signOut() {
    setPending(true);
    setError("");
    try {
      const result = await logoutFromDashboard();
      if (result.error) {
        setError(result.error);
        return;
      }
      dialog.current?.close();
      queryClient.clear();
      window.location.replace("/");
    } catch {
      setError("Couldn’t sign out. Try again.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <button ref={trigger} type="button" className={dashboard.profile} aria-haspopup="dialog"
      aria-label={firstName ? `Open profile for ${firstName}` : "Open profile"} onClick={() => dialog.current?.showModal()}>
      <ProfileAvatar url={photo} size={23} /> {firstName ?? "Account"}
    </button>
    <dialog ref={dialog} className={`auth-dialog ${styles.modal}`} aria-labelledby="dashboard-profile-title"
      aria-describedby={confirming ? "dashboard-signout-description" : undefined}
      onClose={() => {
        backToProfile();
        setCopyStatus("");
        trigger.current?.focus();
      }}
      onCancel={(event) => {
        if (pending || confirming) event.preventDefault();
        if (confirming && !pending) backToProfile();
      }}>
      {confirming ? <>
        <div className={styles.confirmBody}>
          <h2 id="dashboard-profile-title">Sign out of Paysplit?</h2>
          <p id="dashboard-signout-description">If you sign out, you’ll need to sign in again on all devices to access your account.</p>
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </div>
        <Divider />
        <div className={styles.actions}>
          <button ref={cancelButton} type="button" className={styles.secondary} disabled={pending} onClick={backToProfile}>Cancel</button>
          <button type="button" className="primary" disabled={pending} onClick={signOut}>{pending ? "Signing out…" : "Sign out"}</button>
        </div>
      </> : <>
        <header className={styles.profileHeader}>
          <ProfileAvatar className={styles.avatar} url={photo} size={45} />
          <div className={styles.identity}>
            <h2 id="dashboard-profile-title">{fullName}</h2>
            {tier && <p>{tier}</p>}
          </div>
          <button type="button" className={styles.close} aria-label="Close profile" onClick={() => dialog.current?.close()}>
            <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
          </button>
        </header>
        <Image src="/dashboard/profile-Divider.svg" width={400} height={1} alt="" />
        <dl className={styles.account}>
          <div>
            <dt>Account Number:</dt>
            <dd>
              <span className={styles.number}>{accountNumber ?? "Unavailable"}</span>
              {accountNumber && <button className={styles.copy} type="button" onClick={copyNumber} aria-label="Copy account number">
                <Image src="/dashboard/profile-VuesaxBoldCopy.svg" width={24} height={24} alt="" />
              </button>}
              {copyStatus && <p className={styles.copyStatus} role="status">{copyStatus}</p>}
            </dd>
          </div>
          <div><dt>Account Name:</dt><dd>{accountName ?? "Unavailable"}</dd></div>
          <div><dt>Bank Name:</dt><dd>{bankName ?? "Unavailable"}</dd></div>
        </dl>
        <Divider />
        <div className={styles.actions}>
          <button ref={logOutButton} type="button" className={styles.secondary} onClick={() => setConfirming(true)}>Log Out</button>
          <Link href="/profile" className="primary" onClick={() => dialog.current?.close()}>View Profile</Link>
        </div>
      </>}
    </dialog>
  </>;
}

function Divider() {
  return <div className={styles.divider}><Image src="/dashboard/profile-DividerWrap.svg" width={400} height={25} alt="" /></div>;
}
