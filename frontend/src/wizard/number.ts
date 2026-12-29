import type { FieldDef } from "../api/types";

export type NumberError = "required" | "number" | "whole" | "min" | "max";

export type NumberResult = { ok: true; value: number } | { ok: false; error: NumberError };

/** Reads a typed number. Commas are allowed, so 1,20,000 works. */
export function parseNumber(
  text: string,
  field: Pick<FieldDef, "min" | "max" | "integer">,
): NumberResult {
  const cleaned = text.trim().replace(/,/g, "");
  if (cleaned === "") return { ok: false, error: "required" };
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return { ok: false, error: "number" };

  const value = Number(cleaned);
  if (field.integer && !Number.isInteger(value)) return { ok: false, error: "whole" };
  if (field.min !== undefined && value < field.min) return { ok: false, error: "min" };
  if (field.max !== undefined && value > field.max) return { ok: false, error: "max" };
  return { ok: true, value };
}
