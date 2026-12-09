"use client";

import axios from "axios";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { authInputs, passwordFields } from "@/lib/auth";

export type AuthStep = Exclude<keyof typeof authInputs, "resend"> | "welcome";
type FormFields = {
  firstName: string; lastName: string; email: string; code: string;
  password: string; confirmPassword: string; rememberMe: boolean;
};
type AuthResponse = { firstName?: string; destination?: string };
const passwordHelp = "Use at least eight characters with uppercase and lowercase letters, a number, and a special character.";

export function AuthDialog({ step, onStep, onClose }: {
  step: AuthStep; onStep: (step: AuthStep) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>("[data-step-focus]")?.focus();
  }, [step]);

  function transition(next: AuthStep, message = "") {
    setNotice(message);
    onStep(next);
  }

  function advance(values: FormFields, result: AuthResponse) {
    if (step === "signup" || step === "forgot") setEmail(values.email);
    if (step === "signup") setFirstName(values.firstName);
    switch (step) {
      case "signup": transition("verify"); break;
      case "verify": transition("setup"); break;
      case "setup":
        if (result.firstName) setFirstName(result.firstName);
        transition("welcome");
        break;
      case "login":
        window.location.replace(result.destination === "/dashboard" ? "/dashboard" : "/onboarding/kyc");
        break;
      case "forgot":
        transition("verifyReset", "If an account exists for this email, we sent a reset code.");
        break;
      case "verifyReset": transition("reset"); break;
      case "reset": transition("login", "Your password was reset. Sign in with your new password."); break;
    }
  }

  return <dialog ref={dialog} className={`auth-dialog ${step === "welcome" ? "auth-wide" : ""}`}
    aria-labelledby="auth-title" onCancel={(event) => {
      event.preventDefault();
      if (step === "welcome") window.location.replace("/dashboard");
      else onClose();
    }}>
    {step === "welcome" ? <Welcome firstName={firstName} /> :
      <AuthForm key={step} step={step} email={email} notice={notice} onClose={onClose}
        onStep={transition} onSuccess={advance}
        onIncomplete={(address) => {
          setEmail(address);
          transition("verify", "Check your email for a code to finish setting up your account.");
        }} />}
  </dialog>;
}

const headings = {
  signup: ["Create an account", "Enter your email to create account", "Confirm"],
  login: ["Welcome back!", "Please enter your details, to log in to your account", "Confirm"],
  verify: ["Please check your email", "", "Verify email"],
  setup: ["Create your password", "Choose a password to finish creating your account.", "Create password"],
  forgot: ["Forgot password?", "Enter your email to request a reset code.", "Send reset code"],
  verifyReset: ["Please check your email", "", "Verify reset code"],
  reset: ["Reset your password", "Choose a new password for your account.", "Reset password"],
} as const;

function AuthForm({ step, email, notice, onClose, onStep, onSuccess, onIncomplete }: {
  step: Exclude<AuthStep, "welcome">; email: string; notice: string; onClose: () => void;
  onStep: (step: AuthStep, notice?: string) => void;
  onSuccess: (values: FormFields, response: AuthResponse) => void;
  onIncomplete: (email: string) => void;
}) {
  const [title, subtitle, submitLabel] = headings[step];
  const { register, handleSubmit, control, setError, setValue, formState: { errors, isSubmitting } } = useForm<FormFields>({
    defaultValues: { email, rememberMe: false, code: "" },
  });
  const [error, setRequestError] = useState("");
  const [status, setStatus] = useState(notice);
  const [resending, setResending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const verifying = step === "verify" || step === "verifyReset";
  const creatingPassword = step === "setup" || step === "reset";
  const codeValue = useWatch({ control, name: "code" });
  const activeCodeSlot = Math.min(codeValue.length, 5);
  useEffect(() => () => request.current?.abort(), []);

  function requestSignal() {
    request.current?.abort();
    request.current = new AbortController();
    return request.current.signal;
  }

  async function submit(values: FormFields) {
    setRequestError("");
    setStatus("");
    const input = step === "reset" ? { ...values, email, newPassword: values.password } :
      verifying ? { ...values, email } : values;
    const validation = creatingPassword ? passwordFields.safeParse(values) : authInputs[step].safeParse(input);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        setError(issue.path[0] as keyof FormFields, { message: issue.message }, { shouldFocus: true });
      }
      return;
    }
    const payload = step === "reset" ? authInputs.reset.parse(input) : validation.data;
    try {
      const { data } = await axios.post<AuthResponse>(`/api/auth/${step}`, payload, { signal: requestSignal() });
      onSuccess(values, data);
    } catch (problem) {
      if (axios.isCancel(problem)) return;
      if (axios.isAxiosError(problem)) {
        const response = problem.response?.data;
        if (response?.code === "ACCOUNT_SETUP_INCOMPLETE") {
          onIncomplete(values.email);
          return;
        }
        for (const [field, messages] of Object.entries(response?.fields ?? {})) {
          if (Array.isArray(messages)) setError(field as keyof FormFields, { message: String(messages[0]) });
        }
        setRequestError(response?.message ?? "Could not connect. Try again.");
      } else {
        setRequestError("Something went wrong. Try again.");
      }
    }
  }

  async function resend(next: "verify" | "verifyReset" = step === "verifyReset" ? "verifyReset" : "verify") {
    setResending(true);
    setRequestError("");
    setStatus("");
    try {
      await axios.post(`/api/auth/${next === "verify" ? "resend" : "forgot"}`, { email }, { signal: requestSignal() });
      if (next !== step) onStep(next, "Check your email for a new code.");
      else setStatus(next === "verify" ? "A new code was sent." : "If an account exists, a new code was sent.");
    } catch (problem) {
      if (!axios.isCancel(problem)) setRequestError("Could not request a new code. Try again.");
    } finally {
      setResending(false);
    }
  }

  function field(name: keyof FormFields, label: string, placeholder: string, autoComplete: string, type = "text") {
    return <Field label={label} name={name} error={errors[name]?.message}>
      <input id={name} type={type} placeholder={placeholder} autoComplete={autoComplete}
        aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...register(name)} />
    </Field>;
  }

  return <>
    <header className="auth-header">
      <Image src="/auth/1-imgVuesaxBoldForbidden.svg" width={48} height={48} alt="" />
      <h2 id="auth-title" tabIndex={-1} data-step-focus={verifying ? undefined : ""}>{title}</h2>
      <p>{verifying ? (step === "verifyReset" ? `Enter the reset code for ${email}` : `We've sent a code to ${email}`) : subtitle}</p>
      <button className="auth-close" type="button" onClick={onClose} aria-label="Close dialog">
        <Image src="/auth/1-imgXClose.svg" width={24} height={24} alt="" />
      </button>
    </header>
    <form noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <div className="auth-fields">
        {step === "signup" && <div className="auth-columns">
          {field("firstName", "First Name", "Enter first name", "given-name")}
          {field("lastName", "Last Name", "Enter last name", "family-name")}
        </div>}
        {(step === "signup" || step === "login" || step === "forgot") &&
          field("email", "Email", "Enter your email", "email", "email")}
        {step === "login" && <>
          <PasswordField name="password" autoComplete="current-password" register={register} error={errors.password?.message} />
          <div className="auth-login-options">
            <label><input type="checkbox" {...register("rememberMe")} /> Remember for 30 days</label>
            <button type="button" className="auth-link" onClick={() => onStep("forgot")}>Forgot password</button>
          </div>
        </>}
        {creatingPassword && <>
          <PasswordField name="password" autoComplete="new-password" register={register} error={errors.password?.message} help="password-help" />
          <PasswordField name="confirmPassword" autoComplete="new-password" register={register} error={errors.confirmPassword?.message} />
          <p id="password-help" className="auth-hint">{passwordHelp}</p>
        </>}
        {verifying && <>
          <label className="sr-only" htmlFor="verification-code">Verification code</label>
          <div className="code-control" aria-invalid={Boolean(errors.code)}>
            <input id="verification-code" autoComplete="one-time-code" inputMode="numeric" data-step-focus
              maxLength={6} aria-describedby={errors.code ? "code-error" : undefined}
              onPaste={(event) => {
                event.preventDefault();
                setValue("code", event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6), { shouldDirty: true });
              }}
              {...register("code", { onChange(event) { event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6); } })} />
            <div className="code-boxes" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) =>
                <span key={index} data-active={index === activeCodeSlot ? "" : undefined}>{codeValue[index]}</span>
              )}
            </div>
          </div>
          {errors.code && <p id="code-error" className="auth-error">{errors.code.message}</p>}
          <p className="auth-resend">Didn’t get a code? <button type="button" disabled={resending || isSubmitting} onClick={() => resend()}>Click to resend.</button></p>
        </>}
        {error && <p role="alert" className="auth-error">{error}</p>}
        {status && <p role="status" className="auth-hint">{status}</p>}
        {step === "setup" && error && <button className="auth-link self-start" type="button" disabled={resending} onClick={() => resend("verify")}>Send a new verification code</button>}
      </div>
      <div className={`auth-actions ${verifying ? "auth-actions-code" : ""}`}>
        {!verifying && <Image className="auth-divider" src="/auth/1-imgDividerWrap.svg" width={540} height={25} alt="" />}
        <button className="primary" type="submit" disabled={isSubmitting || resending}>{isSubmitting ? "Please wait…" : submitLabel}</button>
        {step === "login" && <p>Don’t have an account? <button className="auth-link" type="button" onClick={() => onStep("signup")}>Create One</button></p>}
        {step === "signup" && <p>Already have an account? <button className="auth-link" type="button" onClick={() => onStep("login")}>Sign in</button></p>}
        {step === "forgot" && <button className="auth-link" type="button" onClick={() => onStep("login")}>Back to sign in</button>}
      </div>
    </form>
  </>;
}

function Field({ label, name, error, children }: { label: string; name: string; error?: string; children: ReactNode }) {
  return <div className="auth-field">
    <label htmlFor={name}>{label}</label>
    {children}
    {error && <p id={`${name}-error`} className="auth-error">{error}</p>}
  </div>;
}

function PasswordField({ name, autoComplete, register, error, help }: {
  name: "password" | "confirmPassword"; autoComplete: string;
  register: ReturnType<typeof useForm<FormFields>>["register"]; error?: string; help?: string;
}) {
  const [visible, setVisible] = useState(false);
  const label = name === "password" ? "Password" : "Confirm password";
  return <Field label={label} name={name} error={error}>
    <div className="auth-password">
      <input id={name} type={visible ? "text" : "password"} autoComplete={autoComplete}
        placeholder="******" aria-invalid={Boolean(error)}
        aria-describedby={[error ? `${name}-error` : "", help].filter(Boolean).join(" ") || undefined}
        {...register(name)} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}>
        <Image src="/auth/1-imgVuesaxLinearEye.svg" width={24} height={24} alt="" />
      </button>
    </div>
  </Field>;
}

const rayAngles = [0, 52.61, 105.22, 157.84, -149.55, -96.94, -44.33];

function Welcome({ firstName }: { firstName: string }) {
  return <>
    <div className="welcome-art" aria-hidden="true">
      {rayAngles.map((angle, index) => <div className="welcome-ray" key={angle} style={{ rotate: `${angle}deg` }}>
        <Image src={`/auth/2-imgEllipse325${index}.svg`} alt="" width={249} height={177} />
      </div>)}
      <div className="welcome-check"><Image src="/auth/2-imgStroke3.svg" width={80} height={60} alt="" /></div>
    </div>
    <div className="welcome-body">
      <h2 id="auth-title" tabIndex={-1} data-step-focus>Welcome to PaySplit{firstName && `, ${firstName}`}</h2>
      <p>Your account and security credentials are confirmed. Let’s personalise your profile and set up your salary partitions in under 3 minutes.</p>
      <div className="auth-columns">
        <WelcomeStep number={1} title="Profile & Identity Verification" text="Biometric liveness" />
        <WelcomeStep number={2} title="Setup Checklist" text="Income, vaults & rules" />
      </div>
    </div>
    <div className="welcome-actions">
      <Image className="auth-divider" src="/auth/2-imgDividerWrap.svg" width={803} height={25} alt="" />
      <Link href="/dashboard" replace>Go to Dashboard</Link>
      <Link href="/onboarding/kyc" replace className="primary">Continue to KYC</Link>
    </div>
  </>;
}

function WelcomeStep({ number, title, text }: { number: number; title: string; text: string }) {
  return <div className="welcome-step">
    <span><Image src="/auth/2-imgStar1.svg" height={14} width={14} alt="" /> Step {number}</span>
    <h3>{title}</h3>
    <p>{text}</p>
  </div>;
}
