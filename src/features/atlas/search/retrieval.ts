import "server-only";
import { candidates } from "./candidates";
import { plan } from "./plan";
import type { SearchRequest } from "./contracts";

export function discover(input: SearchRequest, trace = false) {
  const index = candidates(input, trace);
  const steps = plan(input, index);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return {
    page: step.value,
    queries: index.count(),
    candidates: index.records.size,
    plans: index.plans,
  };
}
