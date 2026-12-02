import type { ProfileValue } from "./evaluate";
import type { Reason } from "./explain";
import type { FieldDef, Op } from "./types";

/** Formats a profile or rule value for display, using the field's unit when it has one. */
export function formatValue(value: ProfileValue, field?: FieldDef): string {
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "number") {
    const n = value.toLocaleString("en-IN");
    if (field?.unit === "INR") return `₹${n}`;
    if (field?.unit === "%") return `${n}%`;
    return field?.unit ? `${n} ${field.unit}` : n;
  }
  return value.replace(/_/g, " ");
}

const PHRASES: Record<Op, string> = {
  eq: "",
  neq: "not ",
  lt: "below ",
  lte: "at most ",
  gt: "above ",
  gte: "at least ",
  in: "one of ",
  not_in: "none of ",
};

/** The requirement of a condition, for example "at least 60 years". */
export function describeCondition(op: Op, expected: Reason["expected"], field?: FieldDef): string {
  const values = Array.isArray(expected) ? expected : [expected];
  return `${PHRASES[op]}${values.map((v) => formatValue(v, field)).join(", ")}`;
}

/** English sentence for a reason. Language-neutral reasons stay available for translated UIs. */
export function describeReason(
  reason: Reason,
  fields: ReadonlyMap<string, FieldDef>,
  mode: "met" | "unmet",
): string {
  const field = fields.get(reason.field);
  const label = field?.label ?? reason.field;
  const need = describeCondition(reason.op, reason.expected, field);
  const actual = formatValue(reason.actual, field);
  return mode === "unmet"
    ? `${label} should be ${need}, but it is ${actual}`
    : `${label} is ${actual} (needs ${need})`;
}
