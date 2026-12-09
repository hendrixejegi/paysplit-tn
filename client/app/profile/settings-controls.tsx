"use client";

import axios from "axios";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { notificationChannels, notificationEvents, passwordChange, photoLimit, photoTypes, type NotificationSettings } from "@/lib/profile-settings";
import { changeProfilePassword, saveNotificationSettings } from "./profile-action";
import styles from "./profile.module.css";

export function PhotoControls({ hasPhoto }: { hasPhoto: boolean }) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function clearSelection() {
    setFile(undefined);
    setPreview("");
  }

  async function save(remove: boolean) {
    if (busy || (!remove && !file)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (remove) await axios.delete("/api/profile/photo");
      else if (file) {
        const form = new FormData();
        form.set("image", file);
        await axios.put("/api/profile/photo", form);
      }
      clearSelection();
      confirmation.current?.close();
      setMessage(remove ? "Profile photo removed." : "Profile photo saved.");
      router.refresh();
    } catch (problem) {
      if (axios.isAxiosError(problem) && problem.response?.status === 401) {
        router.replace("/?auth=login");
        return;
      }
      setError(axios.isAxiosError(problem) && problem.response?.status === 413
        ? "Choose an image up to 4 MB."
        : "Couldn’t update your photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className={styles.controls}>
    <input ref={picker} type="file" accept={photoTypes.join(",")} hidden onChange={event => {
      const selected = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (!selected) return;
      setMessage("");
      if (!selected.size || selected.size > photoLimit || !photoTypes.includes(selected.type)) {
        clearSelection();
        setError("Choose a PNG, JPEG, or WebP image up to 4 MB.");
        return;
      }
      setError("");
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
    }} />
    <button className={styles.outline} type="button" disabled={busy} onClick={() => picker.current?.click()}>Change profile photo</button>
    {hasPhoto && <button className={styles.outline} type="button" disabled={busy} onClick={() => {
      setError("");
      confirmation.current?.showModal();
    }}>Remove photo</button>}
    {file && <div>
      {preview && <Image src={preview} width={72} height={72} alt="Selected photo preview" unoptimized />}
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={clearSelection}>Cancel</button>
        <button type="button" className="primary" disabled={busy} onClick={() => void save(false)}>{busy ? "Saving…" : "Save photo"}</button>
      </div>
    </div>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <dialog ref={confirmation} className={styles.dialog} aria-labelledby="remove-photo-title"
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <h2 id="remove-photo-title">Remove profile photo?</h2>
      <p>Your profile will show the default avatar.</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => confirmation.current?.close()}>Cancel</button>
        <button type="button" className="primary" disabled={busy} onClick={() => void save(true)}>{busy ? "Removing…" : "Remove photo"}</button>
      </div>
    </dialog>
  </div>;
}

const channelLabels = { push: "Push Notifications", sms: "SMS Alerts", email: "Email Notifications" };
const eventLabels = {
  salaryReceived: "Salary received", splitCompleted: "Split completed",
  transferUpdates: "Transfer updates", accountUpdates: "Account updates",
};

export function NotificationControls({ initial }: { initial: NotificationSettings | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial ?? {});
  const [draft, setDraft] = useState(initial ?? {});
  const [channel, setChannel] = useState<(typeof notificationChannels)[number]>("push");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const changes: NotificationSettings = {};
  for (const key of notificationChannels) {
    for (const event of notificationEvents) {
      const next = draft[key]?.[event] ?? false;
      if (next !== (saved[key]?.[event] ?? false)) (changes[key] ??= {})[event] = next;
    }
  }

  if (!initial) return <div className={styles.card}>
    <p role="alert">Couldn’t load your notification preferences.</p>
    <button type="button" className={styles.outline} onClick={() => startTransition(() => router.refresh())} disabled={pending}>
      {pending ? "Loading…" : "Retry"}
    </button>
  </div>;

  return <div className={styles.card}>
    <div className={styles.channels} role="group" aria-label="Notification channel">
      {notificationChannels.map(key => <button type="button" key={key} aria-pressed={key === channel} onClick={() => setChannel(key)}>{channelLabels[key]}</button>)}
    </div>
    {notificationEvents.map(event => <label className={styles.switch} key={event}>
      {eventLabels[event]}
      <input type="checkbox" role="switch" checked={draft[channel]?.[event] ?? false} disabled={pending}
        onChange={e => {
          setDraft({ ...draft, [channel]: { ...draft[channel], [event]: e.target.checked } });
          setMessage("");
          setError("");
        }} />
    </label>)}
    <p className={styles.muted}>PaySplit currently delivers email notifications. Push and SMS preferences are saved for future delivery.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <div className={styles.actions}>
      <button type="button" className="primary" disabled={pending || !Object.keys(changes).length} onClick={() => {
        setError("");
        setMessage("");
        startTransition(async () => {
          const result = await saveNotificationSettings(changes);
          if (result.error) setError(result.error);
          else {
            setSaved(draft);
            setMessage("Notification preferences saved.");
          }
        });
      }}>{pending ? "Saving…" : "Save preferences"}</button>
    </div>
  </div>;
}

export function PasswordControls() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const input = passwordChange.safeParse(Object.fromEntries(new FormData(form)));
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await changeProfilePassword(input.data);
      if (result.error) setError(result.error);
      else {
        form.reset();
        dialog.current?.close();
        setMessage("Password changed.");
      }
    });
  }
  return <div>
    <button type="button" className={styles.outline} onClick={() => {
      setMessage("");
      dialog.current?.showModal();
    }}>Change password</button>
    {message && <p role="status">{message}</p>}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="password-title"
      onCancel={event => { if (pending) event.preventDefault(); }}
      onClose={() => {
        dialog.current?.querySelector("form")?.reset();
        setError("");
      }}>
      <h2 id="password-title">Change password</h2>
      <p>Your other sessions will end when you change your password.</p>
      <form className={styles.fields} onSubmit={submit}>
        <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required readOnly={pending} /></label>
        <label>New password<input name="newPassword" type="password" autoComplete="new-password" required readOnly={pending} /></label>
        <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required readOnly={pending} /></label>
        <p className={styles.muted}>Use at least eight characters with upper- and lowercase letters, a number, and a special character.</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="primary" disabled={pending}>{pending ? "Saving…" : "Update password"}</button>
        </div>
      </form>
    </dialog>
  </div>;
}
