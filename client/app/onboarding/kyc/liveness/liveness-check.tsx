"use client";

import axios from "axios";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { expireClientSession } from "@/lib/client-query";
import { useEffect, useRef, useState } from "react";
import shell from "../profile-basics.module.css";
import styles from "./liveness.module.css";

export function LivenessCheck() {
  const queryClient = useQueryClient();
  const video = useRef<HTMLVideoElement>(null);
  const approval = useRef<HTMLDialogElement>(null);
  const camera = useRef<MediaStream | null>(null);
  const lifetime = useRef<AbortController | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "ready" | "checking" | "approved">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const dialog = approval.current;
    return () => {
      controller.abort();
      camera.current?.getTracks().forEach(track => track.stop());
      dialog?.close();
    };
  }, []);

  async function startCamera() {
    const signal = lifetime.current?.signal;
    setError("");
    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (signal?.aborted || !video.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      camera.current = stream;
      video.current.srcObject = stream;
      await video.current.play();
      if (!signal?.aborted) setState("ready");
    } catch {
      camera.current?.getTracks().forEach(track => track.stop());
      camera.current = null;
      if (signal?.aborted) return;
      setState("idle");
      setError("Couldn’t open the camera. Check your browser’s camera permissions and try again.");
    }
  }

  async function takeShot() {
    const preview = video.current;
    if (state !== "ready" || !preview?.videoWidth) return;
    const signal = lifetime.current?.signal;
    setError("");
    setState("checking");
    try {
      const canvas = document.createElement("canvas");
      const dimension = Math.min(preview.videoWidth, preview.videoHeight);
      canvas.width = canvas.height = Math.min(dimension, 960);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Camera capture unavailable");
      context.drawImage(preview, (preview.videoWidth - dimension) / 2, (preview.videoHeight - dimension) / 2,
        dimension, dimension, 0, 0, canvas.width, canvas.height);
      const selfie = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
      if (signal?.aborted) return;
      if (!selfie) throw new Error("Camera capture unavailable");
      const body = new FormData();
      body.set("selfie", selfie, "selfie.jpg");
      await axios.post("/api/kyc/liveness", body, { signal });
      if (signal?.aborted) return;
      camera.current?.getTracks().forEach(track => track.stop());
      setState("approved");
      approval.current?.showModal();
    } catch (problem) {
      if (signal?.aborted) return;
      if (axios.isAxiosError(problem) && problem.response?.status === 401) {
        expireClientSession(queryClient);
        return;
      }
      setError(axios.isAxiosError(problem) ? problem.response?.data?.message ?? "Couldn’t verify your selfie. Try again."
        : "Couldn’t capture your selfie. Try again.");
      setState("ready");
    }
  }

  const busy = state === "starting" || state === "checking";
  return <div className={shell.form} aria-busy={busy}>
    <div>
      <h2 id="liveness-title">Biometric Liveness Verification</h2>
      <p className={shell.description}>Ensure you are in good lighting. Look directly into the camera frame.</p>
      <div className={styles.preview} data-active={state === "ready" || state === "checking"}>
        <video ref={video} autoPlay muted playsInline aria-label="Live camera preview" />
        <div className={styles.guide} aria-hidden="true" />
      </div>
      <p className={styles.hint}>Position your face inside the oval</p>
      {state !== "approved" && <p className={styles.disclosure}>Taking a shot sends your selfie to PaySplit for verification.</p>}
      {error && <p className={shell.feedback} role="alert">{error}</p>}
    </div>
    {state === "approved" ? <Link className="primary" href="/dashboard?setup=checklist">Continue to Setup Checklist</Link> :
      <button className="primary" type="button" disabled={busy}
        onClick={state === "idle" ? startCamera : takeShot}>
        {state === "idle" ? "Enable camera" : state === "starting" ? "Opening camera…" :
          state === "checking" ? "Verifying…" : "Take shot"}
      </button>}
    <dialog ref={approval} className={`auth-dialog ${styles.approval}`} aria-labelledby="approval-title">
      <div className={styles.approvalBody}>
        <div className={styles.approvalBadge} aria-hidden="true"><span /></div>
        <h2 id="approval-title">Identity Approved</h2>
        <p>Your identity and liveness check have been authenticated by the provider.</p>
      </div>
      <div className={styles.approvalActions}>
        <Link className="primary" href="/dashboard?setup=checklist" onClick={() => approval.current?.close()}>
          Continue to Setup Checklist
        </Link>
      </div>
    </dialog>
  </div>;
}
