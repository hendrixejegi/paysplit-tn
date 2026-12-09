"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./dashboard.module.css";

export function Balance({ value }: { value: string }) {
  const [visible, setVisible] = useState(true);
  return <div className={styles.balanceAmount}>
    <strong>{visible ? value : "••••••"}</strong>
    <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide balance" : "Show balance"}>
      <Image src="/dashboard/VuesaxLinearEye.svg" width={34} height={34} alt="" />
    </button>
  </div>;
}
