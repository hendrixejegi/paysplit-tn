"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import Link from "next/link";
import { savePersonalDetails } from "./profile-action";
import styles from "./profile.module.css";

type Details = { firstName: string; lastName: string; phoneNumber: string };
const editable: (keyof Details)[] = ["firstName", "lastName", "phoneNumber"];

export function PersonalDetails({ details, email, namesLocked }: {
  details: Details; email: string; namesLocked: boolean;
}) {
  const [saved, setSaved] = useState(details);
  const [notice, setNotice] = useState<{ success: boolean; message: string }>();
  const { register, control, handleSubmit, setError, clearErrors, formState: { errors, isSubmitting: pending } } =
    useForm<Details>({ defaultValues: details });
  const values = useWatch({ control });
  const mutation = useMutation({ mutationFn: savePersonalDetails });
  const dirty = editable.some(field => (!namesLocked || field === "phoneNumber") && values[field]?.trim() !== saved[field].trim());

  const submit = (event: FormEvent<HTMLFormElement>) => handleSubmit(async fields => {
    if (!dirty) return;
    const patch = Object.fromEntries(editable
      .filter(field => (!namesLocked || field === "phoneNumber") && fields[field].trim() !== saved[field].trim())
      .map(field => [field, fields[field].trim()]));
    setNotice(undefined);
    clearErrors();
    try {
      const result = await mutation.mutateAsync(patch);
      for (const field of editable) {
        const message = result.fields[field]?.[0];
        if (message) setError(field, { message });
      }
      if (result.error || Object.keys(result.fields).length) {
        if (result.error) setNotice({ success: false, message: result.error });
        return;
      }
      setSaved({ ...saved, ...patch });
      setNotice({ success: true, message: "Personal details saved." });
    } catch {
      setNotice({ success: false, message: "Couldn’t save personal details. Try again." });
    }
  })(event);

  function field(key: keyof Details, label: string, autoComplete: string) {
    return <label htmlFor={key}>
      {label}
      <input id={key} {...register(key, { onChange: () => {
        clearErrors(key);
        setNotice(undefined);
      } })} autoComplete={autoComplete} type={key === "phoneNumber" ? "tel" : "text"}
        readOnly={pending || (namesLocked && key !== "phoneNumber")} maxLength={key === "phoneNumber" ? 30 : 100}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${key}-error` : undefined} />
      {errors[key]?.message && <span id={`${key}-error`} className={styles.error} role="alert">{errors[key].message}</span>}
    </label>;
  }

  return <section aria-labelledby="personal-title">
    <h2 id="personal-title">Personal details</h2>
    <form onSubmit={submit} aria-busy={pending}>
      <div className={`${styles.card} ${styles.fields}`}>
        {field("firstName", "First name", "given-name")}
        {field("lastName", "Last name", "family-name")}
        <label>Email address<input type="email" autoComplete="email" value={email} readOnly /></label>
        {field("phoneNumber", "Phone Number", "tel")}
      </div>
      {namesLocked && <p className={styles.muted}>Names are locked after KYC approval.</p>}
      {notice && <p role={notice.success ? "status" : "alert"} className={notice.success ? styles.success : styles.error}>{notice.message}</p>}
      <div className={`${styles.actions} ${styles.panelActions}`}>
        {!namesLocked && <Link href="/onboarding/kyc">Continue to KYC</Link>}
        <button type="submit" className="primary" disabled={!dirty || pending}>{pending ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  </section>;
}
