export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

export function unwrap(value: unknown): unknown {
  const data = record(value);
  return Object.hasOwn(data, "data") ? unwrap(data.data) : value;
}

export function list(value: unknown, key: string) {
  const data = unwrap(value);
  const object = record(data);
  const items = Array.isArray(data) ? data : object[key] ?? object.items ?? object.results;
  return Array.isArray(items) ? items.map(record) : [];
}

export function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function amount(value: unknown): number | undefined {
  if (typeof value !== "number" && (typeof value !== "string" || !/^-?\d+(?:\.\d+)?$/.test(value))) return undefined;
  const result = Number(value);
  return Number.isFinite(result) ? result : undefined;
}

export function money(value: number | undefined, currency: string) {
  if (value === undefined) return "—";
  return new Intl.NumberFormat("en-NG", {
    style: "currency", currency,
  }).format(value);
}

export function minorAmount(value: unknown) {
  const minor = amount(value);
  return minor === undefined ? undefined : minor / 100;
}

export function dateLabel(value: unknown, options?: Intl.DateTimeFormatOptions) {
  const input = text(value);
  if (!input) return "—";
  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos", ...(options ?? { month: "short", day: "numeric", year: "numeric" }),
  }).format(date);
}

export function emptyCashBuckets(now: Date, from?: string, to?: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const localPart = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  const today = Date.UTC(localPart("year"), localPart("month") - 1, localPart("day"));
  const start = from ? Date.parse(from) : Date.UTC(localPart("year"), localPart("month") - 8, 1);
  const end = to ? Date.parse(to) : today;
  const day = 86_400_000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const daily = Boolean(from || to) && (end - start) / day < 62;
  const limit = daily ? 62 : 120;
  const cursor = new Date(start);
  if (!daily) cursor.setUTCDate(1);
  const buckets = [];
  while (cursor.getTime() <= end && buckets.length < limit) {
    buckets.push({
      label: dateLabel(cursor.toISOString(), daily ? { month: "short", day: "numeric" } : { month: "short", year: "2-digit" }),
      wallets: 0,
      beneficiaries: 0,
    });
    if (daily) cursor.setUTCDate(cursor.getUTCDate() + 1);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return buckets;
}

export function needsKyc(onboarding: unknown, accountStatus: unknown, progress: unknown) {
  const { kycCompleted, kycStatus, progress: onboardingProgress } = record(onboarding);
  const { currentStep, status: progressStatus } = record(unwrap(progress));
  const status = text(progressStatus ?? kycStatus)?.toLowerCase();
  const step = text(currentStep)?.toLowerCase();
  if (kycCompleted === true || record(onboardingProgress).kycCompleted === true || status === "approved" || status === "verified") return false;
  if (status === "pending_review" || status === "under_review") return false;
  return kycCompleted === false || ["not_started", "in_progress", "incomplete", "rejected"].includes(status ?? "")
    || ["profile", "profile_basics", "identity", "identity_verification", "liveness", "biometrics_liveness"].includes(step ?? "")
    || text(accountStatus)?.toLowerCase() === "not_issued";
}

export function hasVerifiedKyc(onboarding: unknown, verification: unknown) {
  const hints = record(onboarding);
  const status = text(record(unwrap(verification)).status ?? hints.kycStatus)?.toLowerCase();
  if (status) return status === "approved" || status === "verified";
  return hints.kycCompleted === true || record(hints.progress).kycCompleted === true;
}

export function hasCompletedSetup(verified: boolean, setup: unknown, wallets: unknown, rules: unknown) {
  const { progress, setupChecklist } = record(setup);
  const checklist = record(setupChecklist);
  return verified && (amount(record(progress).percent) === 100 || record(progress).setupCompleted === true ||
    checklist.completed === true || checklist.isComplete === true ||
    (list(wallets, "wallets").length > 0 && list(rules, "rules").length > 0));
}
