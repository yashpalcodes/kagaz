# Kagaz

[![CI](https://github.com/yashpalcodes/kagaz/actions/workflows/ci.yml/badge.svg)](https://github.com/yashpalcodes/kagaz/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Kagaz** helps families find which central and state government schemes they qualify for, tells them which documents to obtain first (and in what order), and will guide them through filling the forms by voice in their own language.

> Status: the eligibility engine, document planner and API are complete (v0.1.0). The React PWA, Kannada/Hindi interface, voice intake and form filling are in progress.

## The problem

Portals check eligibility but do not model **document dependency chains**. A certificate often needs another certificate first, so first-time applicants make repeated trips to offices. Kagaz turns "what do I qualify for?" into "do this first, then this".

## What works today

- Rule-based eligibility engine with a JSON rule language and central-to-state overlays
- Three-valued evaluation (`pass`, `fail`, `unknown`), so a missing answer is never reported as "not eligible"
- Plain-English reasons for every result, and a ranked list of the next questions worth asking
- Document dependency graph with AND/OR prerequisites, per-state variants and cycle detection
- Planner that picks the cheapest path, uses documents the family already holds, and orders the result into waves ("start these today, these after")
- Merged plan across schemes, so a shared document is obtained once and shows which schemes need it
- REST API with strict validation: `/eligibility`, `/plan`, `/states`, `/profile-fields`
- 13 schemes with source URLs and verification dates (9 central, 4 Karnataka), checked by CI

## Planned

- React PWA with a step-by-step wizard, checklist and shareable plan
- Kannada, Hindi and English interface
- Voice-guided intake and form filling with printable PDF output
- Document expiry reminders
- Rajasthan data pack, added with data files only

## How it works

```mermaid
flowchart TD
    Family["Family profile (stays in the browser)"] --> API["Express API"]
    API --> Check["Profile validation"]
    Check --> Eval["Rule evaluator: pass / fail / unknown"]
    Eval --> Explain["Reasons and next questions"]
    Eval --> Plan["Document planner: AND/OR graph, cheapest path, waves"]
    Explain --> Rec["Recommendation"]
    Plan --> Rec
    Data[("data/ YAML and JSON")] --> Load["Loader and validators"]
    Load --> API
    Load --> DB[("PostgreSQL seed")]
```

## Design decisions

- **AND/OR graph, not a plain DAG.** Many documents accept alternatives ("ration card or residence certificate"). The planner searches the alternatives for the smallest set of documents to obtain, then sorts that set into an order.
- **Three-valued logic.** An unanswered question gives `unknown`. A failed condition inside an `all` still settles the result, so the wizard never asks questions that cannot change the outcome.
- **Overlays instead of copies.** A state scheme extends a central one and states only the difference. A state version replaces its central parent for that state.
- **Data, not code, per state.** States are folders of YAML. CI checks that every document a scheme needs can be obtained in every state pack.
- **Provenance on every record.** Each scheme has a `source_url` and `last_verified`, and a freshness report flags stale ones ([docs/DATA_STATUS.md](docs/DATA_STATUS.md)).
- **Privacy by design.** The server stores no profile data. Requests are not logged, responses are never cached, and unknown fields are rejected.
- **No graph database.** A few hundred nodes fit comfortably in memory, so Postgres plus an in-memory graph is enough.

## Data coverage

Scheme and document data lives in `data/` as plain YAML and is checked by CI on every push.

- **Central schemes** across agriculture, health, pensions, housing, energy, women and child welfare, savings and banking
- **Karnataka** state schemes, including a state overlay on a central pension rule
- **Rajasthan** is planned for Week 6 and will be added with data files only

Current counts and freshness are in [docs/DATA_STATUS.md](docs/DATA_STATUS.md).

## Try the API

Start the API:

```bash
npm run dev:api
```

Example request:

```bash
curl -s -X POST http://localhost:3001/plan \
  -H "Content-Type: application/json" \
  -d '{"state":"KA","profile":{"age":66,"gender":"female","is_bpl_household":true},"owned":["aadhaar"]}'
```

Endpoints and the error format are described in [docs/API.md](docs/API.md).

## Repository layout

```text
kagaz/
├── frontend/                 # React PWA
├── backend/
│   ├── src/
│   │   ├── api/              # Express API and request validation
│   │   ├── rules/            # Rule language, evaluator and explanations
│   │   ├── planner/          # Document graph and planner
│   │   ├── eligibility/      # Scheme evaluation and recommendations
│   │   ├── data/             # Data loading and validation
│   │   └── db/               # Migration runner and seed loader
│   ├── migrations/           # SQL migrations
│   └── speech/               # Speech service
├── data/                     # Central and per-state data packs
└── docs/                     # Design documents and specifications
```

## Getting started

Requires Node.js 20+ and Docker.

```bash
git clone https://github.com/yashpalcodes/kagaz.git
cd kagaz
npm install
npm run db:up
npm run db:seed
npm test
```

## Commands

| Command                                        | What it does                                         |
| ---------------------------------------------- | ---------------------------------------------------- |
| `npm run dev:api`                              | Start the API with reload on port 3001               |
| `npm test`                                     | Run all tests                                        |
| `npm run test:coverage`                        | Run tests with a coverage report                     |
| `npm run lint` / `npm run typecheck`           | Lint and type-check                                  |
| `npm run db:up` / `npm run db:down`            | Start or stop Postgres in Docker                     |
| `npm run db:migrate` / `npm run db:seed`       | Apply migrations / load the data files into Postgres |
| `npm run data:validate`                        | Validate every data file                             |
| `npm run data:report`                          | Check how fresh each scheme's verification is        |
| `npm run recommend -- KA samples/lakshmi.json` | Full recommendation for a sample profile             |
| `npm run plan:docs -- KA income_certificate`   | Document plan for one document                       |
| `npm run plan:tree -- KA income_certificate`   | Dependency tree for one document                     |

## Roadmap

| Version | Focus                                 | Status  |
| ------- | ------------------------------------- | ------- |
| v0.0.1  | Data model, rule language, seed data  | Done    |
| v0.1.0  | Rule engine, document planner, API    | Done    |
| v0.2.0  | React PWA with multilingual UI        | Next    |
| v0.3.0  | Voice-guided intake                   | Planned |
| v0.4.0  | Template-based form filling, PDF      | Planned |
| v1.0.0  | Polish, accessibility, Rajasthan pack | Planned |

## Disclaimer

Scheme rules change. Kagaz shows the source and last-verified date for every rule, but always verify with the issuing office before applying. Results are a screening, not a decision.

## Author

Yashpal Singh ([@yashpalcodes](https://github.com/yashpalcodes))

## License

MIT
