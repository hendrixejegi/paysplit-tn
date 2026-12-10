"use client";

import Image from "next/image";
import { useTransition } from "react";
import styles from "./error.module.css";

export default function AppError({ retry }: { retry: () => void }) {
  const [retrying, startTransition] = useTransition();

  return <main className={styles.screen} aria-labelledby="connection-title">
    <div className={styles.frame}>
      <div className={styles.brand}>
        <Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={26} height={26} alt="" />
        PaySplit
      </div>
      <div className={styles.panel}>
        <section className={styles.message}>
          <h1 id="connection-title">We hit a snag.</h1>
          <p>PaySplit couldn’t load this page. Check your connection and try again.</p>
          <button className="primary" type="button" disabled={retrying} onClick={() => startTransition(retry)}>
            {retrying ? "Reconnecting…" : "Try again"}
          </button>
          <span className="sr-only" role="status">{retrying ? "Reloading this page" : ""}</span>
        </section>
        <div className={styles.signal} aria-hidden="true">
          <div className={styles.radar}>
            <span className={styles.orbit} />
            <span className={styles.route} />
            <span className={styles.origin} />
            <span className={styles.destination} />
          </div>
        </div>
      </div>
    </div>
  </main>;
}
