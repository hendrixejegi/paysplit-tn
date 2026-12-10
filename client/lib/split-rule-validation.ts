import { z } from "zod";

export const ruleSchema = z.object({
  name: z.string().trim().min(1, "Enter a rule name.").max(80),
  priority: z.number().int().min(1).max(100),
  destinationType: z.enum(["wallet", "beneficiary"]),
  destinationId: z.uuid(),
  method: z.enum(["fixed", "percentage"]),
  value: z.number({ error: "Enter a positive amount with up to two decimal places." })
    .positive().max(Number.MAX_SAFE_INTEGER),
}).refine(({ method, value }) => method === "fixed"
  ? Number.isSafeInteger(value) : value <= 100 && Number(value.toFixed(2)) === value, {
  path: ["value"],
  error: "Enter an amount in whole kobo or a percentage up to 100%.",
});

export function parseAllocation(raw: string | undefined, method: "fixed" | "percentage") {
  if (!raw || !/^\d+(\.\d{1,2})?$/.test(raw)) return NaN;
  if (method === "percentage") return Number(raw);
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}
