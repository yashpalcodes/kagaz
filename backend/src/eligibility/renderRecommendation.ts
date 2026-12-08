import type { Recommendation } from "./recommend";

/** Plain-text version of a recommendation, for the CLI and for debugging. */
export function renderRecommendation(rec: Recommendation): string {
  const lines: string[] = [];

  lines.push(`Qualifies for (${rec.eligible.length}):`);
  for (const e of rec.eligible) lines.push(`  - ${e.name}`);

  if (rec.possible.length > 0) {
    lines.push("", `May qualify, needs more answers (${rec.possible.length}):`);
    for (const e of rec.possible) lines.push(`  - ${e.name} (needs: ${e.needs.join(", ")})`);
  }
  if (rec.notEligible.length > 0) {
    lines.push("", `Does not qualify (${rec.notEligible.length}):`);
    for (const e of rec.notEligible) lines.push(`  - ${e.name}: ${e.because.join("; ")}`);
  }
  if (rec.replaced.length > 0) {
    lines.push("", "State versions replace central schemes:");
    for (const r of rec.replaced) lines.push(`  - ${r.central} -> ${r.by}`);
  }

  if (rec.plan.alreadyHave.length > 0) {
    lines.push("", `Already have: ${rec.plan.alreadyHave.map((d) => d.name).join(", ")}`);
  }
  lines.push("", "Documents, in order:");
  if (rec.plan.steps.length === 0) lines.push("  Nothing to obtain.");
  for (const s of rec.plan.steps) {
    const serves = s.servedBy.map((id) => rec.schemeNames[id] ?? id).join(", ");
    lines.push(`  ${s.order}. ${s.name} [wave ${s.wave}] - for: ${serves}`);
  }

  if (rec.warnings.length > 0) {
    lines.push("", "Notes:");
    for (const w of rec.warnings) lines.push(`  - ${w}`);
  }
  return lines.join("\n");
}
