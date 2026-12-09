"use client";

import Image from "next/image";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import form from "../dashboard/create-wallet.module.css";
import { deleteRule, saveRule, setRuleStatus } from "./rule-actions";

type Option = { id: string; name: string };
export type RuleDetails = {
  id: string; name: string; priority?: number; destinationType: "wallet" | "beneficiary";
  destinationId?: string; destination: string; method: "fixed" | "percentage"; value?: number; status?: string;
};

export function RuleDialog({ mode, rule, wallets, beneficiaries, returnTo }: {
  mode: "add" | "edit" | "status" | "delete"; rule?: RuleDetails;
  wallets: Option[]; beneficiaries: Option[]; returnTo: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [destinationType, setDestinationType] = useState(rule?.destinationType ?? (wallets.length ? "wallet" : "beneficiary"));
  const [method, setMethod] = useState(rule?.method ?? "fixed");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nextStatus = rule?.status === "paused" ? "active" : "paused";
  const title = { add: "Add New Rule", edit: "Edit Split Rule", status: nextStatus === "active" ? "Resume Rule" : "Pause Rule", delete: "Delete Rule" }[mode];
  const options = destinationType === "wallet" ? wallets : beneficiaries;
  const editing = mode === "add" || mode === "edit";
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  function close() {
    dialog.current?.close();
    router.replace(returnTo, { scroll: false });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || (mode !== "add" && !rule)) return;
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
  return <dialog ref={dialog} className={`auth-dialog ${form.dialog}`} aria-labelledby="rule-dialog-title"
    onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
    <header className={form.header}><h2 id="rule-dialog-title">{title}</h2>
      <button type="button" onClick={close} disabled={saving} aria-label="Close">
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form onSubmit={submit}>
      <div className={form.body}>
        {mode !== "add" && !rule ? <p role="alert">This rule is unavailable.</p> : editing ?
          <fieldset className={form.fields} disabled={saving}>
            <label>Rule Name<input name="name" required maxLength={80} defaultValue={rule?.name} /></label>
            <label>Priority<input name="priority" required type="number" min="1" max="100" defaultValue={rule?.priority ?? 10} /></label>
            <label>Destination Type<select value={destinationType} onChange={event => setDestinationType(event.target.value as typeof destinationType)}>
              <option value="wallet">Move to Wallet</option><option value="beneficiary">Send to Beneficiary</option>
            </select></label>
            <label>Destination<select key={destinationType} name="destination" required
              defaultValue={rule?.destinationType === destinationType ? rule.destinationId ?? "" : ""}>
              <option value="">Select a destination</option>
              {rule?.destinationType === destinationType && rule.destinationId && !options.some(option => option.id === rule.destinationId) &&
                <option value={rule.destinationId}>{rule.destination}</option>}
              {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select></label>
            <label>Allocation Method<select value={method} onChange={event => setMethod(event.target.value as typeof method)}>
              <option value="fixed">Fixed Amount (₦)</option><option value="percentage">Percentage (%)</option>
            </select></label>
            <label>Allocation Value<input key={method} name="value" type="number" min="0.01" step="0.01"
              max={method === "percentage" ? 100 : undefined} required defaultValue={method === rule?.method ? rule.value : undefined} /></label>
          </fieldset> : <p>{mode === "delete" ? `Delete ${rule?.name}?` : `${title} for ${rule?.name}?`}</p>}
        {error && <p className={form.error} role="alert">{error}</p>}
      </div>
      <footer className={form.actions}>
        <button type="button" onClick={close} disabled={saving}>Cancel</button>
        <button type="submit" className="primary" disabled={saving || (mode !== "add" && !rule)}>
          {saving ? "Saving…" : editing ? "Save Rule" : title}
        </button>
      </footer>
    </form>
  </dialog>;
}
