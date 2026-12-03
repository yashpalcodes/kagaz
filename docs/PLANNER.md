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
