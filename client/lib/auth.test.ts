import { describe, expect, it } from "vitest";
import { authInputs, isExpiredSession, isIncompleteSetup, loginDestination } from "./auth";
import { hasCompletedSetup, hasVerifiedKyc } from "./dashboard";

describe("authentication", () => {
  it("uses the current KYC status even when sign-in progress is stale", () => {
    expect(hasVerifiedKyc({ kycCompleted: false }, { data: { status: "APPROVED" } })).toBe(true);
    expect(hasVerifiedKyc({ kycCompleted: true }, { status: "PENDING_REVIEW" })).toBe(false);
  });

  it("recognizes completed onboarding from verified wallet and rule records", () => {
    const wallets = { data: { wallets: [{ id: "wallet" }] } };
    const rules = { data: { rules: [{ id: "rule" }] } };
    expect(hasCompletedSetup(true, {}, wallets, rules)).toBe(true);
    expect(hasCompletedSetup(false, {}, wallets, rules)).toBe(false);
    expect(hasCompletedSetup(true, {}, wallets, null)).toBe(false);
  });
  it.each(["short1!", "lowercase1!", "UPPERCASE1!", "MissingNumber!", "NoSpecial123"])(
    "rejects a password that fails the documented policy (%s)",
    (password) => expect(authInputs.setup.safeParse({ password, confirmPassword: password }).success).toBe(false),
  );

  it("requires matching passwords", () => {
    const password = "Strong1!";
    expect(authInputs.setup.safeParse({ password, confirmPassword: password }).success).toBe(true);
    expect(authInputs.setup.safeParse({ password, confirmPassword: "Different1!" }).success).toBe(false);
  });

  it("uses email and preserves leading zeroes on verification codes", () => {
    expect(authInputs.verify.parse({ email: "test@example.com", code: "012345" }).code).toBe("012345");
    expect(authInputs.verify.safeParse({ email: "07000000000", code: "012345" }).success).toBe(false);
  });

  it("resumes unfinished setup and distinguishes rejected credentials", () => {
    expect(isIncompleteSetup(401, "ACCOUNT_SETUP_INCOMPLETE")).toBe(true);
    expect(isIncompleteSetup(401, "INVALID_CREDENTIALS")).toBe(false);
    expect(loginDestination({ kycCompleted: false })).toBe("/onboarding/kyc");
    expect(loginDestination({ kycCompleted: true })).toBe("/dashboard");
  });

  it("does not interpret service errors as expired sessions", () => {
    expect(isExpiredSession(401)).toBe(true);
    expect(isExpiredSession(503)).toBe(false);
    expect(isExpiredSession()).toBe(false);
  });
});
