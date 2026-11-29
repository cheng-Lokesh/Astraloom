import { z } from "zod";

export const evidenceStatus = z.enum(["unverified", "verified", "debunked"]);
export type EvidenceStatus = z.infer<typeof evidenceStatus>;
export const evidenceStatusLabel: Record<EvidenceStatus, string> = {
  unverified: "待核实", verified: "本人已核实", debunked: "已证伪",
};
const runId = z.string().uuid();
const id = z.string().uuid();
const details = {
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(1500),
};
export const evidenceCreate = z.object({ runId, id, ...details }).strict();
export const evidenceRevision = z.object({
  runId, id, status: evidenceStatus, expectedRevision: z.number().int().nonnegative().max(2147483646),
}).strict();
export const evidenceRow = z.object({
  id, ...details, status: evidenceStatus, revision: z.number().int().nonnegative(),
}).strict();
export type EvidenceRow = z.infer<typeof evidenceRow>;
export const evidenceLedger = z.object({ ok: z.literal(true), items: z.array(evidenceRow), hasMore: z.boolean() }).strict();
export const evidenceWrite = z.object({ ok: z.literal(true), evidence: evidenceRow }).strict();
