import { expect, it } from "vitest";
import { buildFormalSandboxRunV2 } from "@/lib/formal-sandbox/runtime";
import { readWhatIfSource, runWhatIf } from "./source.server";
import { pairedInput, variantValue } from "./test-fixtures";

it("forks a stored historical run and explains both sides of the first changed step", async () => {
  const input = pairedInput(true);
  delete input.acceptedAt;
  if ("frozenAt" in input.symbolicLens) input.symbolicLens.frozenAt = input.startedAt;
  const run = await buildFormalSandboxRunV2(input);
  if (!run.ok) throw new Error(run.errorCode);
  const original = JSON.stringify(run.bundle);
  expect(readWhatIfSource(run.bundle, crypto.randomUUID())).toBeNull();
  const source = readWhatIfSource(run.bundle, input.ownerId);
  if (!source) throw new Error("Could not load stored run");
  const result = await runWhatIf(source, {requestId:crypto.randomUUID(),change:{variableKey:"external-variable-1",value:variantValue,confirmedForSimulation:true}});
  if (!result.ok) throw new Error(result.errorCode);
  expect(result.summary.samples).toHaveLength(3);
  for (const sample of result.summary.samples) expect(sample).toMatchObject({baselineEvents:3, variantEvents:1, divergence:{tickIndex:1,reason:"terminal",originalStep:expect.stringContaining("投入 2"),alternativeStep:"没有后续行动"}});
  expect(JSON.stringify(run.bundle)).toBe(original);
}, 30000);
