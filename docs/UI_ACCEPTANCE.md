# Project Astraloom UI Acceptance

This file defines product and UX acceptance rules for Astraloom screens.

## Global UI Rule

The first impression must be a scenario sandbox, not a chatbot, not a fortune report, and not a marketing landing page.

## Required MVP Screens

## Formal Product Routes

Primary product navigation must use the formal route family:

- `/`
- `/login`
- `/app/dashboard`
- `/app/new/scene`
- `/app/new/life-climate`
- `/app/new/intake`
- `/app/new/people`
- `/app/new/agents`
- `/app/new/graph`
- `/app/simulation/running`
- `/app/simulation/result`
- `/app/archive`
- `/app/settings`
- `/app/support`
- `/app/billing`
- `/app/admin`

Compatibility routes may remain for older links, but they must not be used as
primary navigation:

- `/people`
- `/agents`
- `/runs`
- `/reports`

Simple Mode may be used as a primary low-friction entry route while the advanced
route family remains available:

- `/app/simple`

Simple Mode must ask only for basic destiny/birth context, one free-form current
question description, a time window, and consent/safety acknowledgement. It must
derive people, situation structure, agent profiles, graph, events, claims, and
evidence from that input instead of reintroducing a long questionnaire.

The accepted main-flow path is:

`/app/dashboard -> /app/new/scene -> /app/new/intake -> /app/new/people -> /app/new/agents -> /app/new/graph -> /app/simulation/running -> /app/simulation/result`

### Dashboard

Must show:

- New simulation entry.
- Recent simulation snapshot.
- Low-cost daily sandbox weather only when enough cached data exists.
- Support/settings access.

Must not show:

- Fate predictions.
- Fear-based payment hooks.
- Chat-first interface as the main product surface.

### My Sandbox dashboard (M2.0 candidate)

The authenticated dashboard is a calm personal life ledger, not an Observatory,
marketing Hero, or generic card grid. It orients the person, shows the current
server-backed chain, then provides one next action.

Must show, from the account API only:

- `My Sandbox / 我的沙盘` and a clear personal digital-life framing.
- Submitted Seed/Reality readiness, confirmed People count, immutable Agent
  count, Graph lock and edge count, running state, latest completed Run,
  bounded History, recent Feedback presence, and exactly one next action.
- Explicit `尚未建模` labels for life climate, resources, constraints, next
  change, and any Reality detail without an authoritative database field.
- A Reality Profile ledger that visibly separates `事实`, `假设`, and `未知项`.
- People are labeled by their stored role (`本人`, `平行自我`, or `关键人物`);
  relationship endpoints use member display labels, never internal ordinal keys.

- Authenticated users can open `/app/reality-profile` from My Sandbox, review
  life climate, resources, and constraints individually, and add or remove
  entries for goals, values, life themes, pressures, and external variables.
  Each entry is independently labeled as fact, assumption, or explicitly
  unknown. All five new dimensions begin unknown and are never inferred without
  user input. Saving keeps recoverable error and conflict feedback. My Sandbox
  names these dimensions, shows their fact/assumption/unknown counts, explains
  their role in completing the digital-life model, and links to the editor.
  The page must not show raw scenario text, evidence URLs,
  IDs, trace data, or diagnostic/deterministic wording.
  Facts must name their safe account-backed basis; absent persisted assumptions
  stay empty rather than being inferred. A World State panel may show only the
  current formal-chain stage and allowlisted Change Node labels with a safe
  evidence summary. It must not render event/trace/evidence identifiers,
  raw scenario text, or internal keys.
- Loading, anonymous, empty, partial, running, completed, and error states.
  Error state must not retain or invent a previous local projection.

Must not show:

- `ONLINE`, `LIVE`, `READY`, static recent cases, fake percentages, simulated
  account status, Career nodes, or a claim that a digital self already exists.
- Raw IDs, raw scenario text, email, credentials, local repository data, or a
  localStorage fallback.

Primary navigation must make My Sandbox, Start, People, Graph, Running, and
History reachable on desktop and mobile. Result is reached from a specific
Running or History link, never as a no-Run-id primary destination. Every
interactive target is at least 40px, has visible keyboard focus, uses
`active:scale-95`, and respects reduced motion by limiting interaction motion to
transform and opacity.

People, Agents, and Graph are also direct account-exploration destinations.
Their no-selector mode shows only the current formal chain and safe summary
labels. People keeps the explicit Start confirmation or supplement path;
Agents distinguishes 本人, 平行自我, and NPC while marking unavailable
confidence or missing-field detail as 尚未建模; Graph is read-only and must
never render internal identifiers or raw evidence references. When no current
Run exists, Running must show an honest empty state; History exposes completed
30 and 90 day server-filtered views and only completed entries link to Result.

### Scene And Question

Must show:

- Track A / Track B selection.
- Scenario or theme selection.
- Time horizon selection.
- Main question or theme domain.
- Forbidden actions / action boundaries.

Must not allow:

- Multiple unrelated domains in one MVP run.
- Deterministic long-life prediction.

### Track B life-climate path candidate

The formal Start page exposes a direct Track B entry alongside Track A. The
`/app/new/life-climate` surface must:

- Read only the authenticated user's current saved Reality Profile and provide
  truthful setup links when the formal Seed or profile is missing.
- Let the user select one theme from the saved long-horizon profile, choose a
  one-, three-, or five-year horizon, and add up to twelve changes within that
  same theme. A field can be changed again at a later stage; unrelated themes
  cannot be mixed in one comparison.
- Render baseline and alternative paths across four relative one-year stages
  or coarse annual three-/five-year stages, then allow a saved comparison to
  be reopened after refresh from this page's server-backed history list.
- Explain that every alternative is conditional on user-authored assumptions.
  Unknown profile items stay explicitly unknown unless the user explicitly
  changes that item in the alternative path; no other domain is inferred.
- Keep Event-to-Claim evidence linkage visible as a product explanation while
  hiding row ids, trace ids, raw Seed text, and internal evidence identifiers.
- State that the comparison is conditional, not a certainty or prediction;
  never present exact dates, probabilities, private third-party facts, or
  invented domain effects.

This candidate is not the complete Track B experience or final product
acceptance.

### Intake

Must feel like structured situation telling.

Must include:

- Natural-language context input.
- Recent events.
- Key people hints.
- Worries and decision options.
- Safety/action boundaries.
- Optional Manual Reality Intake for user-provided materials such as job
  descriptions, chat summaries, company information, policy notes, offer terms,
  agreement summaries, or market notes.

Must not feel like:

- A dry questionnaire.
- A mystic birth-chart form as the main experience.

Manual Reality Intake must not be required. If it is empty, Running and Result
surfaces must clearly state that the run is Local Assumption Mode and no
external reality data was retrieved.

### Key People Confirmation

Must show each candidate with:

- `display_name`
- `relationship_to_user`
- `role_type`
- `confidence`
- `known_evidence`
- `missing_fields`

User may:

- Confirm.
- Delete.
- Rename.
- Merge duplicates.
- Add one short natural-language note.
- Supplement a missing person.

User must not:

- Edit trust, hostility, dependency, attraction, competition, resource control, or any edge weight.

### Agent Confirmation

Must show:

- User core agent.
- Parallel self variants.
- Confirmed NPC agents.
- Source and confidence.
- Missing/low-confidence fields.

Must optimize for:

- "Does this feel like me and the people around me?"

### Relation Graph

Must be a read-only relation ledger, not a CRM-style relationship editor.

Must show:

- User core.
- Parallel selves when available.
- Key NPCs.
- Relation types.
- Confidence.
- Strength ranges.
- Evidence entry points.
- Graph Lock status.
- Strongest pressure edge.
- Largest information gap.
- Most stable support edge.
- Edge Drawer with user-language explanations:
  - `trust` = 信任基础
  - `hostility` = 冲突压力
  - `dependency` = 依赖程度
  - `informationGap` = 信息差
  - `resourceControl` = 资源控制
  - `emotionalDebt` = 情绪债务
- `evidenceRefs` inside a collapsed disclosure area.

Graph Lock rules:

- Draft graph may be saved locally before simulation.
- Locked graph state must persist with the relation graph draft.
- After locking, the graph page must not provide controls to modify people or relation edges.
- Users may only return to People to supplement facts, then regenerate the graph from the product flow.
- The same graph components should be reusable in Result Sandbox surfaces.

Must not show:

- Edge-weight sliders.
- Editable relation controls.
- Direct inputs for `trust`, `hostility`, `dependency`, or any relation weight.
- CRM-like relationship management UI.

### Simulation Running

### Digital-life pre-run rules (functional candidate)

The locked current-chain Graph view and explicit saved-Graph view expose a
30/90-day formal Run starter. It loads server-authoritative safe participant,
relationship and resource selectors; the UI must not reconstruct their ordering
from another projection. Loading, missing model, error/reload and pending states
must remain recoverable and hide internal identifiers.

Every user-added rule needs a labelled actor, trigger, typed operation, safe
source summary and unchecked-by-default simulation-assumption confirmation.
30 days has three cycles; 90 days has six. These are simulation cycles, not
precise real event dates. Changing the horizon clears old rules with an explicit
notice. Deleting a prerequisite also removes dependent rules.

Third-party conditional responses must follow a same-path information request
to that participant. They are positive/neutral/negative response assumptions,
never private-intent facts or Graph-weight editing. At most two explicitly
defined variant strategies execute in separate worlds. Sampling trajectories
and strategy branches are labelled separately.

Result shows the frozen digital-life background as facts/assumptions/unknowns,
confirmed action sources/triggers, simulated relationship changes and separate
strategy Event/Claim support. Old Runs without this model remain not recorded.
Result explicitly offers `修订这些假设并另跑`, opening a dedicated branch of Start
with the original server-read rules rather than a blank scenario. Normal Start
still opens scenario preparation. The opaque source selector is navigation only
and never displayed. Cancel returns to the original result with history retained.

The revision view shows original self/NPC/strategy rules, safe participant and
relationship labels, source summaries and separate per-action/per-strategy
confirmation controls, initially unchecked. It permits changes to request cycle
and question, self commitment, visible NPC response hypothesis and the existing
resource's allocation amount, retaining its original amount for comparison.
Allocation must pass the existing finite positive bounded rules schema; resource
identity and original Graph remain fixed. Every edit revokes its confirmation;
editing a prerequisite also revokes dependent action confirmations. Rule changes
clear budget/response authorization. No old budget, symbolic, observation or
request permission is inherited. All required confirmations must be valid before
starting a separate new Run through the existing POST.

Loading, missing legacy rules, source mismatch, incomplete history and read errors
show safe recovery guidance without raw API bodies, UUIDs or trace data. Start
checks the exact current safe model before loading the draft; outdated async
responses cannot replace newer state. In-flight/unknown request recovery preserves
the complete original POST and key and disables edits or source refresh. Browser
synthetic verification at 375px covers draft loading, individual confirmations,
edited request/response/commitment/resource inputs, exact unknown-request replay,
and stale/legacy refusal. This is a model-rule correction functional candidate,
not full Fork, real signed-in DB acceptance or complete nine-stage acceptance.

Model-correction links apply to a later Run. Strategy child claims currently
have no targeted-feedback controls because the baseline feedback writer cannot
address them. These candidates are not final nine-stage product acceptance.

Must show execution stages:

- Freeze graph.
- Build tick queue.
- Run agent interactions.
- Update relation edges.
- Write Event Log.
- Build Claims.
- Prepare report preview.

Must show:

- Tick previews.
- Branch names: `baseline`, `cautious_self`, and `decisive_self`.
- Generated Event Log count.
- Concrete fixes for blocked or not-ready states.

Must not:

- Ask the user to make continuous story choices mid-run.
- Hide failures behind vague loading text.

### Result Sandbox

Must prioritize:

- Graph.
- Time slices.
- Timeline Feed.
- Conclusion cards.
- Evidence chain.
- Paid unlock modules.

Report Engine v1 must show:

- Free preview and paid full-report depth from the same evidence-backed
  `claim_id` set.
- Overall risk in free preview.
- 1-2 summary Claims in free preview.
- Vague timeline and limited evidence count in free preview.
- Unlock CTA that describes evidence and strategy depth only.
- Full Claims in paid view.
- Full EventLog chain in paid view.
- Full involved agents and relation edge deltas in paid view.
- Branch comparison in paid view.
- Strategy options in paid view, with every strategy linked to a `claim_id`.
- Evidence drawer for every visible Claim.

Report Engine v1 must not:

- Show Claims without `evidence_event_ids`.
- Create new Claims during paid unlock.
- Raise confidence during paid unlock.
- Change `riskLevel` during paid unlock.
- Frame paid depth as more certain than the free preview.

Click behavior:

- Clicking a Claim highlights related Agent Profiles, Relation Edges, and Event Logs.
- Clicking an Event returns the graph to the relevant tick snapshot when available.
- Clicking a Relation Edge shows before/after changes and evidence.

### Paid Unlock

Must explain unlock value:

- Specific NPC paths.
- Complete Event Log.
- Relation before/after.
- Parallel-self differences.
- Key variables.
- Strategy guide.

Must not:

- Promise certainty.
- Create fear pressure.
- Claim paid results are more true.
- Bypass safety downgrade.

### Feedback And History

Must allow:

- Claim accuracy feedback.
- Agent mismatch feedback.
- Relation judgment feedback.
- Strategy usefulness feedback.

Current formal Result feedback is available for the actual frozen Claim,
Participant, and Relation items shown in that Run. Strategy usefulness remains
a full-product requirement but must stay unavailable until the persisted
Result contains a real Strategy item; do not create a placeholder or infer
strategy content solely to collect a rating. Existing overall-result feedback
remains available. Target feedback must use accessible controls, safe ordinal
keys, and must not expose database IDs or alter historical Run artifacts.

Must show:

- Stored simulation history.
- Unlock status.
- Feedback status.

## Copy Review Checklist

Before shipping a UI change, check:

- No astrology/fortune-telling identity language.
- No mind-reading language.
- No deterministic fate language.
- No professional advice overreach.
- No fear-based payment prompt.
- No engineering jargon in primary user-facing copy.
- No mojibake or encoding corruption.
- User can see Agent, graph, timeline, evidence, or calibration value.

## Optional symbolic lens candidate

`/app/symbolic-lens` uses existing tokens and five explainable row blocks, not a
new marketing surface. It remains separate from self-recorded Reality climate.
Skip returns to the sandbox without a birth write. Date plus optional civil time
are the only inputs; unknown time is allowed. Storage and calculation consent
start unchecked and are independent. Saved birth inputs never echo back. Details
show actual calculation limits and explicit product-rule basis without claiming
traditional authority, prediction or scientific probability.

A stale lens says it belongs to a prior period and provides an explicit update
button; rendering/GET never silently refreshes it. Withdrawal shows no active lens
and blocks future calculation, without changing old Runs or claiming deletion.
The privacy section states formal birth-source deletion is not yet connected.
Future Run attachment uses a separate default-off explicit consent switch.
Current-period eligibility and authorization are distinct; a stale frame must
be explicitly refreshed and authorized again. The boundary is visible: accepted
(including queued) Runs have started and keep their old frozen frame; switching
off affects only newly accepted keys. Result shows one independent frozen
symbolic section, precision/rule/calculation/reference-period limitations and
explicit empty reasons, never as Reality facts or claim evidence. Legacy static
records are not personal models. Initial-inclination fusion is not claimed
complete. An ambiguous save failure blocks new writes until the user
explicitly reloads current account state; it never automatically changes the key
and resubmits. Real signed-in browser acceptance remains a separate check.

## Outcome independent comparison candidate

Show typed actual observations and per-condition actual times, with unknown
explicitly supported. Historical records show prior frozen values alongside
actual values and safe difference labels. During the open observation window,
the overall comparison stays unknown even when a current difference is known.
Separate self/resource scope checkboxes describe concrete reality, not Core
provenance or hidden NPC intentions. Different resource totals remain saveable.

Whole-cluster scoring is unavailable; independent resource matched/different
states must not be labeled accuracy, calibrated probability or Core backtest.
Mixed NPC typed records remain useful and may independently confirm next-run
visible-response rules. Zero amount is recordable but cannot select a positive
allocation correction. New-run correction selection defaults off. Historical
runs remain frozen; missing historical lock/criteria is plainly not_recorded.
Raw provenance, private UUIDs and birth data must not render or log. Pure logic
and synthetic UI checks do not replace signed-in owner/RLS/DB acceptance.

## Bounded default planning user journey candidate (2026-10-07)

Start separately explains and confirms each selected resource's whole-run budget
per hypothetical path/sample. The independent first-tick hypothesis switch starts
off and is available only with current eligible symbolic source consent. Explicit
rate/action resources are not silently rescaled; they remain governed by the
owner's rules. The 10% cap is a versioned product planning assumption, not a
probability, traditional authority or behavioral conclusion.

Profile/resource/source changes require fresh context and fresh authorization for
a new key. A pending/unknown POST instead preserves its full typed request and key
for recovery; graph prop changes must not erase that receipt or replace its body.
A 409 context rejection clears new planning consent and asks for explicit reload.
No planning permission omits the new request field and retains the old path.

Result shows frozen consent/hypothesis beside neutral and proposed quantity,
selected versus unselected controlled Event and actual amount, with budget and
minimum resource reserve. A hypothesis proposal is not an actual action until a
controlled Event exists. Neither selected-null nor an unselected invented amount
is shown as zero. Main and explicit strategy worlds keep their own trace scope;
no private source/Core identifiers are rendered. Legacy absence stays explicit.

The symbolic lens remains `causalUse:false`; a separately authorized quantity
hypothesis is described as its own planner lane. The v1 lane has no relationship
effect, and neither full Destiny fusion nor scientific probability is claimed.
Current source/logic/DOM evidence is a functional candidate; DB ownership,
RLS, frozen replay and real signed-in browser acceptance remain unverified until
the local database service is available. Do not reset it to bypass this gate.

## Bounded self response to relationship candidate (2026-10-13)

Start exposes one independently confirmed self-response assumption only after an
explicit same-path self request and conditional NPC response are present. The
resource must have its own whole-run budget permission. The independent symbolic
sensitivity switch starts off and needs eligible source consent. Changing the
pair, path, resource or source clears authorization for a new key; pending recovery
preserves the complete old typed request and key.

Result explains the response as a simulation assumption about the user's own
resource quantity, not private NPC intention or a real-world fact. It shows the
neutral/proposed/actual comparison, negative reduction capped at 10%, independent
symbolic contribution, and selected/not-selected/not-triggered/inactive state.
Positive/neutral responses do not reduce quantity. No-response candidates stay
neutral; only the first selected post-response allocation consumes the hypothesis.
Unauthorized strategy paths do not display main samples even when their traces
are empty. No raw IDs/provenance are rendered. Browser synthesis and DOM checks
remain separate from real signed-in owner/database acceptance.

## Current digital-life model draft journey candidate (2026-10-13)

The dashboard reads the current owner's draft and shows its saved revision,
horizon, and action/strategy counts without exposing transport identifiers.
The entry opens current-model configuration, not a historical Run. An unsaved
account can configure a draft; a saved current draft can be reviewed; an
unavailable read has an explicit retry/error state.

When the saved source is current, Start may load its rules for review, but each
action and strategy must be confirmed again before Run. Saving writes only
unconfirmed draft rules. It does not start a Run or authorize actions,
strategies, budgets, or optional hypotheses. After save or idempotent replay,
the UI reads GET again and checks the current source before treating the draft
as current.

When the source is stale, the original saved labels and rules remain visible in
a disabled, read-only editor. They are not rebound to current ordinal
positions. A separate action starts a blank draft against freshly read current
source, requiring the user to configure and confirm again.

Unknown Save and Run responses retain the original full request body and key
in the mounted Start component's recovery references; recovery resends that
same request without silently refreshing its source. This is in-memory
component recovery only. A page reload, remount, browser crash, or device
change is not established as unknown-request recovery. Run creation and its
separate permissions remain governed by the existing Run flow.

These are source-level UI contracts. A synthetic or static UI check does not
prove real signed-in behavior, database persistence, Auth/RLS, or cross-device
recovery; visual and authenticated acceptance remain outstanding.

#### Complete current-model rule editing candidate (2026-10-15)

The current-model editor lets the owner add, edit, and remove the four existing
typed action kinds: information request, self commitment, bounded resource
allocation, and conditional relationship response. It can add or edit strategies
only for existing parallel-self variants, with at most two strategies. A
strategy cannot be saved until its own path contains an action by that variant.

Each new action requires an explicit path, actor, trigger, typed operation, and
safe source summary. A third-party response must name its NPC actor and an
existing locked relation edge connected to that NPC; an information request
target must be a current NPC/group connected to the user core by an existing
relation edge. The editor never edits edge weights or infers private intent.
Changing a request target does not silently move its old NPC actor or edge to a
different person. The old rule remains invalid until its actor and edge are
explicitly repaired or the rule is removed. A changed source stays stale and
read-only until the owner explicitly starts a new draft from current sources.

Within one mounted editing session, action keys remain stable and a deleted key
is not reused; behavior after a full reload or in a new session has not been
established. Prerequisites stay within one path, cannot form cycles, and are
reordered topologically when a valid dependency changes. Before removing an
action or strategy, show the full dependent action/strategy cascade and require
explicit confirmation; cancelling keeps the draft intact. Every mutation revokes
the changed rule's confirmation, dependent confirmations, and affected strategy,
budget, Symbolic, and outcome permissions. Save writes every rule unconfirmed and
never starts a Run. Run requires fresh, valid per-rule and per-strategy
confirmations. Empty or invalid input must fail closed without a parse crash or
applying a stale model. An unknown Save or Run response locks edits and source
refresh until the exact original request body and key are replayed.

The focused UI and narrow independent review gates passed for this functional
candidate. The 375×812 check used the real React component and typed browser
client in Chrome with mock HTTP. This does not establish real account behavior,
database/Auth/RLS, cross-device recovery, production CSS/page visual acceptance,
or nine-stage acceptance.

#### Environment-condition rules v2 candidate (2026-10-15)

An existing saved v1 draft remains v1; a saved v2 draft remains v2. A new
unsaved draft initializes to the version of the read source, including v2
when `signature_v2` is available. Explicit source preparation returns a
separate `preparedSourceContext` and does not silently upgrade a saved draft.
A stale source stays read-only, and starting again uses a blank draft against
the newly read source rather than moving old ordinal rules. Each path
allows one environment condition within its existing action cap. The baseline
is shown as its Reality fact/assumption and the different replacement as an
explicit simulation assumption; same-value additions are rejected and edits
that become equal fail closed at confirmation/save/run.

Save persists all confirmations as false. Run requires fresh confirmation.
Unknown Save/Run responses lock editing until the exact original body/key is
replayed; recovery is only established within the mounted editing session.
Results distinguish `selected`, `not_selected`, `not_triggered`, and
`not_reached` independently for each sample/path. Only a selected condition
with its matching actual Event may show a changed value and its actual
`after_rule` successors; internal identifiers remain hidden.

The focused 375×812 Chrome exercise used the real React component and typed
client with mock HTTP and a stub router, not production CSS or a real account.
It supports a functional candidate only, not authenticated, database, or
full-page visual acceptance.

#### Explicit Profile-update reconciliation (2026-10-16 candidate)

After the user saves an updated Reality Profile, an existing model draft may be
continued only through an explicit action labelled `按当前资料继续调整` when
the saved source still matches the current Seed, locked Graph, Agent snapshot,
ordered Agents, and relationships, and the Profile revision increased. The
reconciliation view is titled `核对当前资料并延续模型`. It keeps the original
source labels and rules visible for reference and does not bind old resource or
variable ordinals to current entries.

The Reality Profile page may show `核对并继续调整行动模型` linking to
`/app/start?model_draft=current` only after a Profile save succeeds. While saving
or after a failed save, it must not display that success link. Dashboard stale
copy may offer continuation for a Profile-only revision change; if people or
relationships changed, it must direct the user to configure from the new source.
Before Apply, the editor re-reads preparation and compares the complete current
source. A further source change keeps the old draft read-only with no Save or Run;
a `409 model_reconciliation_scope_changed` has the same fail-closed behavior.

Each affected resource and environment rule requires a new, visible current
selector choice, with no selector preselected. Resource amounts must fit the
selected current resource's available bounds. An environment assumption equal
to its current baseline, empty, or otherwise invalid cannot be applied. A
Profile-linked commitment requires explicit detachment, which keeps the user's
commitment text, or removal of the rule. Before removal, show the dependent
action and strategy cascade and require explicit confirmation. When removal
would delete a variant's last self action, include that strategy in the preview;
cancelling preserves the rule and strategy. Removing a main predecessor must
list every dependent rule before confirmation. Unaffected text,
dependencies, and valid strategy details remain reviewable; every action and
strategy still requires a fresh confirmation.

Applying reconciliation updates only the in-progress client draft. It does not
save, start a Run, carry forward the previous planning/Symbolic/outcome
permissions, or change a historical result. Save appends a new unconfirmed
revision; the client then reads GET again and verifies the saved source before
enabling fresh per-rule/per-strategy confirmation and a new Run. An unknown
Save or Run response locks editing/source refresh until the exact original body
and idempotency key are replayed. Recovery is established only while the
component remains mounted; reload and cross-device recovery are not claimed.
Stale Seed/Graph/Agent/relationship scope remains read-only and must use the
separate blank-current-draft path.

These are functional acceptance requirements for the persistent personal
digital-life sandbox direction. They do not make Career the product's final
domain or change the frozen V2 Core. Mock-HTTP and viewport checks do not prove
authenticated account, database/RLS, production-style visual, or full-product
acceptance.

#### World guard v3 candidate (2026-10-19)

The owner explicitly opts into the v3 rule protocol from current source
preparation. Existing saved v1/v2 drafts remain in their original protocol
until a separate Save; preparation never silently upgrades them. The editor
shows the existing schedule/preceding-rule trigger separately from one optional
guard. A resource guard requires an explicit resource, comparison, and
in-range threshold. An environment guard requires an explicit declared
environment item and an initial or same-path declared replacement value.
Guarded actions are restricted to the main self or the matching variant's own
strategy path. Any guard edit invalidates the affected rule and dependent
confirmations; Save stores all rules unconfirmed and Run requires fresh
confirmation.

Successful, saved v3 Results show guard observations independently by path,
sample, and executed tick. Labels and values are safe projections; internal
rule, sample, step, World, Event, and source identifiers are not rendered. The
UI may show a textual step reference only for the matching selected Core Event;
it is not a clickable link, and temporary diagnostics have no formal step link.
It distinguishes an offered candidate that lost selection from an unreachable
tick. An unreachable tick has no fabricated state values and must not be
described as waiting for a future trigger. Guard output is conditional
simulation evidence, not a real-world probability or promised timing.

Show no-eligible diagnostics only when a whole path has zero selected Core
Events across all three samples. A sample or path with one or more selected
Events may end before later ticks and still form part of a saved Run;
unreached later ticks alone are not a failure. When a whole path has zero
events, show the safe diagnostics with the status “not saved,” including which
other path may have had simulated events. Explain that no complete Run or
Report was created. After this known response,
unlock editing, clear rule confirmations and separate planning,
relationship-response, and outcome-correction authorizations, and require
fresh confirmations with a new request key before another attempt. If the
response is unknown, keep the editor locked and retain the complete original
body/key until exact replay resolves it.

The initial-World authority helper has a producer-reported 19/19
review-target run, including controller-rebinding and initial-World
structure/source tamper cases. Independent readonly review found no unresolved
targeted P1/P2; the independent review/runtime command passed 2 files / 30
tests, exit 0, in 60.11 seconds. Root reports the UI and revision-recovery
command passed 2 files / 7 tests, exit 0, in 20.80 seconds (session 63034).
Test freeze is complete; the functional/source candidate is READY, not a phase
PASS. The SQL source fixture was rebuilt from frozen source, but its pgTAP
checks have not run against PostgreSQL. An earlier pre-fix seven-file runtime
run had one JSON-compatibility failure after 63 passes; it later passed a
targeted check, but the full seven-file runtime set is not thereby confirmed
green. Synthetic UI and source tests cannot stand in for migration execution,
authenticated account behavior, or database/RLS acceptance.

#### Track A life timeline candidate (2026-10-19)

The Result timeline is a safe rendering of the existing persisted simulation
projection, not a newly generated forecast. It presents the main and strategy
paths separately, with three repeated samples and the actual three or six
executed horizon ticks. Displayed time comes from recorded simulation steps;
`event`, `no_actions`, and `not_reached` remain distinct. `not_reached` has no
fabricated time/state and must not be described as waiting. Timeline samples
are not probability estimates.

Changing path or sample resets the associated detail selection. Causal
predecessors may point only to earlier Event steps in the same path/sample.
The UI may label a supported rule as a hypothesis and show its safe evidence
summary and guard description; it must not invent claims, probabilities, or
cross-path evidence. Conditional strategy results and feedback remain scoped
to that strategy. The main path may direct the user to the existing Outcome
Observations anchor, but must not prefill or write feedback. Legacy results
without a timeline continue to show their existing steps without rerunning or
backfilling historical simulation data.

#### Reality review loop v2 candidate (2026-10-19)

For a v2 target, show the pre-run standard as a bounded, independent review of
the user's own request and an NPC's visible response, optionally followed by
the user's explicit resource action (or use a resource-only comparison). Keep
the review on the main path and group the actual ordered conditions. Do not
imply every valid request/response chain requires a resource transition, and
do not label the target as an occurrence of the whole simulated scenario or
as a score of the Core Cluster.

Let the user distinguish known, explicitly unknown, and not-yet-filled
conditions. Saving may preserve a partial observation; all unknown or unfilled
values must remain unknown rather than being copied from the simulation. A
v2 false request has no fabricated occurrence time. Display actor, relationship,
resource, and visible-source confirmation conditions independently. A rule
correction is available only when the exact linked request, response, timing,
and required source/scope confirmations are satisfied.

The user explicitly confirms saving their own observation. Any correction for
a future run requires a separate confirmation and later selection; selection
defaults off, and no saved observation silently changes or reruns the source
Run. If the write result is ambiguous, lock editing and keep the original full
request and key until exact replay resolves it. After a successful save, retain
the original result and offer the existing revise-run entry separately.

Show used corrections only as a main-path receipt, with per-sample actual
`executed` / `not_executed` step references. Each History comparison side uses
its own receipt. Do not imply real-world improvement, automatic learning, or
probability calibration. Historical runs without a frozen standard stay
unbackfilled and continue to show “not recorded.”

The exact-SHA production-CSS browser check passed at 375px and 1280px: the
checked timeline/review/receipt content was unobscured and had no horizontal
overflow; the source-link href targeted the expected in-app source. This does
not claim the older global AppShell transparent-navigation issue is resolved.
The page produced no writes or errors and used mock read-only Result/Outcomes
GETs in an isolated browser without cookies, so this is functional UI evidence,
not real-account/Auth/DB acceptance. See the [reality review TDD
record](testing/reality-review-loop.tdd.md) for command, fixture, screenshots,
and delivery boundary.

#### Track A formal Run watchpoint review candidate (2026-10-20)

On the existing Result observation surface, show only the supported watchpoints
returned for that Run's frozen main-path criteria. Make the distinction between
the frozen simulation condition and the user's later observation visible. A
watchpoint action may select its exact observation target and review group, but
must not fill actual values, dates, or confirmations from the simulation. The
user explicitly records their own observation; one saved receipt is reviewed
at a time. Missing and null values stay unknown, and no values are borrowed
from another receipt, Run, strategy path, or current profile.

Show local review states as unknown, consistent with the frozen condition, or
needs review, with a short reason. A visible-response check requires the exact
linked request, actual order, visible response source, and required scope
confirmations. A resource-guard check compares the recorded pre-action balance
and action using the same actual time. A local difference is only a prompt to
review that condition; the UI must not call it scenario accuracy, calibration,
real-world probability, or automatic learning. Any affected steps are recorded
simulation successors in the same sample, not future real-world events.

If `watchpoints` is absent on a legacy response, or a present valid DTO has
status `not_recorded` or `unsupported`, explain the limitation and keep the
existing observation form available only when the ordinary outcomes projection
and its targets are valid. Never retrofit criteria onto an old Run. Show only
safe labels, ordinals, and evidence-linked step references. The watchpoint panel
must not copy a raw `Claim.statement`.

The 2026-11-15 follow-up adds a fail-closed boundary for a present malformed,
dangling, or cross-linked typed DTO: reject the complete typed outcomes
projection, hide or disable every observation-write control for that response,
and keep the original Result content readable. A panel-local alert cannot
authorize the parent observation form. The existing Result surface still has a
separate known readability boundary where `trajectory_cluster_v2_<hash>` can
appear in a Claim statement, so this panel does not establish that every string
on the full Result page is free of internal technical text. Focused UI tests
and limited mock browser checks are not real-account/Auth/database acceptance;
see the [watchpoint TDD record](testing/watchpoint-review.tdd.md).

#### New-situation Reality Profile continuation candidate (2026-10-19)

The Scene page and Dashboard offer an explicit route to start a new situation
with saved Reality Profile input. The intake page prepares the current saved
Profile through the read-only `prepare_continuation=1` GET. It reuses the
existing Profile editor to modify only an in-memory new-submission draft; it
does not PUT the old Profile. The alternative blank intake remains available.

Before submission, the user must review every current Profile field, resource,
and constraint, separately confirm each retained resource rate, keep unknowns
explicit, confirm the Profile applies to this new situation, and re-acknowledge
the privacy and safety boundary. A deadline already expired at preparation is
shown for update or removal and is never silently extended. A changed source
returns the user to a fresh read and review. After success, the UI continues to
People setup; people, relationships, action rules, and prior Run permissions
must be created or confirmed separately.

For an unknown POST result, keep the full original body and submission key,
lock the editor and source refresh, and offer only exact retry. Treat a success
as confirmed only when the continuation receipt has the expected protocol
version and Profile revision `1`. An authentication failure after an unknown
result does not release the body. A confirmed stale-source/revision or expired-
deadline rejection may release it only with fresh review and confirmation.
The producer component suite passed 5 focused files / 24 tests, including 17
new DOM cases. A separate reported 17-case run (59.45 seconds) is component/DOM
test evidence only; it does not establish exact-feature production CSS or an
actual Next page check. The preliminary screenshots use current React with mock
HTTP and an older stylesheet, not CSS from an exact-feature production build.
The original exact-SHA build failed its generated route type check. The route
signature repair at `c0a8329e5b3c81cbb812d6d15ba0ffe7e9dfa2ab` passed build, but
its preview exposed a UI defect: Profile is a public, empty, disabled editor
shell, while its API remains protected. With Supabase unconfigured, the
unauthenticated Profile GET returned 500; no saved data was shown. The c0
read-only probe observed the error message revert to loading after it appeared.

Text-layer RED `7ababfec891d04243865e5bf835882f49577e258` reproduced this with
4/4 actual Chrome cases failing. GREEN `d1d53e5aafdec6ecf592a2fa7737d2075c659cb0`
changes only `localized-text-layer.tsx` and a new DOM test. It compares current
DOM text with the last translation output to distinguish a newer React message;
it does not cancel the translation dictionary or observer. Producer Chrome
checks passed 4/4 with scoped lint and TypeScript at exit 0; an independent
4/4 rerun and lint also passed, supporting limited READY only. Attribute-based
opt-out remains an existing boundary; text-based opt-out passed its test.
`contenteditable` and external new text identical to the prior translation
remain existing boundaries; this is not full internationalization acceptance.

The exact d1 build passed and the Profile-only read-only probe kept the correct
error visible for an additional 1,000 ms after it appeared at 781.1 ms. Save
remained disabled and real writes were 0. The API's 500 reflected missing
Supabase configuration and proves fail-closed behavior only, not Auth or DB
acceptance. See [`profile-status-probe-d1d53e5a.json`](../output/playwright/profile-continuation/profile-status-probe-d1d53e5a.json)
and [screenshot](../output/playwright/profile-continuation/profile-status-probe-d1d53e5a-375.png).
Final `production-qa.mjs` on exact d1 preview passed in session `11232` (build
ID `l1yle0-A9PpLEtJHAZNCB`). At 375px and 1280px, the real Scene route returned
200, Intake redirected 307 to the login page (final 200), Dashboard showed its
login prompt (200), and Profile rendered its public empty disabled shell (200).
The protected Profile API returned 500 because Supabase is unconfigured; the
correct stable error remained visible. This gate is BLOCKED and is not Auth or
account acceptance.

Four exact-build CSS files were loaded across three mounted React component
types—`FormalIntakeClient`, `RealityProfileClient`, and `SandboxLedger`—at both
375px and 1280px (six component/viewport checks), using mock HTTP and stub
AppShell/language. The checks covered 18 Profile reviews, one
separate rate confirmation, correcting an expired deadline, exact body/key
retry, one old-Profile GET/PUT flow, and Dashboard overflow at both widths.
There were 0 page errors, 2 console errors (both the expected unconfigured
Profile API 500), and 0 real write attempts or writes. The focused screenshots
were visually reviewed; they do not establish global layout, signed-in private
route, real-account, database/RLS, or full-product acceptance. See
[QA summary](../output/playwright/profile-continuation/production-qa-summary.md) and
[result JSON](../output/playwright/profile-continuation/production-qa-result.json).
See the
[QA attempt history](../output/playwright/profile-continuation/qa-attempt-history.md) and
[continuation TDD record](testing/profile-continuation.tdd.md).
Git delivery is confirmed: the exact d1 feature SHA was normally pushed
(non-force, `73ff..d1`, exit 0) to the current development ref, and live
remote/HEAD/upstream all resolved to that SHA with 0/0 divergence. This is not
main, PR, deployment, Auth/DB/RLS, or nine-stage acceptance. Later docs-only
changes do not alter d1 feature source or imply a new build.

## Track B B3 multi-domain life-climate journey candidate (2026-10-20)

The separate `/app/new/life-climate/b3` journey is a Stage 6 functional
candidate. Keep the existing one-theme B1/B2 entry and history intact; B3 does
not finish Track B or alter the fixed nine-stage product objective.

Before a new comparison, the signed-in owner must read the current server
source and explicitly review every saved Profile item, resource, and
constraint. Show the complete fourteen-dimension Profile, all six long-horizon
domains, current context, safe evidence summaries, classifications, declared
resource bounds, and original deadlines. Unknown stays visibly unknown and is
never displayed or consumed as zero. A stale source/profile revision must
require rereading and fresh review; old rules must not be rebound by label or
ordinal.

The comparison contains the baseline plus at least two separately named
alternatives. Show one year as four quarters, three years as three annual
stages, and five years as five annual stages. Every modeled quantity must show
its explicit amount, unit, and one-time/quarter/year period; do not silently
convert a quarterly amount into a yearly flow. Keep source facts, user-authored
assumptions, explicit unknowns, declared constraints, and model obligations
separate. Required recurring costs must show requested, paid, shortfall, and
fulfilled/unfunded/unknown state. A rule with unmet or unknown conditions must
not partially apply its planned resource and structure effects. Preserve the
declared stage order and explain a deadline inside a coarse stage as unknown
for that stage, not as a fabricated date or automatically extended deadline.

Require independent confirmation for the baseline, every alternative path,
every assumption/resource declaration, every rule, and the complete reviewed
source before submission. Any edit to a rule, path, horizon, resource, or
source clears affected confirmations. Symbolic reference stays off by default
and needs a separate current-source consent for this run; if shown, it is a
separate non-causal per-stage series that cannot influence amounts, rules,
Events, Claims, or evidence. Never present it as a precise event prediction.

Results and History show safe per-stage states, resource comparison, actual
simulated Events, and Claims linked to their supporting Events. Causal links
stay within the same path and point only to earlier Events. Label all outcomes
as conditional simulation evidence, not real occurrence, probability,
deterministic forecast, or professional advice. Hide row ids, trace ids,
internal source keys, Seed text, binding identifiers, raw birth inputs, and
private safety details. B3 history remains separate from the B1/B2 list; two
opened historical results must keep their own event links and selection state.

For recovery, restore only intents proven registered by the server. Pending or
unknown outcomes keep the full original body and key locked for exact retry.
HTTP 401/403 alone, malformed/mismatched responses, and lookup errors do not
release the request or authorize changed input. Only a matching first-response
`not_registered` proof or a confirmed terminal receipt for that exact intent
can settle the flow. State that a local draft that never registered with the
server is not guaranteed to survive refresh or a device change.

Current UI evidence closes the two independently reproduced P2 defects within
the reviewed scope. The independent review task reran `b3-ui-dom.test.ts`:
13/13 passed, exit 0 (62.49s), and both original read-only Chrome-equivalent
probes exited 0. Root checked and accepted that report; Root did not personally
rerun all 13 cases. The UI author separately reported 3 files / 16 tests PASS,
scoped lint 0, and TypeScript 0. The defect cases covered duplicate rule order
after deleting/inserting and stale edit state after rereading source. This
closes those two reported P2s, not every UI combination.

Bounded exact-feature production-preview QA also loaded four B3 CSS files and
checked the actual B3 route, legacy entry, and archive at widths 375px and
1280px (six documents returned 200 with no horizontal overflow). The mounted
React component identities were only `B3Client` and `B3Result` (two; not four).
The detailed mock-HTTP journey used the real React components, pure engine, and
production CSS; it exercised source review, all 14 Profile dimensions, paths,
confirmation resets, history isolation, and locked retry recovery without real
writes. Root reviewed four focused screenshots and found no clipping in those
areas; this is not a global-shell visual acceptance or real-account UI check.

The initial B3 preview recorded a non-blocking gap: the editor could offer a
prerequisite order that the engine rejects, without enough explanation. The
2026-10-20 `authoring.ts` helper follow-up filters choices against the fixed
execution phase, stage, path, and same-phase order; it flags missing, self,
cross-path, or cyclic prerequisites and gives an inline explanation when an
existing selection becomes invalid. This closes the identified authoring
guidance gap only within the reviewed cases. The engine/API remains authoritative
and not every valid rule combination is guaranteed. Do not loosen the production
schema. Actual source/intents/runs APIs returned 503 and the legacy Profile API
returned 500 in the unconfigured preview; those are configuration/Auth gates,
not passes. Database/RLS, authenticated account, real cross-device recovery,
and global visual acceptance remain unverified. The bounded helper follow-up is
recorded in the [B3 TDD record](testing/life-climate-b3.tdd.md).
Broader evidence and delivery gates are in the [B3 TDD record](testing/life-climate-b3.tdd.md).
