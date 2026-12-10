"use client";

import Image from "next/image";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import form from "../dashboard/create-wallet.module.css";
import choices from "../dashboard/setup-checklist.module.css";
import { deleteRule, loadRuleDestinations, saveRule, setRuleStatus } from "./rule-actions";
import styles from "./rule-dialog.module.css";

type Option = { id: string; name: string; balance?: string };
export type RuleDetails = {
  id: string; name: string; priority?: number; destinationType: "wallet" | "beneficiary";
  destinationId?: string; destination: string; method: "fixed" | "percentage"; value?: number; status?: string;
};

export function AddRuleButton({ currency }: { currency: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return <>
    <button ref={trigger} type="button" className="primary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Image src="/dashboard/VuesaxLinearAdd.svg" width={16} height={16} alt="" /> Add New Rule
    </button>
    {open && <RuleDialog mode="add" currency={currency} onClose={() => {
      setOpen(false);
      trigger.current?.focus();
    }} />}
  </>;
}

export function RuleDialog({ mode, rule, wallets = [], beneficiaries = [], returnTo, currency, onClose }: {
  mode: "add" | "edit" | "status" | "delete"; rule?: RuleDetails;
  wallets?: Option[]; beneficiaries?: Option[]; returnTo?: string;
  currency?: string; onClose?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [destinationType, setDestinationType] = useState(rule?.destinationType ?? (currency || wallets.length ? "wallet" : "beneficiary"));
  const [destinations, setDestinations] = useState<Awaited<ReturnType<typeof loadRuleDestinations>>>();
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState(rule?.method ?? "fixed");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nextStatus = rule?.status === "paused" ? "active" : "paused";
  const creating = mode === "add";
  const title = { add: "Create Split Rule", edit: "Edit Split Rule", status: nextStatus === "active" ? "Resume Rule" : "Pause Rule", delete: "Delete Rule" }[mode];
  const loadedOptions = destinations?.[destinationType === "wallet" ? "wallets" : "beneficiaries"];
  const loading = Boolean(currency && !destinations);
  const loadFailed = loadedOptions === null;
  const options = currency ? loadedOptions ?? [] : destinationType === "wallet" ? wallets : beneficiaries;
  const editing = mode === "add" || mode === "edit";
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    if (!currency) return;
    let active = true;
    loadRuleDestinations(currency).then(result => {
      if (active) setDestinations(result);
    }).catch(() => {
      if (active) setDestinations({ wallets: null, beneficiaries: null });
    });
    return () => { active = false; };
  }, [currency, attempt]);
  function close() {
    dialog.current?.close();
    if (onClose) onClose();
    else if (returnTo) router.replace(returnTo, { scroll: false });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || loadFailed || (mode !== "add" && !rule)) return;
    const data = new FormData(event.currentTarget);
    const raw = String(data.get("value") ?? "");
    const [whole, fraction = ""] = raw.split(".");
    const value = /^\d+(\.\d{1,2})?$/.test(raw)
      ? method === "fixed" ? Number(whole) * 100 + Number(fraction.padEnd(2, "0")) : Number(raw) : NaN;
    setSaving(true);
    setError("");
    try {
      const result = editing ? await saveRule(rule?.id, {
        name: data.get("name"), priority: Number(data.get("priority")), destinationType,
        destinationId: data.get("destination"), method, value,
      }) : mode === "status" ? await setRuleStatus(rule!.id, nextStatus) : await deleteRule(rule!.id);
      if ("saved" in result && result.saved) close();
      else setError(result.error ?? "Couldn’t save your changes.");
    } catch (problem) {
      unstable_rethrow(problem);
      setError("Couldn’t save your changes. Try again.");
    } finally {
      setSaving(false);
    }
  }
  return <dialog ref={dialog} className={`auth-dialog ${form.dialog} ${styles.dialog}`} aria-labelledby="rule-dialog-title"
    aria-describedby={creating ? "rule-dialog-description" : undefined}
    onClick={event => { if (event.target === event.currentTarget && !saving) close(); }}
    onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
    <header className={form.header}><h2 id="rule-dialog-title">{title}</h2>
      {creating ? <p id="rule-dialog-description" className={styles.description}>
        Configure automatic distribution of incoming funds.
      </p> : null}
      <button type="button" onClick={close} disabled={saving} aria-label="Close">
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form onSubmit={submit}>
      <div className={form.body}>
        {mode !== "add" && !rule ? <p role="alert">This rule is unavailable.</p> : editing ?
          <fieldset className={styles.fields} disabled={saving}>
            <div className={form.fields}>
              <label>Rule Name *<input name="name" required maxLength={80} placeholder="e.g. Rent payment" defaultValue={rule?.name} /></label>
              <label>Priority<select name="priority" defaultValue={rule?.priority ?? 10}>
                {Array.from({ length: 100 }, (_, index) => index + 1).map(priority =>
                  <option key={priority} value={priority}>{priority}</option>)}
              </select></label>
            </div>
            <fieldset>
              <legend>Destination Type *</legend>
              <div className={choices.destination}>
                {(["wallet", "beneficiary"] as const).map(type => <label key={type}>
                  <span className={choices.destinationIcon} aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                      {type === "wallet" ? <path d="M8 8V6a4 4 0 0 1 8 0v2h-2V6a2 2 0 0 0-4 0v2H8ZM7 9h10a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4Zm4 6v3h2v-3a1.5 1.5 0 1 0-2 0Z" /> :
                        <path d="M12 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM5 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm14 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 13a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm9 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm9 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM8 18a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm8 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />}
                    </svg>
                  </span>
                  <span className={choices.destinationCopy}>
                    <strong>{type === "wallet" ? "Move to Wallet" : "Send to Beneficiary"}</strong>
                    <small>{type === "wallet" ? "Internal budget or savings" : "External bank payout"}</small>
                  </span>
                  <input type="radio" name="destinationType" checked={destinationType === type}
                    value={type} onChange={() => setDestinationType(type)} />
                </label>)}
              </div>
            </fieldset>
            <label className={styles.destination}>{destinationType === "wallet" ? "Select Wallet" : "Select Beneficiary"} *
              <select key={destinationType} name="destination" required disabled={loading || loadFailed}
              defaultValue={rule?.destinationType === destinationType ? rule.destinationId ?? "" : ""}>
              <option value="">{loading ? "Loading destinations…" : loadFailed ? "Destinations unavailable" :
                options.length ? "Select an option" : destinationType === "wallet" ? "No wallets available" : "No beneficiaries available"}</option>
              {rule?.destinationType === destinationType && rule.destinationId && !options.some(option => option.id === rule.destinationId) &&
                <option value={rule.destinationId}>{rule.destination}</option>}
              {options.map(option => <option key={option.id} value={option.id}>
                {option.balance ? `${option.name} (current bal: ${option.balance})` : option.name}
              </option>)}
            </select></label>
            {loading && <span role="status">Loading wallets and beneficiaries…</span>}
            {loadFailed && <div>
              <p role="alert">Couldn’t load {destinationType === "wallet" ? "wallets" : "beneficiaries"}.</p>
              <button type="button" className="text-link" onClick={() => {
                setDestinations(undefined);
                setAttempt(value => value + 1);
              }}>Retry</button>
            </div>}
            <fieldset>
              <legend>Allocation Method &amp; Value *</legend>
              <div className={choices.methods}>
                {(["fixed", "percentage"] as const).map(value => <label key={value}>
                  <input className="sr-only" type="radio" name="method" value={value}
                    checked={method === value} onChange={() => setMethod(value)} />
                  {value === "fixed" ? "Fixed Amount (₦)" : "Percentage (%)"}
                </label>)}
              </div>
              <input key={method} name="value" type="number" inputMode="decimal" min="0.01" step="0.01"
                aria-label={method === "fixed" ? "Fixed allocation amount" : "Allocation percentage"}
                placeholder={method === "fixed" ? "e.g. ₦30,000" : "e.g. 20"}
                max={method === "percentage" ? 100 : undefined} required defaultValue={method === rule?.method ? rule.value : undefined} />
            </fieldset>
          </fieldset> : <p>{mode === "delete" ? `Delete ${rule?.name}?` : `${title} for ${rule?.name}?`}</p>}
        {error && <p className={form.error} role="alert">{error}</p>}
      </div>
      <footer className={form.actions}>
        {!creating && <button type="button" onClick={close} disabled={saving}>Cancel</button>}
        <button type="submit" className={creating ? `primary ${styles.activate}` : "primary"}
          disabled={saving || loading || loadFailed || (!creating && !rule)}>
          {saving ? "Saving…" : creating ? "Activate Split Rule" : editing ? "Save Rule" : title}
        </button>
      </footer>
    </form>
  </dialog>;
}
