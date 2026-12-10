"use client";

import Image from "next/image";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useInvalidateDestinations } from "@/lib/destination-queries";
import { parseAllocation } from "@/lib/split-rule-validation";
import { useState, type FormEvent } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { createDashboardWallet } from "./wallet-action";
import { saveSetupRule } from "./setup-actions";
import formStyles from "./create-wallet.module.css";
import styles from "./dashboard.module.css";

const dialogId = "dashboard-create-wallet";
const colours = { green: "#0ea824", orange: "#f46b3a", purple: "#823dec", blue: "#2da4ef",
  red: "#d8404e", yellow: "#d9a100", teal: "#008675", pink: "#d74791" };

function numericValue(value: FormDataEntryValue | null, inKobo: boolean) {
  return parseAllocation(String(value ?? ""), inKobo ? "fixed" : "percentage");
}

export function CreateWalletButton({ compact = false }: { compact?: boolean }) {
  return <button type="button" className={`primary ${compact ? styles.smallPrimary : ""}`}
    onClick={() => document.querySelector<HTMLDialogElement>(`#${dialogId}`)?.showModal()}>
    {!compact && <Image src="/dashboard/VuesaxLinearAdd.svg" width={16} height={16} alt="" />}
    Create Wallet
  </button>;
}

export function CreateWalletDialog({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset: resetFields } = useForm<Record<string, string>>({ shouldUnregister: true });
  const invalidateDestinations = useInvalidateDestinations();
  const walletMutation = useMutation({
    mutationFn: createDashboardWallet,
    onSuccess: result => { if (!result.error && "walletId" in result) void invalidateDestinations(); },
  });
  const ruleMutation = useMutation({
    mutationFn: saveSetupRule,
    onSuccess: result => { if (result.saved) void queryClient.invalidateQueries({ queryKey: ["split-rules"] }); },
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [colour, setColour] = useState<keyof typeof colours>("green");
  const [noTarget, setNoTarget] = useState(false);
  const [createdWallet, setCreatedWallet] = useState<{ id?: string; name: string }>();
  const [method, setMethod] = useState("fixed");

  function reset() {
    resetFields();
    setError("");
    setColour("green");
    setNoTarget(false);
    setCreatedWallet(undefined);
    setMethod("fixed");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    return handleSubmit(async fields => {
    if (pending) return;
    const dialog = form.closest("dialog");
    const values = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === "string") values.set(key, value);
    }
    const createRule = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "rule";
    if (!createdWallet && !noTarget) {
      const target = numericValue(values.get("budget"), true);
      if (!Number.isSafeInteger(target) || target <= 0) {
        setError("Enter a valid budget target or select No Targeted Amount.");
        return;
      }
      values.set("targetAmount", String(target));
    }
    setPending(true);
    setError("");
    try {
      const result = createdWallet
        ? await ruleMutation.mutateAsync({
          name: values.get("ruleName"), priority: Number(values.get("priority")), destinationType: "wallet",
          destinationId: createdWallet.id, method, value: numericValue(values.get("allocation"), method === "fixed"),
        })
        : await walletMutation.mutateAsync(values);
      if ("expired" in result && result.expired) {
        window.location.replace("/api/auth/expired");
        return;
      }
      if (result.error) {
        setError(result.error);
        return;
      }
      if (!createdWallet && createRule && "walletId" in result) {
        resetFields();
        setCreatedWallet({ id: result.walletId, name: String(values.get("name")) });
        return;
      }
      resetFields();
      dialog?.close();
      if (createdWallet) router.refresh();
    } catch (problem) {
      unstable_rethrow(problem);
      setError("Couldn’t create the wallet. Try again.");
    } finally {
      setPending(false);
    }
    })(event);
  }

  return <dialog id={dialogId} className={`auth-dialog ${formStyles.dialog}`}
    aria-labelledby="create-wallet-title" onClose={event => {
      event.currentTarget.querySelector("form")?.reset();
      reset();
    }}
    onCancel={(event) => { if (pending) event.preventDefault(); }}>
    <header className={formStyles.header}>
      <h2 id="create-wallet-title">{createdWallet ? "Create Split Rule" : "Create New Wallet"}</h2>
      <button type="button" aria-label="Close" disabled={pending} onClick={event => event.currentTarget.closest("dialog")?.close()}>
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form key={createdWallet ? "rule" : "wallet"} onSubmit={submit} aria-busy={pending}>
      <div className={formStyles.body}>
        {createdWallet ? <>
          <p role="status">{createdWallet.name} was created.</p>
          {createdWallet.id ? <fieldset className={formStyles.fields} disabled={pending}>
            <label>Rule Name<input {...register("ruleName")} required maxLength={80} defaultValue={createdWallet.name} /></label>
            <label>Priority<input {...register("priority")} type="number" min="1" max="100" step="1" required defaultValue="10" /></label>
            <label>Allocation Method<select value={method} onChange={event => setMethod(event.target.value)}>
              <option value="fixed">Fixed Amount (₦)</option><option value="percentage">Percentage (%)</option>
            </select></label>
            <label>{method === "fixed" ? "Allocation Amount (₦)" : "Allocation Percentage (%)"}
              <input key={method} {...register("allocation")} type="number" min="0.01" max={method === "percentage" ? 100 : undefined} step="0.01" required />
            </label>
          </fieldset> : <p role="alert">The wallet was saved, but its identifier is unavailable for creating a rule.</p>}
        </> : <>
          {!categories.length && <p role="alert">Wallet categories are unavailable. Reload the page and try again.</p>}
          <fieldset className={formStyles.fields} disabled={pending}>
            <label>Wallet Name <input {...register("name")} required maxLength={60} placeholder="e.g. Children school fees" /></label>
            <label>Select Category<select {...register("categoryId")} required defaultValue="">
              <option value="" disabled>Choose a category</option>
              {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <div>
              <label>Budget Target Amount (₦)<input {...register("budget")} type="number" min="0.01" step="0.01" inputMode="decimal"
                required={!noTarget} disabled={noTarget} placeholder="e.g. 1500000" /></label>
              <label className={formStyles.checkbox}><input type="checkbox" checked={noTarget}
                onChange={event => setNoTarget(event.target.checked)} /> No Targeted Amount</label>
            </div>
            <label>Accent Color<span className={formStyles.color}>
              <span aria-hidden="true" style={{ backgroundColor: colours[colour] }} />
              <select {...register("accentColor", { onChange: event => setColour(event.target.value as keyof typeof colours) })} value={colour}>
                {Object.keys(colours).map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </span></label>
          </fieldset>
        </>}
        {error && <p className={formStyles.error} role="alert">{error}</p>}
      </div>
      <footer className={formStyles.actions}>
        {createdWallet ? <button type="button" disabled={pending} onClick={event => event.currentTarget.closest("dialog")?.close()}>Done</button>
          : <button type="submit" value="save" disabled={pending || !categories.length}>Save</button>}
        <button type="submit" value="rule" className="primary" disabled={pending || (createdWallet ? !createdWallet.id : !categories.length)}>
          {pending ? "Saving…" : "Create Rule"}
        </button>
      </footer>
    </form>
  </dialog>;
}
