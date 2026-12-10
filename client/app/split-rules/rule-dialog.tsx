"use client";

import { LoadingStatus, SkeletonBlock } from "@/app/skeleton";

import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { money } from "@/lib/dashboard";
import { destinationQuery } from "@/lib/destination-queries";
import { ruleSchema, parseAllocation } from "@/lib/split-rule-validation";
import form from "../dashboard/create-wallet.module.css";
import choices from "../dashboard/setup-checklist.module.css";
import { deleteRule, saveRule, setRuleStatus } from "./rule-actions";
import styles from "./rule-dialog.module.css";

const controlClass = "min-h-[60px] w-full min-w-0 rounded-form-control border border-field-border px-3.5 text-base text-field-text";

type Option = { id: string; name: string; balance?: string };
export type RuleDetails = {
  id: string; name: string; priority?: number; destinationType: "wallet" | "beneficiary";
  destinationId?: string; destination: string; method: "fixed" | "percentage"; value?: number; status?: string;
};

export function AddRuleButton({ currency }: { currency: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return <>
    <button ref={trigger} type="button"
      className={`primary ${styles.addRule}`}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Image className="shrink-0" src="/dashboard/VuesaxLinearAdd.svg" width={16} height={16} alt="" /> Add New Rule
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
  const queryClient = useQueryClient();
  const [destinationType, setDestinationType] = useState(rule?.destinationType ?? (currency || wallets.length ? "wallet" : "beneficiary"));
  const { register, handleSubmit, resetField, setError: setFieldError, formState: { errors, isSubmitting: saving } } =
    useForm<{ name: string; priority: number; destination: string; value: string }>({
      defaultValues: {
        name: rule?.name ?? "", priority: rule?.priority ?? 10, destination: rule?.destinationId ?? "",
        value: String(rule?.value ?? ""),
      },
    });
  const [method, setMethod] = useState(rule?.method ?? "fixed");
  const [error, setError] = useState("");
  const nextStatus = rule?.status === "paused" ? "active" : "paused";
  const creating = mode === "add";
  const title = { add: "Create Split Rule", edit: "Edit Split Rule", status: nextStatus === "active" ? "Resume Rule" : "Pause Rule", delete: "Delete Rule" }[mode];
  const destinations = useQuery({
    ...destinationQuery(destinationType === "wallet" ? "wallets" : "beneficiaries"),
    enabled: Boolean(currency),
  });
  const loading = Boolean(currency && destinations.isPending);
  const loadFailed = Boolean(currency && destinations.isLoadingError);
  const options = currency ? (destinations.data ?? []).map(option => ({
    ...option, balance: option.balance === undefined ? undefined : money(option.balance, option.currency ?? currency),
  })) : destinationType === "wallet" ? wallets : beneficiaries;
  const editing = mode === "add" || mode === "edit";
  const mutation = useMutation({
    mutationFn: async (values: unknown) => editing ? saveRule(rule?.id, values)
      : mode === "status" ? setRuleStatus(rule!.id, nextStatus) : deleteRule(rule!.id),
    onSuccess: result => { if (result.saved) void queryClient.invalidateQueries({ queryKey: ["split-rules"] }); },
  });
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  function close() {
    dialog.current?.close();
    if (onClose) onClose();
    else if (returnTo) router.replace(returnTo, { scroll: false });
  }
  const submit = (event: FormEvent<HTMLFormElement>) => handleSubmit(async fields => {
    if (loading || loadFailed || (mode !== "add" && !rule)) return;
    setError("");
    const parsed = ruleSchema.safeParse({
      name: fields.name, priority: fields.priority, destinationType,
      destinationId: fields.destination, method, value: parseAllocation(fields.value, method),
    });
    if (editing && !parsed.success) {
      const fieldsByPath = { name: "name", priority: "priority", destinationId: "destination", value: "value" } as const;
      for (const issue of parsed.error.issues) {
        const field = fieldsByPath[issue.path[0] as keyof typeof fieldsByPath];
        if (field) setFieldError(field, { message: issue.message });
      }
      return;
    }
    try {
      const result = await mutation.mutateAsync(parsed.data);
      if ("saved" in result && result.saved) close();
      else setError(result.error ?? "Couldn’t save your changes.");
    } catch (problem) {
      unstable_rethrow(problem);
      setError("Couldn’t save your changes. Try again.");
    }
  })(event);
  return <dialog ref={dialog} className={`auth-dialog ${form.dialog} ${styles.dialog}`} aria-labelledby="rule-dialog-title"
    aria-describedby={creating ? "rule-dialog-description" : undefined}
    onClick={event => { if (event.target === event.currentTarget && !saving) close(); }}
    onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
    <header className={form.header}><h2 id="rule-dialog-title">{title}</h2>
      {creating ? <p id="rule-dialog-description" className="mt-1 text-sm text-form-muted">
        Configure automatic distribution of incoming funds.
      </p> : null}
      <button type="button" onClick={close} disabled={saving} aria-label="Close">
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form onSubmit={submit}>
      <div className={form.body}>
        {mode !== "add" && !rule ? <p role="alert">This rule is unavailable.</p> : editing ?
          <fieldset className="grid min-w-0 gap-5 text-sm text-form-label [&>fieldset]:min-w-0 [&_legend]:mb-1.5" disabled={saving}>
            <div className={form.fields}>
              <label>Rule Name *<input {...register("name")} required maxLength={80} placeholder="e.g. Rent payment" defaultValue={rule?.name} />
                {errors.name && <span role="alert">{errors.name.message}</span>}</label>
              <label>Priority<select {...register("priority", { valueAsNumber: true })} defaultValue={rule?.priority ?? 10}>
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
                    value={type} onChange={() => {
                      resetField("destination", { defaultValue: rule?.destinationType === type ? rule.destinationId ?? "" : "" });
                      setDestinationType(type);
                    }} />
                </label>)}
              </div>
            </fieldset>
            <label className="grid gap-1.5">{destinationType === "wallet" ? "Select Wallet" : "Select Beneficiary"} *
              {loading && <SkeletonBlock className="h-12 w-full rounded-xl" />}
              <select hidden={loading} className={controlClass} key={destinationType} {...register("destination")} required disabled={loading || loadFailed}
              defaultValue={rule?.destinationType === destinationType ? rule.destinationId ?? "" : ""}>
              <option value="">{loadFailed ? "Destinations unavailable" :
                options.length ? "Select an option" : destinationType === "wallet" ? "No wallets available" : "No beneficiaries available"}</option>
              {rule?.destinationType === destinationType && rule.destinationId && !options.some(option => option.id === rule.destinationId) &&
                <option value={rule.destinationId}>{rule.destination}</option>}
              {options.map(option => <option key={option.id} value={option.id}>
                {option.balance ? `${option.name} (current bal: ${option.balance})` : option.name}
              </option>)}
            </select>{errors.destination && <span role="alert">{errors.destination.message}</span>}</label>
            {loading && <LoadingStatus label="destinations" />}
            {loadFailed && <div>
              <p role="alert">Couldn’t load {destinationType === "wallet" ? "wallets" : "beneficiaries"}.</p>
              <button type="button" className="text-link" disabled={destinations.isFetching}
                onClick={() => void destinations.refetch()}>Retry</button>
            </div>}
            <fieldset>
              <legend>Allocation Method &amp; Value *</legend>
              <div className={choices.methods}>
                {(["fixed", "percentage"] as const).map(value => <label key={value}>
                  <input className="sr-only" type="radio" name="method" value={value}
                    checked={method === value} onChange={() => {
                      resetField("value", { defaultValue: rule?.method === value ? String(rule.value ?? "") : "" });
                      setMethod(value);
                    }} />
                  {value === "fixed" ? "Fixed Amount (₦)" : "Percentage (%)"}
                </label>)}
              </div>
              <input className={controlClass} key={method} {...register("value")} type="number" inputMode="decimal" min="0.01" step="0.01"
                aria-label={method === "fixed" ? "Fixed allocation amount" : "Allocation percentage"}
                placeholder={method === "fixed" ? "e.g. ₦30,000" : "e.g. 20"}
                max={method === "percentage" ? 100 : undefined} required defaultValue={method === rule?.method ? rule.value : undefined} />
              {errors.value && <p role="alert">{errors.value.message}</p>}
            </fieldset>
          </fieldset> : <p>{mode === "delete" ? `Delete ${rule?.name}?` : `${title} for ${rule?.name}?`}</p>}
        {error && <p className={form.error} role="alert">{error}</p>}
      </div>
      <footer className={form.actions}>
        {!creating && <button type="button" onClick={close} disabled={saving}>Cancel</button>}
        <button type="submit" className="primary"
          disabled={saving || loading || loadFailed || (!creating && !rule)}>
          {saving ? "Saving…" : creating ? "Activate Split Rule" : editing ? "Save Rule" : title}
        </button>
      </footer>
    </form>
  </dialog>;
}
