import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";

const count = z.number().int().nonnegative();
export const shareRequest = z.object({ runId: z.uuid(), ttl: z.enum(["24h", "7d"]) }).strict();
export const shareHorizon = z.enum(["30_days", "90_days"]);
export const shareSummarySchema = z.object({
  horizon: shareHorizon,
  people: count,
  scenarios: count,
  recorded_events: count,
  conditional_findings: count,
  reality_sources: count,
  declared_assumptions: count,
}).strict();
export type ShareSummary = z.infer<typeof shareSummarySchema>;

type SummarySource = Pick<FormalSandboxResultProjection,
  "participants" | "facts" | "assumptions" | "steps" | "claims" | "strategyPaths">;
export function projectShareSummary(projection: SummarySource, horizon: ShareSummary["horizon"]): ShareSummary {
  return {
    horizon,
    people: projection.participants.length,
    scenarios: 1 + (projection.strategyPaths?.length ?? 0),
    recorded_events: projection.steps.length,
    conditional_findings: projection.claims.length,
    reality_sources: projection.facts.length,
    declared_assumptions: projection.assumptions.length,
  };
}

export function digestShareToken(token: string) {
  return createHash("sha256").update(token, "ascii").digest("hex");
}

export function issueShareToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: digestShareToken(token) };
}

export function isShareToken(token: string) {
  return /^[a-zA-Z0-9_-]{43}$/.test(token);
}
