export const MODULE_NAME = "rules";

export * from "./types";
export { loadProfileFields } from "./fields";
export { validateRule, MAX_RULE_DEPTH } from "./validate";
export { resolveRule, RuleError, MAX_EXTENDS_DEPTH } from "./resolve";
export { validateSchemeRules } from "./validateSchemes";
export { evaluateRule } from "./evaluate";
export type { Tri, Profile, ProfileValue } from "./evaluate";
export { explainRule } from "./explain";
export type { Reason, RuleExplanation } from "./explain";
export { describeReason, describeCondition, formatValue } from "./describe";
export { validateProfileFields, missingTranslations, TEXT_LANGUAGES } from "./fields";
