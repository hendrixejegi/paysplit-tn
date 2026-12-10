"use client";

import { FormShape, LoadingRegion } from "@/app/skeleton";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { loadSetupIncome, loadSetupOptions, resolveSetupRecipient, saveSetupIncome, saveSetupRecipient, saveSetupRule } from "./setup-actions";
import { createDashboardWallet } from "./wallet-action";
import { useInvalidateDestinations } from "@/lib/destination-queries";
import { parseAllocation } from "@/lib/split-rule-validation";
import styles from "./setup-checklist.module.css";

const steps = [
  ["Income", "Salary Info", "Salary Income Source", "Next"],
  ["Wallets", "Savings Vault", "Create First Wallet", "Next"],
  ["Recipients", "Beneficiary", "Create First Recipient/Beneficiary", "Create Split Rule"],
  ["Rules", "Split Strategy", "Create First Split Rule", "Complete Setup & Launch Dashboard"],
] as const;
const stepIcons = {
  Income: <><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><rect x="3" y="7" width="18" height="14" rx="4" /><path d="M3 12a17 17 0 0 0 18 0M10 14h4" /></>,
  Wallets: <><rect x="3" y="8" width="18" height="13" rx="4" /><path d="M7 8V6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v2m-5 7v2" /><circle cx="12" cy="14" r="1" /></>,
  Recipients: <><path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8Zm0 0v4a3 3 0 0 0 3 3h4M8 12h3m-3 4h8" /></>,
  Rules: <><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="17" r="2.5" /><circle cx="19" cy="17" r="2.5" /><path d="M6 12a7 7 0 0 1 2-4m8 0a7 7 0 0 1 2 4m-9 7a7 7 0 0 0 6 0" /></>,
};
const colors = ["green", "orange", "purple", "blue", "red", "yellow", "teal", "pink"];
type Option = { id: string; name: string };
type Choices = Awaited<ReturnType<typeof loadSetupOptions>>;
type Income = NonNullable<Awaited<ReturnType<typeof loadSetupIncome>>["income"]>;

function setupAmount(input: FormDataEntryValue | null, method: "fixed" | "percentage") {
  const value = String(input ?? "").trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) return NaN;
  return parseAllocation(value.replaceAll(",", ""), method);
}

function Choice({ name, label, options, full, onChange }: {
  name: string; label: string; options: Option[] | null | undefined; full?: boolean; onChange?: (value: string) => void;
}) {
  const { register } = useFormContext<Record<string, string>>();
  return <label className={full ? styles.full : undefined}>{label}
    <select {...register(name, { onChange: event => onChange?.(event.target.value) })} required defaultValue="">
      <option value="" disabled>{options?.length ? "Select an option" : "No options available"}</option>
      {options?.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
    </select>
  </label>;
}

function WalletFields({ categories, currency }: { categories: Option[] | null | undefined; currency: string }) {
  const { register, unregister } = useFormContext<Record<string, string>>();
  const [noTarget, setNoTarget] = useState(false);
  const [color, setColor] = useState("green");
  return <>
    <label>Wallet Name <input {...register("name")} required maxLength={60} placeholder="e.g. Children school fees" /></label>
    <Choice name="categoryId" label="Select Category" options={categories} />
    <div className={styles.fieldStack}>
      <label>Budget Target Amount ({currency})
        <input {...(!noTarget ? register("targetAmount") : {})} type="number" min="0.01" step="0.01" inputMode="decimal"
          required={!noTarget} disabled={noTarget} placeholder="e.g. 1500000" />
      </label>
      <label className={styles.checkbox}><input type="checkbox" checked={noTarget}
        onChange={event => {
          if (event.target.checked) unregister("targetAmount");
          setNoTarget(event.target.checked);
        }} /> No Targeted Amount</label>
    </div>
    <label>Accent Color
      <span className={styles.colorSelect}>
        <span aria-hidden="true" style={{ backgroundColor: color }} />
        <select {...register("accentColor", { onChange: event => setColor(event.target.value) })} value={color}>
          {colors.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </span>
    </label>
  </>;
}

function RecipientFields({ options, onResolved }: { options: Choices | undefined; onResolved: (value: boolean) => void }) {
  const { register } = useFormContext<Record<string, string>>();
  const [bank, setBank] = useState("");
  const [number, setNumber] = useState("");
  const [lookup, setLookup] = useState<{ key: string; name?: string; error?: string }>();
  const [retry, setRetry] = useState(0);
  const key = `${bank}:${number}`;
  const ready = Boolean(bank) && number.length === 10;
  const current = lookup?.key === key ? lookup : undefined;

  useEffect(() => {
    if (!ready) return;
    let active = true;
    resolveSetupRecipient({ bankCode: bank, accountNumber: number }).then(result => {
      if (!active) return;
      if (result.expired) window.location.replace("/api/auth/expired");
      else {
        setLookup({ key, name: result.name, error: result.error });
        onResolved(Boolean(result.name));
      }
    }).catch(() => {
      if (active) setLookup({ key, error: "Couldn’t look up this account. Try again." });
    });
    return () => { active = false; };
  }, [bank, number, ready, key, retry, onResolved]);

  function change(update: () => void) {
    onResolved(false);
    setLookup(undefined);
    update();
  }

  return <>
    <Choice name="bankCode" label="Bank Name" options={options?.banks} full onChange={value => change(() => setBank(value))} />
    <div className={styles.fieldStack}>
      <label>Account Number (10 Digits)
        <input {...register("accountNumber", {
          setValueAs: value => String(value ?? "").replace(/\D/g, "").slice(0, 10),
          onChange: event => change(() => setNumber(event.target.value.replace(/\D/g, "").slice(0, 10))),
        })} inputMode="numeric" pattern="[0-9]{10}" required value={number} />
      </label>
      {ready && !current && <p role="status">Looking up account…</p>}
      {current?.name && <p className={styles.verified} role="status">{current.name} ✓</p>}
      {current?.error && <div role="alert">{current.error} <button type="button" onClick={() => {
        setLookup(undefined);
        setRetry(retry + 1);
      }}>Retry</button></div>}
    </div>
    <Choice name="categoryId" label="Select Category" options={options?.categories} />
    <label className={styles.full}>Payment Narration / Reference Note (optional)
      <input {...register("narration")} maxLength={100} placeholder="e.g. payment for rent" />
    </label>
  </>;
}

function RuleFields({ options, currency }: { options: Choices | undefined; currency: string }) {
  const { register, setValue } = useFormContext<Record<string, string>>();
  const [destination, setDestination] = useState<"wallet" | "beneficiary">(options?.wallets?.length ? "wallet" : "beneficiary");
  const [method, setMethod] = useState<"fixed" | "percentage">("fixed");
  return <>
    <label>Rule Name<input {...register("name")} required maxLength={80} placeholder="e.g. Rent payment" /></label>
    <label>Priority<select {...register("priority")} defaultValue="10">
      {Array.from({ length: 100 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
    </select></label>
    <fieldset className={styles.full}>
      <legend>Destination Type <span aria-hidden="true">*</span></legend>
      <div className={styles.destination}>
        {(["wallet", "beneficiary"] as const).map(value => <label key={value}>
          <span className={styles.destinationIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {value === "wallet" ? stepIcons.Wallets : stepIcons.Rules}
            </svg>
          </span>
          <span className={styles.destinationCopy}><strong>{value === "wallet" ? "Move to Wallet" : "Send to Beneficiary"}</strong>
            <small>{value === "wallet" ? "Internal budget or savings" : "External bank payout"}</small></span>
          <input {...register("destinationType", { onChange: () => {
            setValue("destinationId", "");
            setDestination(value);
          } })} type="radio" value={value} checked={value === destination} required />
        </label>)}
      </div>
    </fieldset>
    <Choice key={destination} name="destinationId" label={destination === "wallet" ? "Select Wallet" : "Select Beneficiary"}
      options={destination === "wallet" ? options?.wallets : options?.recipients} full />
    <fieldset className={styles.full}>
      <legend>Allocation Method &amp; Value</legend>
      <div className={styles.methods}>
        {(["fixed", "percentage"] as const).map(value => <label key={value}>
          <input className="sr-only" {...register("method", { onChange: () => {
            setValue("value", "");
            setMethod(value);
          } })} type="radio" value={value} checked={value === method} />
          {value === "fixed" ? `Fixed Amount (${currency})` : "Percentage (%)"}
        </label>)}
      </div>
      <input {...register("value")} type="number" min="0.01" max={method === "percentage" ? 100 : undefined}
        step="0.01" required key={method} inputMode="decimal"
        aria-label={method === "fixed" ? "Fixed allocation amount" : "Allocation percentage"}
        placeholder={method === "fixed" ? "e.g. 30000" : "e.g. 20"} />
    </fieldset>
  </>;
}

export function SetupChecklist({ currency, onClose }: { currency: string; onClose: () => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const fields = useForm<Record<string, string>>({ shouldUnregister: true });
  const invalidateDestinations = useInvalidateDestinations();
  const incomeMutation = useMutation({ mutationFn: saveSetupIncome });
  const walletMutation = useMutation({ mutationFn: createDashboardWallet });
  const recipientMutation = useMutation({ mutationFn: saveSetupRecipient });
  const ruleMutation = useMutation({
    mutationFn: saveSetupRule,
    onSuccess: result => { if (result.saved) void queryClient.invalidateQueries({ queryKey: ["split-rules"] }); },
  });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [request, setRequest] = useState(0);
  const [income, setIncome] = useState<Income>();
  const [options, setOptions] = useState<Choices>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resolved, setResolved] = useState(false);
  const [createdWallet, setCreatedWallet] = useState(false);
  const [createdRecipient, setCreatedRecipient] = useState(false);
  const [, , title, nextLabel] = steps[step];
  const existing = step === 1 && (createdWallet || Boolean(options?.wallets?.length))
    || step === 2 && (createdRecipient || Boolean(options?.recipients?.length));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      queryClient.fetchQuery({ queryKey: ["setup", "income"], queryFn: () => loadSetupIncome() }),
      queryClient.fetchQuery({ queryKey: ["setup", "options"], queryFn: () => loadSetupOptions() }),
    ]).then(([salary, choices]) => {
      if (!active) return;
      if (salary.expired || choices.expired) {
        window.location.replace("/api/auth/expired");
        return;
      }
      setIncome(salary.income);
      setOptions(choices);
      if (salary.error) void queryClient.invalidateQueries({ queryKey: ["setup", "income"] });
      setLoadError(salary.error ?? "");
      if (salary.income?.employerName) setStep(!choices.wallets?.length ? 1 : !choices.recipients?.length ? 2 : 3);
    }).catch(() => { if (active) setLoadError("Couldn’t load setup. Try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request, queryClient]);

  useEffect(() => { heading.current?.focus(); }, [step]);

  function move(next: number) {
    fields.reset();
    setError("");
    setResolved(false);
    setStep(next);
  }

  function close() {
    dialog.current?.close();
    onClose();
    router.refresh();
  }

  const submit = (event: FormEvent<HTMLFormElement>) => fields.handleSubmit(async values => {
    if (saving) return;
    if (existing) { move(step + 1); return; }
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) if (typeof value === "string") data.set(key, value);
    const salary = setupAmount(data.get("salary"), "fixed");
    if (step === 0 && (!Number.isSafeInteger(salary) || salary <= 0)) {
      setError("Enter a salary greater than zero with up to two decimal places.");
      return;
    }
    if (step === 1 && data.has("targetAmount")) {
      const target = setupAmount(data.get("targetAmount"), "fixed");
      if (!Number.isSafeInteger(target) || target <= 0) { setError("Enter a valid budget target or select No Targeted Amount."); return; }
      data.set("targetAmount", String(target));
    }
    setError("");
    setSaving(true);
    try {
      if (step === 0) {
        const result = await incomeMutation.mutateAsync({
          employerName: data.get("employerName"), monthlyAmount: salary, paydayDay: Number(data.get("payday")),
        });
        if (result.expired) { window.location.replace("/api/auth/expired"); return; }
        if (result.error) { setError(result.error); return; }
        void queryClient.invalidateQueries({ queryKey: ["setup", "income"] });
        setIncome({ employerName: String(data.get("employerName")), salary: String(salary / 100), payday: String(data.get("payday")) });
      } else if (step === 1) {
        const result = await walletMutation.mutateAsync(data);
        if (result.error) { setError(result.error); return; }
        setCreatedWallet(true);
      } else if (step === 2) {
        if (!resolved) return;
        const result = await recipientMutation.mutateAsync(Object.fromEntries(data));
        if (result.expired) { window.location.replace("/api/auth/expired"); return; }
        if (result.error) { setError(result.error); return; }
        setCreatedRecipient(true);
      } else {
        const value = setupAmount(data.get("value"), data.get("method") === "fixed" ? "fixed" : "percentage");
        const result = await ruleMutation.mutateAsync({
          ...Object.fromEntries(data), priority: Number(data.get("priority")),
          value,
        });
        if (result.expired) { window.location.replace("/api/auth/expired"); return; }
        if (result.error) { setError(result.error); return; }
        close();
        return;
      }
      if (step === 1 || step === 2) {
        void invalidateDestinations();
        await queryClient.invalidateQueries({ queryKey: ["setup", "options"] });
        const updated = await queryClient.fetchQuery({ queryKey: ["setup", "options"], queryFn: () => loadSetupOptions() });
        if (updated.expired) { window.location.replace("/api/auth/expired"); return; }
        setOptions(updated);
      }
      move(step + 1);
    } catch {
      setError("Couldn’t complete this step. Try again.");
    } finally {
      setSaving(false);
    }
  })(event);

  const optionsMissing = step === 1 && !options?.categories ||
    step === 2 && (!options?.categories || !options?.banks) || step === 3 && (!options?.wallets || !options?.recipients);
  const unavailable = Boolean(loadError || (optionsMissing && !existing));
  function retry() {
    setLoading(true);
    setLoadError("");
    void queryClient.invalidateQueries({ queryKey: ["setup"] }).then(() => setRequest(value => value + 1));
  }

  return <dialog ref={dialog} className={`auth-dialog ${styles.dialog}`} aria-labelledby="setup-title"
    onCancel={event => { event.preventDefault(); if (!saving) close(); }}>
    <header className={styles.header}>
      <h2 id="setup-title">Configure your Salary Partitions</h2>
      <p>Complete the setup steps to activate automated payroll distribution.</p>
      <ol className={styles.steps} aria-label="Setup progress">
        {steps.map(([label, detail], index) => <li key={label} aria-current={index === step ? "step" : undefined}
          data-reached={index <= step}>
          <span className={styles.icon} aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{stepIcons[label]}</svg>
          </span>
          <strong>{label}</strong><small>{detail}</small>
        </li>)}
      </ol>
    </header>
    <FormProvider {...fields}><form onSubmit={submit} aria-busy={saving} key={step}>
      <div className={styles.body}>
        <h3 ref={heading} tabIndex={-1}>{title}</h3>
        {loading ? <LoadingRegion label="setup"><FormShape fields={step === 0 ? 3 : 4} firstWide={step === 0} /></LoadingRegion> : unavailable ? <>
          <p role="alert">{loadError || "Setup options are unavailable. Try again."}</p>
          <button type="button" onClick={retry}>Retry</button>
        </> : existing ? <p>{step === 1 ? "You already have a wallet." : "You already have a recipient."} Continue to the next step.</p> :
          <fieldset className={`${styles.fields} ${step === 2 ? styles.recipientFields : ""}`} disabled={saving}>
            {step === 0 && <>
              <label className={styles.full}>Employer<input {...fields.register("employerName")} required maxLength={120}
                placeholder="e.g. Talent Nation" defaultValue={income?.employerName} /></label>
              <label>Monthly Salary Amount
                <input {...fields.register("salary")} type="number" min="0.01" step="0.01" required inputMode="decimal"
                  placeholder={`${currency} 850000`} defaultValue={income?.salary} />
              </label>
              <label>Expected Payday Day of Month
                <select {...fields.register("payday")} required defaultValue={income?.payday ?? ""}>
                  <option value="">Select a day</option>
                  {Array.from({ length: 31 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
                </select>
              </label>
            </>}
            {step === 1 && <WalletFields categories={options?.categories} currency={currency} />}
            {step === 2 && <RecipientFields options={options} onResolved={setResolved} />}
            {step === 3 && <RuleFields options={options} currency={currency} />}
          </fieldset>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
      <footer className={styles.actions}>
        {step < 3 && <button type="button" disabled={saving} onClick={() => step ? move(step - 1) : close()}>
          {step ? "Go Back" : "Skip"}
        </button>}
        <button className="primary" type="submit"
          disabled={loading || unavailable || saving || (step === 2 && !existing && !resolved)}>{saving ? "Saving…" : nextLabel}</button>
      </footer>
    </form></FormProvider>
  </dialog>;
}
