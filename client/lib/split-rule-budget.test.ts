import { beforeEach, describe, expect, it, vi } from "vitest";
import { readActiveAllocations, validateRuleBudget } from "./split-rule-budget";
import { checkAllocationBudget } from "./split-rule-validation";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("./auth-server", () => ({ backend: { get }, bearer: () => ({}) }));

const fixed = { method: "fixed", value: 50_001 } as const;
const half = { method: "percentage", value: 50 } as const;

describe("split rule budget", () => {
  beforeEach(() => { get.mockReset(); });

  it("checks mixed rules to the kobo, including exact fit", () => {
    expect(checkAllocationBudget([fixed, half], 100_002)).toEqual({});
    expect(checkAllocationBudget([fixed, half], 100_001)).toHaveProperty("error");
  });

  it("checks percentage totals without a salary and warns when a fit is unknown", () => {
    expect(checkAllocationBudget([half, half, { method: "percentage", value: 0.01 }])).toHaveProperty("error");
    expect(checkAllocationBudget([fixed, half])).toHaveProperty("warning");
  });

  it("follows pagination and excludes the previous version of an edited rule", async () => {
    const read = vi.fn(async (page: number) => ({
      data: { rules: [{ id: page === 1 ? "edited" : "other", ...fixed }] },
      pagination: { pages: 2, total: 2 },
    }));
    expect(await readActiveAllocations(read, "edited")).toEqual([fixed]);
    expect(read.mock.calls).toEqual([[1], [2]]);
  });

  it("checks a paused rule on resume and skips the budget when editing it while paused", async () => {
    get.mockImplementation(async (url: string) => {
      if (url.endsWith("/paused")) return { data: { rule: { status: "paused", ...fixed } } };
      if (url.endsWith("/income")) return { data: { income: { monthlyAmount: 100_001 } } };
      return { data: { rules: [{ id: "active", ...half }] } };
    });
    expect(await validateRuleBudget("test", { id: "paused" })).toHaveProperty("error");
    expect(await validateRuleBudget("test", { id: "paused", allocation: fixed })).toEqual({});
  });

  it("returns retryable validation feedback when a required API read fails", async () => {
    get.mockRejectedValue(new Error("network error"));
    expect(await validateRuleBudget("test", { allocation: fixed })).toEqual({
      error: "Couldn’t verify your salary and active split rules. Try again.",
    });
  });
});
