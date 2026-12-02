export const MODULE_NAME = "rules";

export * from "./types";
export { loadProfileFields } from "./fields";
export { validateRule, MAX_RULE_DEPTH } from "./validate";
export { resolveRule, RuleError, MAX_EXTENDS_DEPTH } from "./resolve";
export { validateSchemeRules } from "./validateSchemes";
export { evaluateRule } from "./evaluate";
export type { Tri, Profile, ProfileValue } from "./evaluate";
