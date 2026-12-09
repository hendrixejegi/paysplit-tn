"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AuthDialog, type AuthStep } from "./auth-dialog";

export function Landing({ openLogin }: { openLogin: boolean }) {
  const [step, setStep] = useState<AuthStep | null>(openLogin ? "login" : null);

  function close() {
    setStep(null);
    if (location.search === "?auth=login") history.replaceState(null, "", "/");
  }

  return <main className="landing">
    <header className="landing-bar">
      <Link href="/" className="landing-brand">
        <Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" />
        Paysplit
      </Link>
      <div className="marketing-labels">
        <span>About PaySplit</span><span>Blog</span><span>Contact</span>
      </div>
      <div className="landing-actions">
        <button type="button" onClick={() => setStep("login")}>Login
          <Image src="/auth/0-imgVuesaxLinearArrowRight.svg" width={16} height={16} alt="" />
        </button>
        <button type="button" className="primary" onClick={() => setStep("signup")}>Get Started
          <Image src="/auth/0-imgVuesaxLinearArrowRight1.svg" width={16} height={16} alt="" />
        </button>
      </div>
    </header>
    <section className="landing-hero">
      <div className="laptop-art" aria-hidden="true">
        <Image className="laptop" src="/auth/0-imgMacBook16Pro.png" width={1009} height={613} alt="" priority />
        <Image className="laptop-screen" src="/auth/0-imgChangeThis.png" width={651} height={560} alt="" loading="eager" />
        <Image className="laptop-platform" src="/auth/0-imgPlatform.png" width={1597} height={372} alt="" loading="eager" />
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-message">
        <h1>We automate salary partitions that ignite financial clarity.</h1>
        <div className="store-badges">
          <StoreBadge icon="0-imgGroup.svg" size={28} name="App Store" />
          <StoreBadge icon="0-imgGroup1.svg" size={24} name="Google play" />
        </div>
      </div>
    </section>
    {step && <AuthDialog step={step} onStep={setStep} onClose={close} />}
  </main>;
}

function StoreBadge({ icon, size, name }: { icon: string; size: number; name: string }) {
  return <div className="store-badge">
    <Image src={`/auth/${icon}`} width={size} height={size} alt="" />
    <span><small>Download on the</small>{name}</span>
  </div>;
}
