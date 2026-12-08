import type { DocumentPlan } from "./plan";

/** Plain-text version of a plan, for the CLI and for debugging. */
export function renderPlan(plan: DocumentPlan): string {
  const lines: string[] = [];
  if (plan.alreadyHave.length > 0) {
    lines.push(`Already have: ${plan.alreadyHave.map((d) => d.name).join(", ")}`);
  }
  if (plan.steps.length === 0) {
    lines.push("Nothing to obtain.");
    return lines.join("\n");
  }
  const names = new Map(plan.steps.map((s) => [s.type, s.name] as const));
  for (const step of plan.steps) {
    const after =
      step.waitsFor.length > 0
        ? ` (after: ${step.waitsFor.map((t) => names.get(t)).join(", ")})`
        : "";
    lines.push(`${step.order}. ${step.name} - ${step.issuer}${after}`);
  }
  return lines.join("\n");
}
