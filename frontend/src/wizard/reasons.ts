import type { FieldDef, Op, Reason } from "../api/types";
import { formatAnswer, type FormatContext } from "./text";

/** Wraps an already formatted value in the wording of an operator, in the interface language. */
export type Phrase = (op: Op, value: string) => string;

/** What a condition requires, for example "at least 60 years" or "one of: SC, ST". */
export function describeRequirement(
  op: Op,
  expected: Reason["expected"],
  field: FieldDef,
  ctx: FormatContext,
  phrase: Phrase,
): string {
  const values = Array.isArray(expected) ? expected : [expected];
  return phrase(op, values.map((v) => formatAnswer(field, v, ctx)).join(", "));
}
