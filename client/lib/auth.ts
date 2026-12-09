import { z } from "zod";

export const email = z.email("Enter a valid email address.");
export const code = z.string().regex(/^\d{6}$/, "Enter the six-digit code.");
export const password = z.string().min(8, "Use at least eight characters.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/\d/, "Include a number.")
  .regex(/[^\p{L}\p{N}\s]/u, "Include a special character.");

export const passwordFields = z.object({
  password,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match.",
});

export const authInputs = {
  signup: z.object({
    email,
    firstName: z.string().trim().min(1, "Enter your first name."),
    lastName: z.string().trim().min(1, "Enter your last name."),
  }),
  verify: z.object({ email, code }),
  resend: z.object({ email }),
  setup: passwordFields,
  login: z.object({ email, password: z.string().min(1, "Enter your password."), rememberMe: z.boolean() }),
  forgot: z.object({ email }),
  verifyReset: z.object({ email, code }),
  reset: z.object({ email, newPassword: password }),
};

export function loginDestination(onboarding: unknown) {
  if (!onboarding || typeof onboarding !== "object") return "/onboarding/kyc";
  const progress = onboarding as Record<string, unknown>;
  return progress.kycCompleted === true || progress.isComplete === true ||
    progress.completed === true || progress.kycStatus === "APPROVED" ||
    progress.nextStep === "DASHBOARD" ? "/dashboard" : "/onboarding/kyc";
}

export function isExpiredSession(status?: number) {
  return status === 401;
}

export function isIncompleteSetup(status: number, code: unknown) {
  return status === 401 && code === "ACCOUNT_SETUP_INCOMPLETE";
}
