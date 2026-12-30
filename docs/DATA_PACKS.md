# Data packs

All scheme and document data is plain YAML under `data/`. No code change is needed to add or
edit data. `npm run data:validate` checks every file, and CI runs it on every push.

## Layout

```text
data/
├── profile_fields.json
├── document_types.yaml
├── central/
│   ├── document_variants/
│   └── schemes/
└── states/
    └── <CODE>/
        ├── state.yaml
        ├── document_variants/
        └── schemes/
```

## Document variants

```yaml
variants:
  - type: income_certificate
    issuer: Revenue Department (Tahsildar), Karnataka
    portal_url: https://nadakacheri.karnataka.gov.in
    validity_months: 36 # optional
    source_url: https://... # official page that confirms the details
    last_verified: 2026-11-23 # needs source_url
    prerequisites:
      - [aadhaar] # must have
      - [ration_card, residence_certificate] # must have any one of these
```

- Outer list is AND, inner list is OR.
- A state variant replaces the central variant of the same type for that state.
- Every prerequisite must resolve to a variant in the same scope (state or central).
- Circular prerequisites are rejected.

## Verification

A variant without `source_url` and `last_verified` is treated as **not yet verified**. It still
works in plans, and the UI will show it as unverified. Add both fields only after checking the
details against the issuing office or its official portal.

## Adding a state

1. Create `data/states/<CODE>/state.yaml`.
2. Add variants only for documents that differ from the central default.
3. Run `npm run data:validate`.

## Schemes

Scheme files live in `data/central/schemes/*.yaml` and `data/states/<CODE>/schemes/*.yaml`.

```yaml
schemes:
  - id: central.pm_kisan # central.<name> or <STATE>.<name>
    name: PM-KISAN Samman Nidhi
    level: central # central | state
    category: agriculture
    description: Plain-language summary, including what the rule does not cover.
    benefit_summary: ₹6,000 per year
    nodal_agency: Ministry of Agriculture and Farmers Welfare
    apply_portal: https://pmkisan.gov.in
    source_url: https://... # official page the rule was checked against
    last_verified: "2026-11-28" # required
    rule: # see docs/RULE_DSL.md
      all:
        - { field: owns_agricultural_land, op: eq, value: true }
    documents: # outer = AND, inner = OR
      - [aadhaar]
      - [bank_account]
```

- `source_url` and `last_verified` are required for every scheme, because eligibility rules are
  the part users act on.
- A state scheme sets `state`, lives in its own state folder, and can use `extends` and
  `overrides` instead of `rule` (see `docs/RULE_DSL.md`).
- Rules may only use fields from `data/profile_fields.json`.
- Exclusions that cannot be expressed with profile fields are described in `description` and
  left out of the rule. The UI treats a match as "likely eligible, verify at the office".

## State schemes and overlays

A state scheme lives in `data/states/<CODE>/schemes/*.yaml`, sets `level: state` and
`state: <CODE>`, and uses the id prefix `<CODE>.`.

- A new state benefit has its own `rule`.
- A state version of a central scheme sets `extends` and `overrides` and has no `rule`
  (semantics in `docs/RULE_DSL.md`).
- If a state scheme with `extends` has no `documents`, it inherits the parent's list.
  When the state rule needs more paperwork (for example an income certificate for an income
  ceiling), it lists its own `documents`.

## Coverage rule

For every state pack, each document group needed by a central scheme or by that state's own
schemes must have at least one document type that resolves to a variant (central default or
state variant). A new state must therefore define variants such as `ration_card` and
`land_record` before CI passes. This is what keeps plans from pointing at documents that do not
exist in that state.

## Exclusions

A scheme may list benefits that cannot be combined with it:

```yaml
excludes: [central.other_scheme]
```

- Exclusions are treated as symmetric. Listing the pair on one side is enough.
- A central scheme may exclude only central schemes. A state scheme may exclude central schemes
  and schemes of its own state.
- If a state overlay replaces the excluded central scheme, the exclusion applies to the overlay.
- Add an exclusion only when the scheme's official source states it. No exclusions are seeded
  yet because none of the current sources confirms one.

## Profile fields and their text

`data/profile_fields.json` lists the questions the wizard can ask. Each field carries the text the
person sees, so the frontend contains no question wording:

```json
{
  "id": "area_type",
  "type": "enum",
  "label": "Area",
  "values": ["rural", "urban"],
  "question": { "en": "Do you live in a village or in a city?", "kn": "...", "hi": "..." },
  "hint": { "en": "Optional help shown under the question" },
  "options": { "rural": { "en": "Village (rural area)", "kn": "...", "hi": "..." } }
}
```

- `question` is required. Enum fields need an `options` entry for every value.
- `en` is required everywhere. `kn` and `hi` are optional, and the app falls back to English.
- `integer: true` on a number field means whole numbers only. The wizard and the API both enforce it.
- `npm run data:report` lists any text that still lacks a translation.

State names can be given in other languages in `state.yaml`:

```yaml
names:
  kn: ಕರ್ನಾಟಕ
  hi: कर्नाटक
```

## Scheme text

The long `description` of a scheme is the reference record. What a person reads in the app is in
`scheme_text/*.yaml`, next to the `schemes/` folder of the same scope
(`data/central/scheme_text`, `data/states/<CODE>/scheme_text`):

```yaml
text:
  central.pm_kisan:
    en:
      summary: Yearly income support for farmer families who own farm land.
      caveat: Some exclusions are checked at registration.
    kn:
      name: ...
      summary: ...
      benefit: ...
      caveat: ...
```

- Every scheme needs `en.summary`. English `name` and `benefit` come from the scheme record
  (`name`, `benefit_summary`), so the English block only has `summary` and `caveat`.
- Other languages can give `name`, `summary`, `benefit` and `caveat`. Anything missing falls back
  to English. `npm run data:report` lists what is still untranslated.
- Use the `caveat` for what a person must know that the rule cannot express: conditions checked
  at the office, groups that also qualify, amounts that vary by state.
- Text for a scheme id that does not exist in the same folder is an error.

## Document text

Document names and issuers are shown to people, so they are translated in the data:

```yaml
# data/document_types.yaml
- id: income_certificate
  name: Income certificate
  description: Certified annual family income
  text:
    kn: { name: "...", description: "..." }
    hi: { name: "...", description: "..." }

# data/states/KA/document_variants/*.yaml
- type: income_certificate
  issuer: Revenue Department (Tahsildar), Karnataka
  issuer_text:
    kn: "..."
    hi: "..."
```

English comes from `name`, `description` and `issuer`. Other languages are optional and fall back to
English, and `npm run data:report` lists what is missing. Portal links are not translated.
