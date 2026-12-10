"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, type UseFormRegister } from "react-hook-form";
import { useInvalidateDestinations } from "@/lib/destination-queries";
import { parseAllocation } from "@/lib/split-rule-validation";
import { money } from "@/lib/dashboard";
import { submitWalletDetails } from "./wallet-details-action";
import styles from "./destination.module.css";

const colors = ["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"];
type Rule = { id: string; method: "fixed" | "percentage"; value: number };
type Action = "edit" | "move" | "rule";
type Fields = { name: string; categoryId: string; accentColor: string; target: string; amount: string; method: string; value: string };

function showWalletDialog(id: string) {
  const dialog = document.querySelector<HTMLDialogElement>(`#${id}`);
  if (dialog && !dialog.open) dialog.showModal();
}

export function WalletRuleButton({ icon = false }: { icon?: boolean }) {
  return <button type="button" onClick={() => showWalletDialog("wallet-rule-dialog")}>
    {icon && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4v6h6M4.5 10a8 8 0 1 1 .8 7" />
    </svg>}
    Reconfigure Rule
  </button>;
}

function numberValue(input: FormDataEntryValue | null, kobo: boolean) {
  return parseAllocation(String(input ?? ""), kobo ? "fixed" : "percentage");
}

export function WalletControls({ id, name, balance, target, currency, categoryId, accentColor, categories, rule }: {
  id: string; name: string; balance?: number; target?: number; currency: string;
  categoryId?: string; accentColor?: string; categories: { id: string; name: string }[]; rule?: Rule;
}) {
  return <div className={styles.walletActions}>
    <button type="button" onClick={() => showWalletDialog("wallet-edit-dialog")}>Edit Wallet</button>
    <button className="primary" type="button" onClick={() => showWalletDialog("wallet-move-dialog")}>Move</button>
    <WalletForm id="wallet-edit-dialog" title="Edit Wallet" action="edit" itemId={id}>
      {register => <><label>Wallet Name<input {...register("name")} required maxLength={60} defaultValue={name} /></label>
      <label>Category<select {...register("categoryId")} defaultValue={categoryId ?? ""}>
        <option value="">Keep current category</option>
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select></label>
      <label>Accent Color<select {...register("accentColor")} defaultValue={accentColor ?? ""}>
        <option value="">Keep current color</option>
        {colors.map(color => <option key={color} value={color}>{color[0].toUpperCase() + color.slice(1)}</option>)}
      </select></label>
      <label>Budget Target Amount ({currency})<input {...register("target")} type="number" min="0.01" step="0.01" defaultValue={target} /></label></>}
    </WalletForm>
    <WalletForm id="wallet-move-dialog" title="Move to Salary Account" action="move" itemId={id}>
      {register => <><p>Available balance {money(balance, currency)}</p>
      <label>Amount to Move ({currency})<input {...register("amount")} type="number" min="0.01" max={balance} step="0.01" required /></label></>}
    </WalletForm>
    {rule && <LinkedRuleForm rule={rule} currency={currency} />}
  </div>;
}

export function LinkedRuleForm({ rule, currency }: { rule: Rule; currency: string }) {
  return <WalletForm key={`${rule.id}:${rule.method}:${rule.value}`} id="wallet-rule-dialog" title="Reconfigure Rule" action="rule" itemId={rule.id}>
      {register => <><label>Allocation Method<select {...register("method")} defaultValue={rule.method}>
        <option value="fixed">Fixed amount ({currency})</option><option value="percentage">Percentage (%)</option>
      </select></label>
      <label>Allocation Value<input {...register("value")} type="number" min="0.01" step="0.01" required defaultValue={rule.value} /></label></>}
    </WalletForm>;
}

function WalletForm({ id, title, action, itemId, children }: {
  id: string; title: string; action: Action; itemId: string; children: (register: UseFormRegister<Fields>) => ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertainMove, setUncertainMove] = useState(false);
  const { register, handleSubmit, reset } = useForm<Fields>();
  const invalidateDestinations = useInvalidateDestinations();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: unknown) => submitWalletDetails(action, itemId, input),
    onSuccess: result => {
      if (!result.saved) return;
      if (action !== "rule") void invalidateDestinations();
      if (action === "rule" || action === "edit") void queryClient.invalidateQueries({ queryKey: ["split-rules"] });
      if (action === "move") {
        void queryClient.invalidateQueries({ queryKey: ["transaction-history"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard-cash-flow"] });
      }
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    return handleSubmit(async values => {
    if (busy || uncertainMove) return;
    const method = values.method;
    const input = action === "edit" ? {
      name: values.name, categoryId: values.categoryId || undefined, accentColor: values.accentColor || undefined,
      targetAmount: values.target ? numberValue(values.target, true) : null,
    } : action === "move" ? { amount: numberValue(values.amount, true) }
      : { method, value: numberValue(values.value, method === "fixed") };
    setBusy(true);
    setError("");
    try {
      const result = await mutation.mutateAsync(input);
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
    })(event);
  }
  return <dialog id={id} className={`auth-dialog ${styles.dialog}`} aria-labelledby={`${id}-title`}
    onCancel={event => { if (busy) event.preventDefault(); }}
    onClose={() => { if (action === "move") reset({ amount: "" }); if (!uncertainMove) setError(""); }}>
    <header><h2 id={`${id}-title`}>{title}</h2></header>
    <form onSubmit={submit}>
      <fieldset disabled={busy || uncertainMove}>{children(register)}</fieldset>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={event => event.currentTarget.closest("dialog")?.close()}>Cancel</button>
        {uncertainMove ? <button type="button" className="primary" onClick={() => window.location.reload()}>Refresh Wallet</button> :
          <button type="submit" className="primary" disabled={busy}>{busy ? "Working…" : action === "move" ? "Confirm Move" : "Save"}</button>}
      </footer>
    </form>
  </dialog>;
}
