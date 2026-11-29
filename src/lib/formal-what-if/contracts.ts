import { z } from "zod";
import { digitalLifeSafeText } from "@/lib/digital-life/model";
import { safetyRules } from "@/lib/safety/safety-rules";

export const changeSchema = z.object({
  variableKey: z.string().regex(/^(external-variable|pressure)-[1-9]\d*$/),
  value: digitalLifeSafeText.refine(value => !safetyRules.some(rule => rule.patterns.some(pattern => pattern.test(value)))),
  confirmedForSimulation: z.literal(true),
}).strict();
export const whatIfRequest = z.object({ requestId: z.string().uuid(), change: changeSchema }).strict();
export const optionSchema = z.object({ key: z.string(), label: z.string(), value: z.string() });
export const summarySchema = z.object({
  label: z.string(), original: z.string(), alternative: z.string(),
  samples: z.array(z.object({ baselineEvents: z.number().int(), variantEvents: z.number().int(),
    divergence: z.object({ tickIndex: z.number().int(), reason: z.enum(["operation","state","terminal"]), originalStep: z.string().optional(), alternativeStep: z.string().optional() }).nullable(),
  })),
});
export const archiveRow = z.object({ id: z.string().uuid(), created_at: z.string(), summary: summarySchema });
export const whatIfPage = z.object({ options: z.array(optionSchema), history: z.array(archiveRow), more: z.boolean() });
export type WhatIfPage = z.infer<typeof whatIfPage>;
