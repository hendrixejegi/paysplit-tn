import axios from "axios";
import { backend, bearer } from "./auth-server";
import { amount, record, text, unwrap } from "./dashboard";
import { allocationSchema, checkAllocationBudget, type Allocation } from "./split-rule-validation";

type BudgetResult = { error?: string; expired?: boolean; warning?: string };
const rulesPath = "/api/v1/split-rules";
const limit = 100;

function parseAllocationRow(row: Record<string, unknown>) {
  return allocationSchema.parse({ method: row.method, value: amount(row.value) });
}

type RuleReader = (page: number) => Promise<unknown>;

export async function readActiveAllocations(readPage: RuleReader, excludeId?: string) {
  const allocations: Allocation[] = [];
  const seen = new Set<string>();
  for (let page = 1; ; page++) {
    const response = await readPage(page);
    const payload = unwrap(response);
    const content = record(payload);
    const rows = Array.isArray(payload) ? payload : content.rules ?? content.items ?? content.results;
    if (!Array.isArray(rows)) throw new Error("Invalid split rules response");
    const pagination = record(record(response).pagination ?? record(record(response).data).pagination ?? content.pagination);
    const total = amount(pagination.total);
    const pages = amount(pagination.pages ?? pagination.totalPages);
    for (const item of rows) {
      const row = record(item);
      const id = text(row.id ?? row.ruleId);
      if (!id || seen.has(id)) throw new Error("Split rules changed during pagination");
      seen.add(id);
      if (id !== excludeId && row.status !== "paused") allocations.push(parseAllocationRow(row));
    }
    const more = pages !== undefined ? page < pages : total !== undefined ? seen.size < total : rows.length >= limit;
    if (!more) {
      if (total !== undefined && total !== seen.size) throw new Error("Incomplete split rules response");
      return allocations;
    }
    if (!rows.length) throw new Error("Incomplete split rules response");
  }
}

export async function validateRuleBudget(token: string, change: {
  id?: string; allocation?: Allocation;
}): Promise<BudgetResult> {
  const headers = bearer(token);
  try {
    let candidate = change.allocation;
    if (change.id) {
      const { data } = await backend.get(`${rulesPath}/${change.id}`, { headers });
      const payload = record(unwrap(data));
      const rule = record(payload.rule ?? payload);
      if (rule.status !== "paused" && rule.status !== "active") throw new Error("Invalid split rule status");
      if (candidate && rule.status === "paused") return {};
      candidate ??= parseAllocationRow(rule);
    }
    if (!candidate) throw new Error("Missing split rule allocation");
    const [{ data }, active] = await Promise.all([
      backend.get("/api/v1/setup/income", { headers }),
      readActiveAllocations(async page => (await backend.get(rulesPath, {
        headers, params: { status: "active", page, limit },
      })).data, change.id),
    ]);
    const payload = unwrap(data);
    const income = Object.hasOwn(record(payload), "income") ? record(payload).income : payload;
    if (income === null) return checkAllocationBudget([...active, candidate]);
    const source = record(income);
    const salary = amount(source.monthlyAmount ?? source.monthlyAmountKobo);
    if (salary === undefined || !Number.isSafeInteger(salary) || salary <= 0) throw new Error("Invalid monthly salary");
    return checkAllocationBudget([...active, candidate], salary);
  } catch (problem) {
    if (axios.isAxiosError(problem) && problem.response?.status === 401) return { expired: true };
    return { error: "Couldn’t verify your salary and active split rules. Try again." };
  }
}
