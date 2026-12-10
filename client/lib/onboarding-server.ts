import "server-only";
import { backend, bearer } from "./auth-server";
import { hasVerifiedKyc } from "./dashboard";

export async function isVerifiedUser(token: string, onboarding: unknown) {
  const verification = await backend.get("/api/v1/kyc/status", { headers: bearer(token) }).catch(() => null);
  return hasVerifiedKyc(onboarding, verification?.data);
}
