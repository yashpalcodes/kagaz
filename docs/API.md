# API

Express server in `backend/src/api`. Start it with `npm run dev:api` (port 3001, or `PORT`).
Data files are loaded and validated at startup, and the server refuses to start if they are
invalid. Browser calls are allowed from `CORS_ORIGIN` (default `http://localhost:5173`).

No request body is stored or logged, and every response sends `Cache-Control: no-store`.

## Endpoints

| Method | Path              | Purpose                                                              |
| ------ | ----------------- | -------------------------------------------------------------------- |
| GET    | `/health`         | Liveness check                                                       |
| GET    | `/states`         | States with a data pack: code, name, status, languages, scheme count |
| GET    | `/profile-fields` | Field registry (type, label, unit, allowed values) for the wizard    |
| POST   | `/eligibility`    | Eligibility results, reasons and the next questions to ask           |
| POST   | `/plan`           | Eligibility plus the merged, ordered document plan                   |

### POST /eligibility

```json
{ "state": "KA", "profile": { "age": 66, "gender": "female" } }
```

- `state`: state code, case-insensitive
- `profile`: answers so far. Omit a question or send `null` when it is not answered yet.
  Send `{}` for an empty profile.

Response: `eligible`, `possible`, `notEligible` (each scheme with `because` and `needs`),
`replaced` (central schemes replaced by a state version) and `nextQuestions`.

### POST /plan

Same body as `/eligibility`, plus:

- `owned`: document types the family already holds, for example `["aadhaar"]`
- `includePossible`: when true, also plan documents for schemes that are still undecided

Response: everything above plus `conflicts`, `plan` (`steps` with order, wave, issuer,
`servedBy` and `waitsFor`; `alreadyHave`; `byScheme`) and `warnings`.

## Errors

All errors share one shape:

```json
{
  "error": {
    "code": "invalid_request",
    "message": "The request is not valid",
    "details": ["profile.age: expected a number"]
  }
}
```

| Status | Code                | When                                                           |
| ------ | ------------------- | -------------------------------------------------------------- |
| 400    | `invalid_request`   | Unknown field or state, wrong type, out of range, bad property |
| 400    | `invalid_json`      | Body is not valid JSON                                         |
| 413    | `payload_too_large` | Body larger than 100 KB                                        |
| 404    | `not_found`         | Unknown route                                                  |
| 422    | `plan_failed`       | The document plan could not be computed                        |
| 500    | `internal_error`    | Unexpected failure, details are only in the server log         |

Unknown profile fields are rejected on purpose, so a misspelled field never turns into a silently
unanswered question.

## Field text and state names

- `GET /profile-fields` returns each field with its `question`, optional `hint`, answer `options`
  and `integer` flag, in every available language. Clients pick the language and fall back to `en`.
- `GET /states` returns `names` (the state's name in other languages) next to `name`.
- A number that must be whole (`integer`) is rejected with `expected a whole number` when it is not.
- `nextQuestions` lists fields by how many schemes each can settle. Equal counts keep the order in
  which the rules ask for them.

## GET /schemes?state=KA

The schemes that apply in a state (a state version replaces its central parent), with everything
needed to describe them:

| Field                              | Content                                                              |
| ---------------------------------- | -------------------------------------------------------------------- |
| `id`, `level`, `state`, `category` | Identity. `state` is null for central schemes                        |
| `name`, `benefit`                  | English name and benefit (an overlay inherits its parent's)          |
| `text`                             | `summary`, `caveat` and translated `name` and `benefit` per language |
| `sourceUrl`, `lastVerified`        | Where the rule was checked and when                                  |
| `applyPortal`, `nodalAgency`       | Where to apply and who runs it, when known                           |
| `replaces`                         | The central scheme this one replaces                                 |

## Reasons

Every scheme in an eligibility response carries `reasons`: the conditions behind its result as
`{ field, op, expected, actual }`. `because` holds the same conditions as English sentences. Clients
that translate use `reasons` with the field and option text from `GET /profile-fields`.

## GET /documents?state=KA

Every document that can be obtained in a state, with what a client needs to describe it:
`type`, `name`, `description`, `text` (translated name and description per language), `issuer`,
`issuerText` (the issuer's name per language), `portalUrl`, `validityMonths`, `verified` (the
details were checked against a source) and `source` (`central` default or `state` variant).
