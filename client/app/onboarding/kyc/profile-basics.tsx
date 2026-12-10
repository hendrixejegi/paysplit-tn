"use client";

import axios from "axios";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { expireClientSession } from "@/lib/client-query";
import { kycProfile, type KycCountry, type KycProfile } from "@/lib/kyc-profile";
import styles from "./profile-basics.module.css";

export function ProfileBasics({ countries, savedCountry, savedPhone }: {
  countries: KycCountry[]; savedCountry?: string; savedPhone?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const country = countries.find(({ code }) => code === savedCountry) ??
    countries.find(({ code }) => code === "NG") ?? countries[0];
  const { control, register, setValue, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<KycProfile>({
    defaultValues: { countryCode: country?.code ?? "", phoneNumber: savedPhone ?? "" },
  });
  const countryCode = useWatch({ control, name: "countryCode" });
  const [notice, setNotice] = useState<{ message: string; error: boolean }>();

  async function save(values: KycProfile) {
    setNotice(undefined);
    const profile = kycProfile.safeParse(values);
    if (!profile.success) {
      for (const issue of profile.error.issues) {
        setError(issue.path[0] as keyof KycProfile, { message: issue.message }, { shouldFocus: true });
      }
      return;
    }
    try {
      await axios.put("/api/kyc/profile", profile.data);
      router.push("/onboarding/kyc/identity");
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        expireClientSession(queryClient);
        return;
      }
      setNotice({
        message: axios.isAxiosError(error)
          ? error.response?.data?.message ?? "We couldn’t save your profile. Try again."
          : "We couldn’t save your profile. Try again.",
        error: true,
      });
    }
  }

  return <form className={styles.form} noValidate onChange={() => setNotice(undefined)}
    onSubmit={(event) => void handleSubmit(save)(event)}>
    <div>
      <h2 id="profile-basics-title">Profile Basics</h2>
      <p className={styles.description}>Select your operating region and default currency for salary processing.</p>
      {countries.length === 0 ? <p className={styles.feedback} role="alert">
        Countries are temporarily unavailable. <button className={styles.retry} type="button" onClick={() => router.refresh()}>Try again</button>
      </p> : <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor="kyc-country">Country</label>
          <div className={styles.select}>
            <select id="kyc-country" {...register("countryCode")} disabled={isSubmitting}
              aria-invalid={Boolean(errors.countryCode)} aria-describedby={errors.countryCode ? "kyc-country-error" : undefined}>
              {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select>
            <Image src="/kyc/imgVuesaxLinearArrowDown.svg" width={24} height={24} alt="" />
          </div>
          {errors.countryCode && <p className={styles.feedback} id="kyc-country-error">{errors.countryCode.message}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="kyc-phone">Mobile Phone Number</label>
          <div className={styles.phone}>
            <div className={styles.dialCode}>
              <select aria-label="Calling code" value={countryCode} disabled={isSubmitting}
                onChange={(event) => setValue("countryCode", event.target.value, { shouldValidate: true })}>
                {countries.map(({ code, dialCode, name }) => (
                  <option key={code} value={code} label={dialCode}>{name} ({dialCode})</option>
                ))}
              </select>
              <Image src="/kyc/imgVuesaxLinearArrowDown1.svg" width={20} height={20} alt="" />
            </div>
            <input id="kyc-phone" type="tel" autoComplete="tel" placeholder={countryCode === "NG" ? "803 456 7890" : "Enter mobile number"}
              readOnly={isSubmitting} aria-invalid={Boolean(errors.phoneNumber)}
              aria-describedby={errors.phoneNumber ? "kyc-phone-error" : undefined} {...register("phoneNumber")} />
          </div>
          {errors.phoneNumber && <p className={styles.feedback} id="kyc-phone-error">{errors.phoneNumber.message}</p>}
        </div>
      </div>}
    </div>
    <div className={styles.submit}>
      {notice && <p className={notice.error ? styles.feedback : undefined} role={notice.error ? "alert" : "status"}>{notice.message}</p>}
      <button type="submit" className="primary" disabled={isSubmitting || !countries.length}>{isSubmitting ? "Saving…" : "Continue"}</button>
    </div>
  </form>;
}
