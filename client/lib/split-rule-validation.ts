import { z } from "zod";

const allocationFields = {
  method: z.enum(["fixed", "percentage"]),
  value: z.number({ error: "Enter a positive amount with up to two decimal places." })
    .positive().max(Number.MAX_SAFE_INTEGER),
};

function validAllocation({ method, value }: { method: "fixed" | "percentage"; value: number }) {
  return method === "fixed" ? Number.isSafeInteger(value) : value <= 100 && Number(value.toFixed(2)) === value;
}

const allocationError = { path: ["value"], error: "Enter an amount in whole kobo or a percentage up to 100%." };
export const allocationSchema = z.object(allocationFields).refine(validAllocation, allocationError);
export type Allocation = z.infer<typeof allocationSchema>;

export const ruleSchema = z.object({
  name: z.string().trim().min(1, "Enter a rule name.").max(80),
  priority: z.number().int().min(1).max(100),
  destinationType: z.enum(["wallet", "beneficiary"]),
  destinationId: z.uuid(),
  ...allocationFields,
}).refine(validAllocation, allocationError);

export function parseAllocation(raw: string | undefined, method: "fixed" | "percentage") {
  if (!raw || !/^\d+(\.\d{1,2})?$/.test(raw)) return NaN;
  if (method === "percentage") return Number(raw);
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}

export function checkAllocationBudget(allocations: Allocation[], salaryKobo?: number) {
  const scale = BigInt(10_000);
  let fixed = BigInt(0);
  let basisPoints = BigInt(0);
  for (const { method, value } of allocations) {
    if (method === "fixed") fixed += BigInt(value);
    else basisPoints += BigInt(Math.round(value * 100));
  }
  if (basisPoints > scale) return { error: "Active split rules cannot allocate more than 100% of salary." };
  if (salaryKobo === undefined) {
    return { warning: "Monthly salary is not set. PaySplit couldn’t estimate whether all active rules fit your salary." };
  }
  const baseline = BigInt(salaryKobo);
  if (fixed * scale + baseline * basisPoints > baseline * scale) {
    return { error: "Active split rules would exceed your monthly salary. Reduce an allocation before saving." };
  }
  return {};
}
