# Eligibility rule DSL

Rules are JSON. A rule is a condition on one profile field, or a group of rules.
Profile fields are declared in `data/profile_fields.json`, and every rule is checked against it.

## Rule forms

| Form                                           | Meaning                      |
| ---------------------------------------------- | ---------------------------- |
| `{ "field": "age", "op": "gte", "value": 60 }` | One condition                |
| `{ "all": [rule, ...] }`                       | Every rule must hold (AND)   |
| `{ "any": [rule, ...] }`                       | At least one rule holds (OR) |
| `{ "not": rule }`                              | The rule must not hold       |

Groups need at least one entry. Nesting is limited to 6 levels.

## Operators

| Operator                 | Value          | Allowed on            |
| ------------------------ | -------------- | --------------------- |
| `eq`, `neq`              | single value   | number, boolean, enum |
| `lt`, `lte`, `gt`, `gte` | number         | number                |
| `in`, `not_in`           | non-empty list | number, enum          |

## Field types

- `number`: optional `min`, `max`, `unit`
- `boolean`
- `enum`: closed list in `values`; rule values must come from it

## Example

```json
{
  "all": [
    { "field": "age", "op": "gte", "value": 60 },
    { "field": "annual_family_income", "op": "lt", "value": 120000 },
    { "not": { "field": "occupation", "op": "eq", "value": "salaried" } }
  ]
}
```

## Central scheme with state overlay

A state scheme names its central parent in `extends` and describes only the difference
in `overrides`. It never carries its own `rule`.

```json
{
  "id": "KA.example_pension",
  "extends": "central.example_pension",
  "overrides": {
    "rule_mode": "and",
    "rule": { "field": "annual_family_income", "op": "lt", "value": 120000 }
  }
}
```

| `rule_mode`    | Effective rule                                              |
| -------------- | ----------------------------------------------------------- |
| `and`          | Parent rule AND the override rule (flattened when possible) |
| `replace`      | The override rule alone                                     |
| (no overrides) | The parent rule unchanged                                   |

Constraints enforced by the validator:

- A scheme without `extends` must have a `rule` and no `overrides`.
- A scheme with `extends` must not have a `rule`.
- The parent must exist. Chains are at most 3 schemes long and cannot be circular.

## Evaluation (engine, Week 2)

Each condition evaluates to one of three results: `pass`, `fail` or `unknown`. A missing profile
value is `unknown`, so an incomplete profile never produces a false "not eligible".
Group results combine with three-valued logic: `all` fails if any child fails, `any` passes if
any child passes, otherwise unknown propagates.

## Code

- `backend/src/rules/schema.ts`: JSON Schema for rule structure
- `backend/src/rules/validate.ts`: field, operator and value checks
- `backend/src/rules/resolve.ts`: overlay resolution
- `backend/src/rules/validateSchemes.ts`: whole-set validation, used by the seed validator

## Evaluator behaviour (backend/src/rules/evaluate.ts)

The profile is a flat object of field values. A field that is missing, `null` or `undefined` is
unanswered. `0` and `false` are real answers.

| Situation                                         | Result           |
| ------------------------------------------------- | ---------------- |
| Field unanswered                                  | `unknown`        |
| Value of the wrong kind (text for a number, etc.) | `unknown`        |
| Number is NaN or infinite                         | `unknown`        |
| Otherwise                                         | `pass` or `fail` |

Groups combine results:

| Group | pass               | fail              | unknown                 |
| ----- | ------------------ | ----------------- | ----------------------- |
| `all` | every child passes | any child fails   | none fail, some unknown |
| `any` | any child passes   | every child fails | none pass, some unknown |
| `not` | child fails        | child passes      | child unknown           |

A single failed condition inside `all` settles the result even if other answers are missing,
because no later answer can change it.

## Scheme-level evaluation (backend/src/eligibility)

- Overlays are resolved before evaluation (`resolveRule`).
- A state scheme that `extends` a central scheme replaces that central scheme for its state.
  A user in Karnataka sees `KA.ignoaps` and not `central.ignoaps`. A user in a state without an
  overlay sees the central scheme.

## Explanations (backend/src/rules/explain.ts)

`explainRule` returns the result plus the reasons behind it:

| Result    | `reasons`                    | `needs`                                 |
| --------- | ---------------------------- | --------------------------------------- |
| `pass`    | conditions that were met     | empty                                   |
| `fail`    | conditions that were not met | empty                                   |
| `unknown` | empty                        | fields that can still settle the result |

A reason is `{ field, op, expected, actual }` and carries no text, so any language can render
it. Under `not` the operator is flipped, so a failed `not(age >= 60)` is reported as
`age lt 60`.

`needs` skips groups that are already settled. An `all` that has a failed condition needs no
further answers. An `any` that has a passing condition needs none either.

`describeReason` produces the English sentence, for example
`Annual family income should be at most ₹1,20,000, but it is ₹1,50,000`.

## Next questions (backend/src/eligibility/explainSchemes.ts)

`nextQuestions` collects the `needs` of every applicable scheme and orders the fields by how
many schemes each one can still settle. The intake wizard uses this to ask the most useful
question first and to skip fields that no remaining scheme needs.
