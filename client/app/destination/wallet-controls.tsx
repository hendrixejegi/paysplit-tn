"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { money } from "@/lib/dashboard";
import { submitWalletDetails } from "./wallet-details-action";
import styles from "./destination.module.css";

const colors = ["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"];
type Rule = { id: string; method: "fixed" | "percentage"; value: number };
type Action = "edit" | "move" | "rule";

function showWalletDialog(id: string) {
  const dialog = document.querySelector<HTMLDialogElement>(`#${id}`);
  if (dialog && !dialog.open) dialog.showModal();
}

export function WalletRuleButton() {
  return <button type="button" onClick={() => showWalletDialog("wallet-rule-dialog")}>Reconfigure Rule</button>;
}

function numberValue(input: FormDataEntryValue | null, kobo: boolean) {
  const value = String(input ?? "");
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return NaN;
  if (!kobo) return Number(value);
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function WalletControls({ id, name, balance, target, currency, categoryId, accentColor, categories, rule }: {
  id: string; name: string; balance?: number; target?: number; currency: string;
  categoryId?: string; accentColor?: string; categories: { id: string; name: string }[]; rule?: Rule;
}) {
  return <div className={styles.walletActions}>
    <button type="button" onClick={() => showWalletDialog("wallet-edit-dialog")}>Edit Wallet</button>
    <button className="primary" type="button" onClick={() => showWalletDialog("wallet-move-dialog")}>Move</button>
    <WalletForm id="wallet-edit-dialog" title="Edit Wallet" action="edit" itemId={id}>
      <label>Wallet Name<input name="name" required maxLength={60} defaultValue={name} /></label>
      <label>Category<select name="categoryId" defaultValue={categoryId ?? ""}>
        <option value="">Keep current category</option>
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select></label>
      <label>Accent Color<select name="accentColor" defaultValue={accentColor ?? ""}>
        <option value="">Keep current color</option>
        {colors.map(color => <option key={color} value={color}>{color[0].toUpperCase() + color.slice(1)}</option>)}
      </select></label>
      <label>Budget Target Amount ({currency})<input name="target" type="number" min="0.01" step="0.01" defaultValue={target} /></label>
    </WalletForm>
    <WalletForm id="wallet-move-dialog" title="Move to Salary Account" action="move" itemId={id}>
      <p>Available balance {money(balance, currency)}</p>
      <label>Amount to Move ({currency})<input name="amount" type="number" min="0.01" max={balance} step="0.01" required /></label>
    </WalletForm>
    {rule && <LinkedRuleForm rule={rule} currency={currency} />}
  </div>;
}

export function LinkedRuleForm({ rule, currency }: { rule: Rule; currency: string }) {
  return <WalletForm key={`${rule.id}:${rule.method}:${rule.value}`} id="wallet-rule-dialog" title="Reconfigure Rule" action="rule" itemId={rule.id}>
      <label>Allocation Method<select name="method" defaultValue={rule.method}>
        <option value="fixed">Fixed amount ({currency})</option><option value="percentage">Percentage (%)</option>
      </select></label>
      <label>Allocation Value<input name="value" type="number" min="0.01" step="0.01" required defaultValue={rule.value} /></label>
    </WalletForm>;
}

function WalletForm({ id, title, action, itemId, children }: {
  id: string; title: string; action: Action; itemId: string; children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertainMove, setUncertainMove] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uncertainMove) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const method = values.get("method");
    const input = action === "edit" ? {
      name: values.get("name"), categoryId: values.get("categoryId") || undefined, accentColor: values.get("accentColor") || undefined,
      targetAmount: values.get("target") ? numberValue(values.get("target"), true) : null,
    } : action === "move" ? { amount: numberValue(values.get("amount"), true) }
      : { method, value: numberValue(values.get("value"), method === "fixed") };
    setBusy(true);
    setError("");
    try {
      const result = await submitWalletDetails(action, itemId, input);
      if (result.saved) form.closest("dialog")?.close();
      else {
        setError(result.error ?? "Couldn’t save your changes.");
        if (action === "move" && result.error?.startsWith("Couldn’t confirm")) setUncertainMove(true);
      }
    } catch (problem) {
      unstable_rethrow(problem);
      if (action === "move") {
        setUncertainMove(true);
        setError("Couldn’t confirm the transfer. Check your wallet balance and history before trying again.");
      } else setError("Couldn’t save your changes. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return <dialog id={id} className={`auth-dialog ${styles.dialog}`} aria-labelledby={`${id}-title`}
    onCancel={event => { if (busy) event.preventDefault(); }}
    onClose={event => { if (action === "move") event.currentTarget.querySelector("form")?.reset(); if (!uncertainMove) setError(""); }}>
    <header><h2 id={`${id}-title`}>{title}</h2></header>
    <form onSubmit={submit}>
      <fieldset disabled={busy || uncertainMove}>{children}</fieldset>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={event => event.currentTarget.closest("dialog")?.close()}>Cancel</button>
        {uncertainMove ? <button type="button" className="primary" onClick={() => window.location.reload()}>Refresh Wallet</button> :
          <button type="submit" className="primary" disabled={busy}>{busy ? "Working…" : action === "move" ? "Confirm Move" : "Save"}</button>}
      </footer>
    </form>
  </dialog>;
}
