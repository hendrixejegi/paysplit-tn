"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useInvalidateDestinations } from "@/lib/destination-queries";
import { parseAllocation } from "@/lib/split-rule-validation";
import { resolveSetupRecipient, saveSetupRecipient, saveSetupRule } from "../dashboard/setup-actions";
import formStyles from "../dashboard/create-wallet.module.css";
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
  const queryClient = useQueryClient();
  type Fields = { ruleName: string; priority: string; allocation: string; categoryId: string; narration: string; status: string };
  const { register, handleSubmit, reset } = useForm<Fields>({ shouldUnregister: true });
  const invalidateDestinations = useInvalidateDestinations();
  const mutation = useMutation({
    mutationFn: async (fields: Fields) => {
      const narration = fields.narration?.trim();
      if (created) return saveSetupRule({
        name: fields.ruleName, priority: Number(fields.priority), destinationType: "beneficiary",
        destinationId: created.id, method,
        value: parseAllocation(fields.allocation, method === "fixed" ? "fixed" : "percentage"),
      });
      if (mode === "add") return saveSetupRecipient({
        bankCode, accountNumber, categoryId: fields.categoryId, narration: narration || undefined,
      });
      if (mode === "edit") return changeBeneficiary(details!.id, {
        categoryId: fields.categoryId, narration: narration || null, status: fields.status,
      });
      return removeBeneficiary(details!.id);
    },
    onSuccess: result => {
      if (!result.saved) return;
      if (!created) void invalidateDestinations();
      if (created || mode === "remove" || mode === "edit") void queryClient.invalidateQueries({ queryKey: ["split-rules"] });
    },
  });
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ id?: string; name: string }>();
  const [method, setMethod] = useState("fixed");
  const title = { wallet: "Wallet Details", view: "Beneficiary Details", edit: "Edit Beneficiary",
    remove: "Remove Beneficiary", add: created ? "Create Split Rule" : "Add Recipient/Beneficiary" }[mode];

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

  const submit = (event: FormEvent<HTMLFormElement>) => handleSubmit(async fields => {
    if (busy || (mode === "add" && !accountName) || (mode !== "add" && !details)) return;
    const createRule = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "rule";
    setBusy(true);
    setError("");
    try {
      const result = await mutation.mutateAsync(fields);
      if (result.expired) window.location.replace("/api/auth/expired");
      else if (result.saved) {
        if (mode === "add" && createRule && !created) {
          reset();
          setCreated({ id: "id" in result && typeof result.id === "string" ? result.id : undefined, name: accountName });
          return;
        }
        close();
      } else setError(result.error ?? "Couldn’t save. Try again.");
    } catch {
      setError("Couldn’t save. Try again.");
    } finally {
      setBusy(false);
    }
  })(event);

  const readOnly = mode === "wallet" || mode === "view";
  if (mode === "add") return <dialog ref={dialog} className={`auth-dialog ${formStyles.dialog}`}
    aria-labelledby="destination-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <header className={formStyles.header}>
      <h2 id="destination-dialog-title">{title}</h2>
      <button type="button" aria-label="Close" disabled={busy} onClick={close}>
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form key={created ? "rule" : "beneficiary"} onSubmit={submit} aria-busy={busy}>
      <div className={formStyles.body}>
        {created && <p role="status">{created.name} was added.</p>}
        {created && !created.id ? <p role="alert">The beneficiary was saved, but its identifier is unavailable for creating a rule.</p> :
          <fieldset className={formStyles.fields} disabled={busy}>
            {created ? <>
              <label>Rule Name<input {...register("ruleName")} required maxLength={80} defaultValue={created.name} /></label>
              <label>Priority<input {...register("priority")} type="number" min="1" max="100" step="1" required defaultValue="10" /></label>
              <label>Allocation Method<select value={method} onChange={event => setMethod(event.target.value)}>
                <option value="fixed">Fixed Amount (₦)</option><option value="percentage">Percentage (%)</option>
              </select></label>
              <label>{method === "fixed" ? "Allocation Amount (₦)" : "Allocation Percentage (%)"}
                <input key={method} {...register("allocation")} type="number" min="0.01" max={method === "percentage" ? 100 : undefined} step="0.01" required />
              </label>
            </> : <>
              <label className={styles.addFull}>Bank Name<select required value={bankCode}
                onChange={event => { setBankCode(event.target.value); setAccountName(""); setError(""); }}>
                <option value="">Select a bank</option>{banks.map(bank => <option key={bank.id} value={bank.id}>{bank.name}</option>)}
              </select></label>
              <div>
                <label>Account Number (10 Digits)<input required inputMode="numeric" pattern="[0-9]{10}" value={accountNumber}
                  placeholder="e.g. 1234567898"
                  onChange={event => { setAccountNumber(event.target.value.replace(/\D/g, "").slice(0, 10)); setAccountName(""); setError(""); }} /></label>
                {accountName ? <p role="status" className={styles.verifiedAccount}>{accountName} <span aria-label="verified">✓</span></p> :
                  bankCode && accountNumber.length === 10 && <button className={styles.verifyAccount} type="button" onClick={resolve}>Verify account</button>}
              </div>
              <label className={styles.addCategory}>Select Category<select {...register("categoryId")} required defaultValue="">
                <option value="">Select a category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select></label>
              <label className={styles.addFull}>Payment Narration / Reference Note (optional)
                <input {...register("narration")} maxLength={100} placeholder="e.g. payment for rent" /></label>
            </>}
          </fieldset>}
        {!created && (!banks.length || !categories.length) && <p className={formStyles.error} role="alert">Bank or category options are unavailable. Reload the page and try again.</p>}
        {error && <p className={formStyles.error} role="alert">{error}</p>}
      </div>
      <footer className={formStyles.actions}>
        {created ? <button type="button" disabled={busy} onClick={close}>Done</button>
          : <button type="submit" value="save" disabled={busy || !accountName || !categories.length}>Save</button>}
        <button type="submit" value="rule" className="primary" disabled={busy || (created ? !created.id : !accountName || !categories.length)}>
          {busy ? "Working…" : "Create Rule"}
        </button>
      </footer>
    </form>
  </dialog>;

  return <dialog ref={dialog} className={`auth-dialog ${styles.dialog}`} aria-labelledby="destination-dialog-title"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <header><h2 id="destination-dialog-title">{title}</h2><button type="button" aria-label="Close details" disabled={busy} onClick={close}>×</button></header>
    {!details ? <p role="alert">These details are unavailable.</p> : readOnly ? <>
      <h3>{details?.name}</h3>
      <dl>{details?.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </> : <form onSubmit={submit}>
      <fieldset disabled={busy}>
        {mode === "remove" ? <p>Remove {details?.name}? This also removes any linked split rule.</p> : <>
          <label>Category<select {...register("categoryId")} required defaultValue={details?.categoryId ?? ""}>
            <option value="">Select a category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select></label>
          <label>Payment Narration (optional)<input {...register("narration")} maxLength={100} defaultValue={details?.narration} /></label>
          {mode === "edit" && <label>Status<select {...register("status")} defaultValue={details?.status === "paused" ? "paused" : "active"}>
            <option value="active">Active</option><option value="paused">Paused</option>
          </select></label>}
        </>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" onClick={close} disabled={busy}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Working…" : mode === "remove" ? "Remove Beneficiary" : "Save Beneficiary"}
        </button>
      </footer>
    </form>}
  </dialog>;
}
