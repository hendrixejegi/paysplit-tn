"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { createDashboardWallet } from "./wallet-action";
import styles from "./dashboard.module.css";

const dialogId = "dashboard-create-wallet";
const colours = ["blue", "green", "orange", "purple", "red", "yellow", "teal", "pink"];

export function CreateWalletButton({ compact = false }: { compact?: boolean }) {
  return <button type="button" className={`primary ${compact ? styles.smallPrimary : ""}`}
    onClick={() => document.querySelector<HTMLDialogElement>(`#${dialogId}`)?.showModal()}>
    {!compact && <Image src="/dashboard/VuesaxLinearAdd.svg" width={16} height={16} alt="" />}
    Create Wallet
  </button>;
}

export function CreateWalletDialog({ categories }: { categories: { id: string; name: string }[] }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const dialog = form.closest("dialog");
    setPending(true);
    setError("");
    try {
      const result = await createDashboardWallet(new FormData(form));
      if (result.error) {
        setError(result.error);
        return;
      }
      form.reset();
      dialog?.close();
    } catch (problem) {
      unstable_rethrow(problem);
      setError("Couldn’t create the wallet. Try again.");
    } finally {
      setPending(false);
    }
  }

  return <dialog id={dialogId} className={`auth-dialog ${styles.walletDialog}`}
    aria-labelledby="create-wallet-title" onClose={() => setError("")}
    onCancel={(event) => { if (pending) event.preventDefault(); }}>
    <h2 id="create-wallet-title">Create Wallet</h2>
    {!categories.length && <p role="alert">Wallet categories are unavailable. Reload the dashboard and try again.</p>}
    <form onSubmit={submit}>
      <label>Wallet name<input name="name" required maxLength={60} /></label>
      <label>Category<select name="categoryId" required defaultValue="">
        <option value="" disabled>Choose a category</option>
        {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>Accent colour<select name="accentColor" defaultValue="blue">
        {colours.map((colour) => <option key={colour} value={colour}>{colour[0].toUpperCase() + colour.slice(1)}</option>)}
      </select></label>
      {error && <p role="alert">{error}</p>}
      <div>
        <button type="button" disabled={pending} onClick={(event) => event.currentTarget.closest("dialog")?.close()}>Cancel</button>
        <button type="submit" className="primary" disabled={pending || !categories.length}>{pending ? "Creating…" : "Create Wallet"}</button>
      </div>
    </form>
  </dialog>;
}
