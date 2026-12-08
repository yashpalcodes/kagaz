# Changelog

## v0.1.0

Eligibility engine, document planner and API.

- Three-valued rule evaluator with explanations and next-question ranking
- Document graph with AND/OR prerequisites, cycle and obtainability checks
- Planner: cheapest path, owned documents, wave ordering, merged plans across schemes
- Scheme exclusions and conflict detection
- Express API: `/eligibility`, `/plan`, `/states`, `/profile-fields`
- Coverage report in CI

## v0.0.1

Foundation.

- PostgreSQL schema, migrations and idempotent seed loader
- Rule language with validation and central-to-state overlays
- Document dependency data with per-state variants
- 9 central and 4 Karnataka schemes with sources and verification dates
- Data freshness report and status page
