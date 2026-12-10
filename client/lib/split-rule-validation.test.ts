import { describe, expect, it } from "vitest";
import { parseAllocation, ruleSchema } from "./split-rule-validation";

const rule = {
  name: "Rent", priority: 10, destinationType: "wallet",
  destinationId: "d25a7836-8fd0-4356-86e8-5d4e7a2862cd",
};

describe("split rules", () => {
  it.each([["12.34", 1234], ["0.01", 1], ["1.1", 110], ["90071992547409.91", Number.MAX_SAFE_INTEGER]])(
    "converts %s naira to whole kobo",
    (raw, expected) => expect(parseAllocation(raw, "fixed")).toBe(expected),
  );

  it.each(["0", "-1", "12.345", "1e3", "90071992547409.92"])("rejects invalid fixed amounts (%s)", raw => {
    expect(ruleSchema.safeParse({ ...rule, method: "fixed", value: parseAllocation(raw, "fixed") }).success).toBe(false);
  });

  it.each([[0, false], [0.01, true], [25.5, true], [100, true], [100.01, false], [1.001, false]])(
    "validates percentage %s",
    (value, valid) => expect(ruleSchema.safeParse({ ...rule, method: "percentage", value }).success).toBe(valid),
  );
});
