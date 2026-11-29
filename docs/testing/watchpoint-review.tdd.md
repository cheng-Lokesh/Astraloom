# Formal Run watchpoint review candidate: TDD and evidence record

Date: 2026-10-20. This is a scoped candidate record for the derived
`formal-run-watchpoints-v1` projection and its Result observation UI. It does
not change the fixed nine-stage objective, V2 Core, frozen Run history, or
formal outcome persistence contract.

## Contract boundary

The existing owner-scoped `GET /api/sandbox/runs/[runId]/outcomes` may return
`outcomes.watchpoints`. The service first loads the owner's completed formal
Run, checks the persisted main-path Forecast Lock history and criteria against
the frozen bundle, and revalidates the durable lock. Projection then accepts
only main-path `formal-reality-criteria-v2` targets. It derives from the exact
representative trajectory id and seed, frozen Event ids and rule keys,
one-based ordinal step binding, supporting Claim reference, and ordered frozen
review-group/condition sequence. Labels and timestamp proximity are not
association evidence.

Supported items describe a self resource operation, information request, or
visible relationship response. The strict safe DTO is versioned, lists coverage
limitations, caps watchpoints at 192 and each saved observation receipt's review
items at 384, and distinguishes `available`, `not_recorded`, and `unsupported`.
Missing historical lock/criteria stays unrecorded; frozen v1 criteria is
unsupported. A present malformed or contradictory bundle, lock, criterion,
step, rule, or evidence binding fails closed. No historic Run is rebuilt or
backfilled.

Each review uses one complete saved observation receipt. Null/unfilled values
stay unknown and cannot be borrowed from another receipt. Actual times must be
inside the frozen observation window and no later than receipt time. Visible
response review also requires the exact linked request, actual request-before-
response order, response source, and required scope confirmations. Resource
guard review compares the recorded pre-action balance and action at the same
actual time. Review states are `unknown`, `consistent`, or `needs_review`.
Affected steps are only recorded successors in that same sample's simulated
Event predecessor chain. They do not describe future reality or establish
whole-Cluster scoring, calibrated probability, automatic learning, or causal
effect.

No Outcome POST body, request hash, append RPC, database table, source version,
criteria fingerprint, Run bundle key, or Core transition changes. The earlier
611-era preview is not current watchpoint QA; its preview was stopped and its
listener is closed.

## RED and focused source evidence

- Backend RED checkpoint `723bc87` captured the pre-repair failures.
- The author reported a watchpoint-focused 6-file run with 54 passing tests.
  A later 2-file state run passed 32 tests; this is a separate overlapping
  selection, not a 56-test total.
- Independent review reran the 2-file/32-test selection: 32/32 passed, exit 0
  in 23.19 seconds. Root separately reran the overlapping selection: 32/32,
  exit 0 in 19.21 seconds. These are not additive.
- The prior HTTP/contracts/prewrite selection passed 3 files / 6 tests, exit 0
  in 7.76 seconds. It is a separate regression slice, not whole-project
  acceptance.
- The three new production modules reported statements 92.89%, branches
  89.47%, functions 100%, and lines 99.16%. Author scoped ESLint and TypeScript
  checks exited 0. These figures are limited to the reported modules.

## UI evidence and remaining review

The UI RED checkpoint `8d8ddc2` had three runtime failures: two authentication
retry paths replaced the original idempotency key, and the observation UI was
missing. A later parent-layer RED `9aca269f` reproduced loss of unsaved
observation input when Result loading switched from Run 1 to Run 2 and back to
Run 1. The parent surface keeps the last-ready Workbench mounted but hidden
during a loading/error transition. When another Run becomes ready, the same
outer Workbench receives the new props; its Evidence subtree is keyed by
`runId` and remounts to clear the previous Run's selected Claim/feedback state.
The `OutcomeObservations` subtree separately retains each Run's pending
observation request while switching Run ids. One focused recovery case passed
in 11.19 seconds; it is a subset of the final UI run below, not additional
coverage. The author has not validated the full runtime double-interleaving UI
chain.

The author froze the UI and reported the final focused command:

```text
npx vitest run watchpoints-journey-dom.test.ts outcome-observations.test.ts reality-review-journey-dom.test.ts life-timeline-ui.test.ts --reporter=verbose
```

It passed 4 files / 27 tests, exit 0 in 81.19 seconds. Scoped ESLint over five
paths and TypeScript both exited 0. The UI suite covers multiple targets and
exact representative-step navigation plus receipt review; the author has not
validated the full runtime double-interleaving UI chain or real-account
behavior. The independent watchpoint-UI reviewer also ran the 4-file/27-test
selection: 27/27 passed, exit 0 in 92.91 seconds. During further adversarial
review, it reproduced a separate P2: shape-valid but dangling watchpoint
references could still leave observation saving enabled. The reviewer is
investigating the boundary; the final review conclusion is pending and this
issue is not claimed fixed.

The watchpoint panel shows a safe ordinal Claim reference only when that
Claim's `supportingStepKeys` include the exact bound step; it does not copy the
existing `Claim.statement`. That narrower panel guarantee does not sanitize the
whole Result: the existing projection can still surface a
`trajectory_cluster_v2_<hash>` technical string in a Claim statement. This is
a known Result readability boundary, not a claim that all Result text is free
of internal technical labels.

## Delivery and acceptance boundary

The feature source commit is `3a6dc6138e39c0627c33f667432c135dd7fac818`
(17 paths, `+587/-36`); it has not been pushed. Exact-SHA build session
`38414` passed compilation in 48 seconds, but TypeScript was still running at
this record, so the full build has no final result here. No current
watchpoint-specific production preview or actual API request has been run;
older B3/Profile preview 503/500 responses are unrelated and are not evidence
about this endpoint. The independent UI review has the unresolved P2 described
above. Docker Engine was unavailable, so PostgreSQL, migration/pgTAP, Auth,
RLS, owner isolation, and authenticated-account behavior were not verified.
See [API contract](../API_CONTRACTS.md#track-a-formal-run-watchpoint-review-projection-candidate-2026-10-20),
[data contract](../DATA_CONTRACTS.md#track-a-formal-run-watchpoint-review-projection-candidate-2026-10-20),
and [UI acceptance](../UI_ACCEPTANCE.md#track-a-formal-run-watchpoint-review-candidate-2026-10-20).

## 2026-11-15 dangling-reference repair follow-up

The independent review's 27/27 UI run did not cover every typed-projection
relationship. On the `351e928a0289abca5a278c831b73f64aa9571625` test checkpoint,
the adversarial case set `watchpoints.items[0].targetKey` to the shape-valid but
unmatched `target-999`. The panel raised a local alert, but the parent Result
table could still submit one observation. This was a P2 at that checkpoint.

The focused RED command was:

```text
npx vitest run src/lib/formal-sandbox/outcomes/watchpoint-references.test.ts src/components/formal-sandbox/watchpoints-journey-dom.test.ts -t "typed watchpoint projection references|dangling checkpoint references" --reporter=verbose
```

It exited 1 in 25.96 seconds with 45 failures, 5 passes, and 9 filtered tests.
The failures included 44 typed-reference assertions and the mounted Chrome
regression where one POST was observed instead of zero. The repair worktree then
reran the same selection: 50 passed, 9 filtered, exit 0 in 16.20 seconds. The
Chrome case observed zero POSTs and confirmed the original Result remained
readable. This is narrow regression evidence; the earlier 27-test UI run is a
separate, overlapping slice and the counts are not added.

The repair was committed locally as
`b2534a76c115644aaf3c34fc19668614e48f7c11` (2 paths, `+124/-2`, limited to
`contracts.ts` and the pure reference tests); it has not been pushed. The
author's frozen selection remained 50 passed, 9 filtered, exit 0 in 16.20
seconds. Separate regression runs passed the prior watchpoints and contract
selection (34 tests across 3 files, 33.30 seconds) and the new DOM P2, resource,
cross-Run unknown, and 401/403 cases (5 passed, 5 filtered, 26.36 seconds).
Scoped ESLint on three paths, TypeScript, and diff check exited 0. These are
separate selections; their counts are not summed.

The independent Astra review reran the 50-test selection: 50 passed, 9
filtered, exit 0 in 11.59 seconds. That review is still checking recovery and
valid legacy compatibility boundaries; it has not issued a final READY
conclusion. An exact-SHA clean build for `b2534a76c115644aaf3c34fc19668614e48f7c11`
was running in session `34915` at this record. The existing
`output/playwright/watchpoint-review/production-qa.mjs` passed `node --check`,
which validates script syntax only. The intended preview port 52340 had no
listener; no page QA was run against it.

The earlier build for feature commit
`3a6dc6138e39c0627c33f667432c135dd7fac818` did later finish successfully in
exact-SHA build session `38414`: compilation exit 0 in 48 seconds, TypeScript
exit 0 in 86 seconds, and 110 static pages generated in 5.3 seconds. Its
`BUILD_ID` was `aZhlVjxQjRjCpwlSYpTeE`. This predates the public reference
validator repair and is historical baseline evidence, not a build of the repair.

Docker `info` was rechecked on 2026-11-15 and exited 1 because the Linux Engine
pipe was unavailable. PostgreSQL, migration/pgTAP execution, Auth/RLS,
owner-isolation, and real-account behavior remain unverified. The follow-up
changes runtime validation of the public typed DTO references only; it makes no
persisted database schema, Outcome POST/hash/RPC, or V2 Core change. This
watchpoint candidate is not a stage PASS, deployment, or nine-stage acceptance.
