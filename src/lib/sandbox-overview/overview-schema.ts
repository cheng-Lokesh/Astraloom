import { z } from "zod";

const hrefSchema = z.string().regex(/^(?:\/app\/|\/login$)/).max(500);
const notModeledSchema = z.object({ state: z.literal("not_modeled") }).strict();
const personKeySchema = z.string().regex(/^person-[1-5]$/);
export const safeLabelSchema = z.string().min(1).max(320);
const evidenceSummarySchema = z.string().min(1).max(160);
const ledgerItemSchema = z.object({ label: safeLabelSchema, evidenceSummary: evidenceSummarySchema }).strict();
const classifiedLedgerItemSchema = z.object({ label: safeLabelSchema, classification: z.enum(["fact", "assumption", "unknown"]), evidenceSummary: evidenceSummarySchema }).strict();
const structuredResourceItemSchema = z.object({ kind: z.literal("structured_resource"), label: safeLabelSchema, classification: z.enum(["fact", "assumption"]), evidenceSummary: evidenceSummarySchema, available: z.number().finite().min(0).max(1_000_000), unit: safeLabelSchema, minimum: z.number().finite().min(0).max(1_000_000), maximum: z.number().finite().min(0).max(1_000_000), usePerTick: z.number().finite().positive().max(1_000_000).nullable() }).strict();
export const structuredConstraintItemSchema = z.object({ kind: z.literal("structured_constraint"), label: safeLabelSchema, classification: z.enum(["fact", "assumption"]), evidenceSummary: evidenceSummarySchema, resourceLabel: safeLabelSchema, deadline: z.string().datetime({ offset: true }) }).strict();
const profileBasis = { source: z.literal("current_reality_profile"), profileRevision: z.number().int().nonnegative() };
const savedProfileSchema = <T extends z.ZodType>(items: T) => z.object({ state: z.literal("saved_profile"), ...profileBasis, items }).strict();
const observationDeadlinesSchema = z.object({ state: z.literal("recorded_deadlines"), ...profileBasis, assessedAt: z.string().datetime({ offset: true }), upcoming: z.array(structuredConstraintItemSchema).max(8), expired: z.array(structuredConstraintItemSchema).max(8) }).strict().refine(value => value.upcoming.length + value.expired.length <= 8, "Observation deadlines remain bounded.");
const unknownItemSchema = z.object({ label: safeLabelSchema }).strict();
const dimensionSummarySchema = z.object({ label: z.string().min(1).max(40), facts: z.number().int().nonnegative(), assumptions: z.number().int().nonnegative(), unknowns: z.number().int().nonnegative() }).strict();
export const changeNodeTypeSchema = z.enum(["graph_freeze", "avoidance", "cooperation", "direct_conflict", "disclosure", "resource_competition", "support", "opportunity_signal", "information_gap_widening"]);
const changeNodeSchema = z.object({ label: safeLabelSchema, evidenceSummary: evidenceSummarySchema }).strict();
export const personSummarySchema = z.object({
  key: personKeySchema,
  label: safeLabelSchema,
  relationship: safeLabelSchema,
  kind: z.enum(["user_core", "user_variant", "npc"]),
}).strict();
export const relationSummarySchema = z.object({
  key: z.string().regex(/^relation-[1-5]$/),
  fromPersonKey: personKeySchema,
  toPersonKey: personKeySchema,
  label: safeLabelSchema,
}).strict();

export const sandboxOverviewSchema = z.object({
  authenticated: z.boolean(),
  seed: z.object({ state: z.enum(["not_started", "submitted"]) }).strict(),
  reality: z.object({ facts: z.array(ledgerItemSchema).max(59), assumptions: z.array(ledgerItemSchema).max(59), unknowns: z.array(unknownItemSchema).max(59), dimensions: z.array(dimensionSummarySchema).length(14) }).strict(),
  world: z.object({ state: z.enum(["not_started", "submitted", "people_confirmed", "agents_ready", "locked_graph", "running", "completed"]), changeNodes: z.array(changeNodeSchema).max(3), resources: z.array(z.union([classifiedLedgerItemSchema, structuredResourceItemSchema])).max(9), constraints: z.array(z.union([classifiedLedgerItemSchema, structuredConstraintItemSchema])).max(9), goals: z.array(classifiedLedgerItemSchema).max(8), values: z.array(classifiedLedgerItemSchema).max(8), lifeThemes: z.array(classifiedLedgerItemSchema).max(8), pressures: z.array(classifiedLedgerItemSchema).max(8), externalVariables: z.array(classifiedLedgerItemSchema).max(8) }).strict(),
  people: z.object({ confirmedCount: z.number().int().nonnegative(), total: z.number().int().nonnegative(), items: z.array(personSummarySchema).max(5) }).strict(),
  agents: z.object({ immutableCount: z.number().int().nonnegative() }).strict(),
  graph: z.object({ exists: z.boolean(), locked: z.boolean(), edgeCount: z.number().int().nonnegative() }).strict(),
  relations: z.object({ total: z.number().int().nonnegative(), items: z.array(relationSummarySchema).max(5) }).strict(),
  running: z.object({ exists: z.boolean(), href: hrefSchema.nullable() }).strict(),
  latestCompletedRun: z.object({ status: z.literal("completed"), completedAt: z.string().datetime({ offset: true }), href: hrefSchema }).strict().nullable(),
  history: z.object({ count: z.number().int().nonnegative() }).strict(),
  feedback: z.object({ exists: z.boolean() }).strict(),
  lifeClimate: z.union([notModeledSchema, savedProfileSchema(z.array(classifiedLedgerItemSchema).length(1))]),
  resources: z.union([notModeledSchema, savedProfileSchema(z.array(z.union([classifiedLedgerItemSchema, structuredResourceItemSchema])).max(9))]),
  constraints: z.union([notModeledSchema, savedProfileSchema(z.array(z.union([classifiedLedgerItemSchema, structuredConstraintItemSchema])).max(9))]),
  nextChange: z.union([notModeledSchema, observationDeadlinesSchema]),
  nextAction: z.object({
    kind: z.enum(["sign_in", "start_intake", "review_people", "build_agents", "review_graph", "start_run", "start_next_run", "open_running", "open_latest_result"]),
    href: hrefSchema,
  }).strict(),
}).strict();

export type SandboxOverview = z.infer<typeof sandboxOverviewSchema>;
