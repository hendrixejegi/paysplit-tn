"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { resolveSetupRecipient, saveSetupRecipient } from "../dashboard/setup-actions";
import { changeBeneficiary, removeBeneficiary } from "./destination-actions";
import styles from "./destination.module.css";

type Choice = { id: string; name: string };
export type DestinationDetails = {
  id: string; name: string; categoryId?: string; narration?: string; status?: string;
  fields: [string, string][];
};

export function DestinationDialog({ mode, details, categories, banks, returnTo }: {
  mode: "wallet" | "view" | "edit" | "remove" | "add"; details?: DestinationDetails;
  categories: Choice[]; banks: Choice[]; returnTo: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = { wallet: "Wallet Details", view: "Beneficiary Details", edit: "Edit Beneficiary",
    remove: "Remove Beneficiary", add: "Add Beneficiary" }[mode];

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function close() {
    dialog.current?.close();
    router.replace(returnTo, { scroll: false });
  }

  async function resolve() {
    setBusy(true);
    setError("");
    try {
      const result = await resolveSetupRecipient({ bankCode, accountNumber });
      if (result.expired) window.location.replace("/api/auth/expired");
      else if (result.name) setAccountName(result.name);
      else setError(result.error ?? "Couldn’t verify this account.");
    } catch {
      setError("Couldn’t verify this account. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (mode === "add" && !accountName) || (mode !== "add" && !details)) return;
    const fields = new FormData(event.currentTarget);
    const narration = String(fields.get("narration") ?? "").trim();
    setBusy(true);
    setError("");
    try {
      const result = mode === "add" ? await saveSetupRecipient({
        bankCode, accountNumber, categoryId: fields.get("categoryId"), narration: narration || undefined,
      }) : mode === "edit" ? await changeBeneficiary(details!.id, {
        categoryId: fields.get("categoryId"), narration: narration || null, status: fields.get("status"),
      }) : await removeBeneficiary(details!.id);
      if (result.expired) window.location.replace("/api/auth/expired");
      else if (result.saved) {
        close();
        router.refresh();
      } else setError(result.error ?? "Couldn’t save. Try again.");
    } catch {
      setError("Couldn’t save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const readOnly = mode === "wallet" || mode === "view";
  return <dialog ref={dialog} className={`auth-dialog ${styles.dialog}`} aria-labelledby="destination-dialog-title"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <header><h2 id="destination-dialog-title">{title}</h2><button type="button" aria-label="Close details" disabled={busy} onClick={close}>×</button></header>
    {mode !== "add" && !details ? <p role="alert">These details are unavailable.</p> : readOnly ? <>
      <h3>{details?.name}</h3>
      <dl>{details?.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </> : <form onSubmit={submit}>
      <fieldset disabled={busy}>
        {mode === "remove" ? <p>Remove {details?.name}? This also removes any linked split rule.</p> : <>
          {mode === "add" && <>
            <label>Bank Name<select required value={bankCode} onChange={event => { setBankCode(event.target.value); setAccountName(""); }}>
              <option value="">Select a bank</option>{banks.map(bank => <option key={bank.id} value={bank.id}>{bank.name}</option>)}
            </select></label>
            <label>Account Number<input required inputMode="numeric" pattern="[0-9]{10}" value={accountNumber}
              onChange={event => { setAccountNumber(event.target.value.replace(/\D/g, "").slice(0, 10)); setAccountName(""); }} /></label>
            {accountName ? <p role="status">{accountName} ✓</p> :
              <button type="button" disabled={!bankCode || accountNumber.length !== 10} onClick={resolve}>Verify account</button>}
          </>}
          <label>Category<select name="categoryId" required defaultValue={details?.categoryId ?? ""}>
            <option value="">Select a category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></label>
          <label>Payment Narration (optional)<input name="narration" maxLength={100} defaultValue={details?.narration} /></label>
          {mode === "edit" && <label>Status<select name="status" defaultValue={details?.status === "paused" ? "paused" : "active"}>
            <option value="active">Active</option><option value="paused">Paused</option>
          </select></label>}
        </>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" onClick={close} disabled={busy}>Cancel</button>
        <button type="submit" className="primary" disabled={busy || (mode === "add" && !accountName)}>
          {busy ? "Working…" : mode === "remove" ? "Remove Beneficiary" : "Save Beneficiary"}
        </button>
      </footer>
    </form>}
  </dialog>;
}
