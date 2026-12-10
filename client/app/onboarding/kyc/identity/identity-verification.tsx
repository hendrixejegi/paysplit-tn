"use client";

import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { expireClientSession } from "@/lib/client-query";
import { nigeriaIdentity, nigeriaIdentityLengths, validIdentityFile } from "@/lib/kyc-identity";
import type { KycCountry } from "@/lib/kyc-profile";
import shell from "../profile-basics.module.css";
import styles from "./identity.module.css";

const nigeriaMethods = [
  { value: "bvn", label: "Bank Verification Number (BVN)", shortLabel: "BVN" },
  { value: "nin", label: "National ID (NIN)", shortLabel: "NIN" },
] as const;
const internationalMethods = [
  { value: "passport", label: "Passport", shortLabel: "Passport" },
  { value: "drivers_license", label: "Driver’s License", shortLabel: "Driver’s License" },
] as const;

export function IdentityVerification({ country }: { country: KycCountry }) {
  const queryClient = useQueryClient();
  const isNigeria = country.region === "nigeria";
  const methods = (isNigeria ? nigeriaMethods : internationalMethods)
    .filter(({ value }) => country.methods.includes(value));
  const [selected, setSelected] = useState(methods[0]?.value);
  const { control, register, setValue, handleSubmit } = useForm({ defaultValues: { idNumber: "" } });
  const idNumber = useWatch({ control, name: "idNumber" });
  const [front, setFront] = useState<File>();
  const [back, setBack] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [numberTouched, setNumberTouched] = useState(false);
  const shortLabel = methods.find(({ value }) => value === selected)?.shortLabel;
  const maxDigits = selected === "bvn" || selected === "nin" ? nigeriaIdentityLengths[selected] : 0;
  const numberError = numberTouched && idNumber.length !== maxDigits
    ? `Enter exactly ${maxDigits} digits for your ${shortLabel}.`
    : "";

  function updateIdNumber(value: string) {
    setValue("idNumber", value.replace(/\D/g, "").slice(0, maxDigits));
    setError("");
  }

  function changeMethod(method: typeof selected) {
    setSelected(method);
    setValue("idNumber", "");
    setFront(undefined);
    setBack(undefined);
    setError("");
    setNumberTouched(false);
  }

  const submit = (event: FormEvent<HTMLFormElement>) => handleSubmit(async values => {
    if (busy || !selected || verified) return;
    setError("");
    let body: FormData | { method: string; idNumber: string };
    if (isNigeria) {
      setNumberTouched(true);
      const input = nigeriaIdentity.safeParse({ method: selected, idNumber: values.idNumber });
      if (!input.success) return;
      body = input.data;
    } else {
      if (!front) {
        setError("Upload the front of your identity document.");
        return;
      }
      body = new FormData();
      body.append("documentType", selected);
      body.append("front", front);
      if (back) body.append("back", back);
    }

    setBusy(true);
    try {
      await axios.post(`/api/kyc/identity/${country.region}`, body);
      setVerified(true);
      setValue("idNumber", "");
      setFront(undefined);
      setBack(undefined);
    } catch (problem) {
      if (axios.isAxiosError(problem) && problem.response?.status === 401) {
        expireClientSession(queryClient);
        return;
      }
      setError(axios.isAxiosError(problem)
        ? problem.response?.data?.message ?? "Could not verify your identity. Try again."
        : "Could not verify your identity. Try again.");
    } finally {
      setBusy(false);
    }
  })(event);

  return <form className={shell.form} onSubmit={submit} noValidate aria-busy={busy}>
    <div>
      <h2 id="identity-title">Select Verification Region</h2>
      <p className={shell.description}>Provide government identification credentials corresponding to your country.</p>
      <div className={styles.fields}>
        <div className={styles.regions} aria-label={`Verification region for ${country.name}`}>
          {[{ selected: isNigeria, title: "Nigeria Identity", detail: "BVN + NIN" },
            { selected: !isNigeria, title: "International ID", detail: "Passport / Driver’s License" }].map((region) => (
            <div key={region.title} className={styles.region} data-selected={region.selected}>
              <div><p>{region.title}</p><small>{region.detail}</small></div>
              {region.selected
                ? <Image src="/kyc/identity-imgRadio.svg" width={24} height={24} alt="Selected region" />
                : <span className={styles.inactiveRadio} aria-label="Unavailable for this country" role="img" />}
            </div>
          ))}
        </div>
        {verified ? <p role="status">Identity verified. Biometrics Liveness is next.</p> :
          methods.length === 0 ? <p role="alert" className={shell.feedback}>No supported verification methods were returned for {country.name}.</p> :
            <fieldset disabled={busy} className={styles.methodField}>
              <legend>Select Identity Verification Method *</legend>
              <div className={styles.methods}>
                {methods.map(({ value, label }) => <label key={value} data-selected={value === selected}>
                  <input type="radio" name="identity-method" value={value} checked={value === selected}
                    className="sr-only" onChange={() => changeMethod(value)} />
                  {label}
                </label>)}
              </div>
              {isNigeria ? <>
                <label className="sr-only" htmlFor="identity-number">{shortLabel}</label>
                <input {...register("idNumber")} className={styles.number} id="identity-number" inputMode="numeric" autoComplete="off"
                    placeholder="e.g., 22234918239" value={idNumber} maxLength={maxDigits}
                    aria-invalid={Boolean(numberError)}
                    aria-describedby={numberError ? "identity-help identity-number-error" : "identity-help"}
                    onBlur={() => setNumberTouched(true)}
                    onChange={(event) => updateIdNumber(event.target.value)}
                    onPaste={(event) => {
                      event.preventDefault();
                      const { selectionStart, selectionEnd } = event.currentTarget;
                      const pastedDigits = event.clipboardData.getData("text").replace(/\D/g, "");
                      const start = selectionStart ?? idNumber.length;
                      const end = selectionEnd ?? start;
                      const available = maxDigits - (idNumber.length - (end - start));
                      updateIdNumber(idNumber.slice(0, start) + pastedDigits.slice(0, available) + idNumber.slice(end));
                    }} />
                {numberError && <p id="identity-number-error" role="alert" className={shell.feedback}>{numberError}</p>}
                <p id="identity-help" className={styles.hint}>{selected === "bvn"
                  ? "Dial *565*0# on your registered mobile number to check BVN. Your identifier is sent securely to the verification provider."
                  : "Enter the 11-digit National Identification Number from your NIN slip."}</p>
              </> : <>
                <DocumentUpload key={`${selected}-front`} id="identity-front" label="Front of identity document"
                  file={front} onFile={setFront} onError={setError} primary />
                {front && <DocumentUpload key={`${selected}-back`} id="identity-back" label="Back of identity document (optional)"
                  file={back} onFile={setBack} onError={setError} />}
              </>}
            </fieldset>}
        {error && <p id="identity-error" role="alert" className={shell.feedback}>{error}</p>}
      </div>
    </div>
    {verified ? <Link className="primary" href="/onboarding/kyc/liveness">Continue to Biometrics Liveness</Link> :
      <button type="submit" className="primary" disabled={busy || !selected}>
        {busy ? "Verifying…" : isNigeria ? `Verify ${shortLabel ?? "identity"}` : "Submit for verification"}
      </button>}
  </form>;
}

function DocumentUpload({ id, label, file, onFile, onError, primary }: {
  id: string; label: string; file?: File; onFile: (value: File | undefined) => void;
  onError: (message: string) => void; primary?: boolean;
}) {
  function accept(file: File | undefined) {
    if (!file) return;
    if (!validIdentityFile(file)) {
      onFile(undefined);
      onError("Choose a PNG or JPG image up to 2 MB.");
      return;
    }
    onError("");
    onFile(file);
  }

  return <label htmlFor={id} className={styles.upload} onDragOver={(event) => event.preventDefault()}
    onDrop={(event) => {
      event.preventDefault();
      if (!event.currentTarget.closest("fieldset")?.disabled) accept(event.dataTransfer.files[0]);
    }}>
    <span className="sr-only">{label}</span>
    <input className="sr-only" type="file" id={id} accept="image/png,image/jpeg"
      onChange={(event) => {
        accept(event.target.files?.[0]);
        event.target.value = "";
      }} />
    <span className={styles.uploadIcon}><Image src="/kyc/identity-imgUploadCloud02.svg" width={20} height={20} alt="" /></span>
    {file ? <span className={styles.fileName}>{file.name}</span> : <span>
      <strong>{primary ? "Click to upload" : "Upload back (optional)"}</strong>{primary && " or drag and drop"}
    </span>}
    <small>PNG, JPG (up to 2MB)</small>
  </label>;
}
