"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { savePersonalDetails } from "./profile-action";
import styles from "./profile.module.css";

type Details = { firstName: string; lastName: string; phoneNumber: string };
const editable: (keyof Details)[] = ["firstName", "lastName", "phoneNumber"];

export function PersonalDetails({ details, email, namesLocked }: {
  details: Details; email: string; namesLocked: boolean;
}) {
  const [values, setValues] = useState(details);
  const [saved, setSaved] = useState(details);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<keyof Details, string[]>>>({});
  const [notice, setNotice] = useState<{ success: boolean; message: string }>();
  const dirty = editable.some((field) => values[field].trim() !== saved[field].trim());

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || pending) return;
    const patch = Object.fromEntries(editable
      .filter((field) => (!namesLocked || field === "phoneNumber") && values[field].trim() !== saved[field].trim())
      .map((field) => [field, values[field].trim()]));
    setNotice(undefined);
    setErrors({});
    startTransition(async () => {
      const result = await savePersonalDetails(patch);
      setErrors(result.fields);
      if (result.error || Object.keys(result.fields).length) {
        if (result.error) setNotice({ success: false, message: result.error });
        return;
      }
      setSaved(values);
      setNotice({ success: true, message: "Personal details saved." });
    });
  }

  function field(key: keyof Details, label: string, autoComplete: string) {
    return <label htmlFor={key}>
      {label}
      <input id={key} value={values[key]} autoComplete={autoComplete} type={key === "phoneNumber" ? "tel" : "text"}
        readOnly={pending || (namesLocked && key !== "phoneNumber")} maxLength={key === "phoneNumber" ? 30 : 100}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${key}-error` : undefined}
        onChange={(event) => {
          setValues({ ...values, [key]: event.target.value });
          setErrors({ ...errors, [key]: undefined });
          setNotice(undefined);
        }} />
      {errors[key]?.[0] && <span id={`${key}-error`} className={styles.error} role="alert">{errors[key][0]}</span>}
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
