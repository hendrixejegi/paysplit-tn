"use client";

import { LoadingRegion, SkeletonBlock } from "@/app/skeleton";

import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { readQuery } from "@/lib/client-query";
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
  const client = useQueryClient();
  const key = ["notification-preferences"] as const;
  const { data: saved, isPending, isError, refetch } = useQuery({
    queryKey: key, initialData: initial ?? undefined,
    queryFn: ({ client, signal }) => readQuery<NotificationSettings>("/api/profile/notifications", client, signal),
  });
  const [edits, setEdits] = useState<NotificationSettings>({});
  const [channel, setChannel] = useState<(typeof notificationChannels)[number]>("push");
  const { mutateAsync, isPending: pending } = useMutation({ mutationFn: saveNotificationSettings });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const changes: NotificationSettings = {};
  for (const key of notificationChannels) {
    for (const event of notificationEvents) {
      const next = edits[key]?.[event];
      if (next !== undefined && next !== (saved?.[key]?.[event] ?? false)) (changes[key] ??= {})[event] = next;
    }
  }

  if (!saved) return <div className={styles.card}>
    {isPending && <LoadingRegion label="notification preferences">
      <div className={styles.channels}><SkeletonBlock className="h-8 w-36" /></div>
      {notificationEvents.map(event => <div className={styles.switch} key={event}>
        <SkeletonBlock className="w-32" /><SkeletonBlock className="h-5 w-9 rounded-full" />
      </div>)}
      <SkeletonBlock className="ml-auto mt-4 h-10 w-24 rounded-xl" />
    </LoadingRegion>}
    {isError && <><p role="alert">Couldn’t load your notification preferences.</p>
      <button type="button" className={styles.outline} onClick={() => void refetch()}>Retry</button></>}
  </div>;

  return <div className={styles.card}>
    <div className={styles.channels} role="group" aria-label="Notification channel">
      {notificationChannels.map(key => <button type="button" key={key} aria-pressed={key === channel} onClick={() => setChannel(key)}>{channelLabels[key]}</button>)}
    </div>
    {notificationEvents.map(event => <label className={styles.switch} key={event}>
      {eventLabels[event]}
      <input type="checkbox" role="switch" checked={edits[channel]?.[event] ?? saved[channel]?.[event] ?? false} disabled={pending}
        onChange={e => {
          const checked = e.currentTarget.checked;
          setEdits(previous => ({ ...previous, [channel]: { ...previous[channel], [event]: checked } }));
          setMessage("");
          setError("");
        }} />
    </label>)}
    <p className={styles.muted}>PaySplit currently delivers email notifications. Push and SMS preferences are saved for future delivery.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <div className={styles.actions}>
      <button type="button" className="primary" disabled={pending || !Object.keys(changes).length} onClick={async () => {
        setError("");
        setMessage("");
        try {
          const result = await mutateAsync(changes);
          if (result.error) setError(result.error);
          else {
            client.setQueryData<NotificationSettings>(key, current => Object.fromEntries(notificationChannels.map(channel => [
              channel, { ...current?.[channel], ...changes[channel] },
            ])));
            setEdits({});
            setMessage("Notification preferences saved.");
            void client.invalidateQueries({ queryKey: key });
          }
        } catch {
          setError("Couldn’t save notification preferences. Try again.");
        }
      }}>{pending ? "Saving…" : "Save preferences"}</button>
    </div>
  </div>;
}

export function PasswordControls() {
  const dialog = useRef<HTMLDialogElement>(null);
  type Fields = { currentPassword: string; newPassword: string; confirmPassword: string };
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors, isSubmitting: pending } } =
    useForm<Fields>({ defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" } });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => handleSubmit(async values => {
    setError("");
    const input = passwordChange.safeParse(values);
    if (!input.success) {
      for (const issue of input.error.issues) setFieldError(issue.path[0] as keyof Fields, { message: issue.message });
      return;
    }
    try {
      const result = await changeProfilePassword(input.data);
      if (result.error) setError(result.error);
      else {
        reset();
        dialog.current?.close();
        setMessage("Password changed.");
      }
    } catch {
      setError("Couldn’t change your password. Try again.");
    }
  })(event);

  function field(name: keyof Fields, label: string, autoComplete: string) {
    const error = errors[name]?.message;
    return <label>{label}
      <input {...register(name)} type="password" autoComplete={autoComplete} required readOnly={pending}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} />
      {error && <span id={`${name}-error`} className={styles.error} role="alert">{error}</span>}
    </label>;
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
        reset();
        setError("");
      }}>
      <h2 id="password-title">Change password</h2>
      <p>Your other sessions will end when you change your password.</p>
      <form className={styles.fields} onSubmit={submit}>
        {field("currentPassword", "Current password", "current-password")}
        {field("newPassword", "New password", "new-password")}
        {field("confirmPassword", "Confirm new password", "new-password")}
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
