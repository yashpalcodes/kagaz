# Document planner

The planner turns the schemes a family is eligible for into an ordered list of documents to
obtain. It works on a **document graph** built for one state.

## Document graph (backend/src/planner)

- One node per document type, using the variant that applies in the state: the state's variant
  when it has one, otherwise the central default.
- Each node lists `prerequisites` as AND-of-OR groups. Every group must be satisfied, and a
  group is satisfied by any one of its documents.
- `buildDocumentGraph(pack, stateCode)` rejects a missing state pack, a prerequisite with no
  variant in the state, and any circular prerequisite.

This is an AND/OR graph and not a plain DAG, because many documents accept alternatives
(for example "ration card or residence certificate"). Ordering is done on Day 11, after a path
is chosen.

## Analysis helpers

| Function       | Purpose                                                                              |
| -------------- | ------------------------------------------------------------------------------------ |
| `findCycle`    | One cycle as a path such as `a -> b -> a`, or null                                   |
| `closure`      | Every document a set of documents may depend on, through any alternative             |
| `unobtainable` | Documents that can never be obtained (a loop with no way out, a missing requirement) |
| `renderTree`   | Text dependency tree for one document                                                |

Any cycle is rejected when building a graph, including one that has an alternative way out,
because a loop in the data is almost always a modelling mistake. `unobtainable` is kept as a
separate check that tells apart a harmless-looking loop from one that blocks a document.

## Try it

```bash
npm run plan:tree -- KA income_certificate
```

## Planning (backend/src/planner/plan.ts)

`planDocuments(graph, requirements, owned)` turns requirements into an ordered plan.

- `requirements` is a list of AND-of-OR groups, the same shape as a scheme's `documents`.
- `owned` lists document types the family already holds.

### Choosing documents

The planner searches the alternatives and keeps the set with the fewest documents to obtain.
One document can serve several groups, so shared documents count once. A group is satisfied
for free when the family owns any member, and an owned document's own prerequisites are never
needed. Equal-cost sets resolve to the alternative listed first in the data, so the result is
deterministic. The search stops with an error after 200,000 explored options.

### Ordering

Chosen documents are sorted into **waves**. A document's wave is one more than the highest wave
among the plan members it waits for. Wave 1 can start now, and documents in the same wave can
be pursued in parallel. A document waits only for plan members in groups the family cannot
already satisfy.

### Output

```text
steps:       order, wave, type, name, issuer, portalUrl, validityMonths, verified, source, waitsFor
alreadyHave: owned documents that the plan relies on
```

### Try it

```bash
npm run plan:docs -- KA income_certificate
npm run plan:docs -- KA income_certificate --have aadhaar
```

## Merging plans across schemes (backend/src/planner/merge.ts)

`mergePlans(graph, schemes, owned)` plans the documents of several schemes together, so a
document that many schemes need is obtained once. Each step carries `servedBy`: the schemes that
need that document directly or through a prerequisite. `byScheme` gives the reverse view.

## Recommendation (backend/src/eligibility/recommend.ts)

`recommend(schemes, profile, state, fields, graph, options)` is the single call the API makes.

| Field           | Content                                                                          |
| --------------- | -------------------------------------------------------------------------------- |
| `eligible`      | Schemes that pass, each with the conditions that were met                        |
| `possible`      | Schemes that are still unknown, with the fields that would settle them           |
| `notEligible`   | Schemes that fail, each with the conditions that were not met                    |
| `replaced`      | Central schemes replaced by a state version for this state                       |
| `conflicts`     | Pairs of planned schemes whose benefits cannot be combined                       |
| `plan`          | Merged document plan: ordered steps, waves, `servedBy`, documents already held   |
| `nextQuestions` | Unanswered fields ranked by how many schemes they can settle                     |
| `warnings`      | Plain-language notes: conflicts, unverified document details, unanswered schemes |

The plan covers eligible schemes. `includePossible` adds the schemes that are still unknown.
Documents in `owned` are treated as already obtained.

```bash
npm run recommend -- KA samples/lakshmi.json
npm run recommend -- KA samples/lakshmi.json --have aadhaar --possible
```
