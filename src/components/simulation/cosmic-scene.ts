import type { FormalSandboxResultProjection } from "@/lib/formal-sandbox/client";

export type CosmicPerson = { key: string; label: string };
export type CosmicEvent = {
  stepKey: string;
  label: string;
  people: string[];
  links: [string, string][];
  at: number;
  kind: string;
  hidden: boolean;
  priorStepKeys: string[];
};
export type CosmicScene = { key: string; label: string; people: CosmicPerson[]; events: CosmicEvent[] };
type TimelineSource = Pick<FormalSandboxResultProjection, "participants" | "relationships" | "steps" | "timeline">;
const beat = 2.6;

export function pairKey(a: string, b: string) {
  return a === b ? null : JSON.stringify(a < b ? [a, b] : [b, a]);
}

export function cosmicDuration(scene: CosmicScene) {
  return scene.events.length ? scene.events[scene.events.length - 1].at + beat : 0;
}

export function buildCosmicScenes(projection: TimelineSource & Pick<FormalSandboxResultProjection, "strategyPaths">): CosmicScene[] {
  function scenesFor(path: TimelineSource, key: string, label: string): CosmicScene[] {
    const people = [...projectionPeople(path)];
    const personKeys = new Set(people.map((person) => person.key));
    const relations = new Map(path.relationships.map((rel) => [rel.key, rel]));
    function linksFor(keys: string[]) {
      const links: CosmicEvent["links"] = [];
      const recorded = new Set<string>();
      for (const key of keys) {
        const pair = relations.get(key);
        if (!pair || !personKeys.has(pair.fromPersonKey) || !personKeys.has(pair.toPersonKey)) continue;
        const id = pairKey(pair.fromPersonKey, pair.toPersonKey);
        if (!id || recorded.has(id)) continue;
        recorded.add(id);
        links.push([pair.fromPersonKey, pair.toPersonKey]);
      }
      return links;
    }
    if (path.timeline?.samples.length) {
      return path.timeline.samples.map((sample, index) => ({
        key: `${key}/${sample.key}`,
        label: `${label} · 样本 ${index + 1}`,
        people,
        events: sample.ticks.flatMap(({ event, tickIndex }) => event ? [{
          stepKey: event.stepKey,
          label: event.label,
          kind: event.kind,
          at: (tickIndex + 1) * beat,
          people: event.participantKeys.filter((id) => personKeys.has(id)),
          links: linksFor(event.relationshipKeys),
          hidden: false,
          priorStepKeys: event.causes.priorStepKeys,
        }] : []),
      }));
    }
    return [{
      key,
      label,
      people,
      events: [...path.steps].sort((a, b) => a.order - b.order).map((step, index) => ({
        stepKey: step.key,
        label: step.label,
        kind: step.kind,
        at: (index + 1) * beat,
        people: step.participantKeys.filter((id) => personKeys.has(id)),
        links: linksFor(step.relationshipKeys),
        hidden: false,
        priorStepKeys: [],
      })),
    }];
  }
  return [
    ...scenesFor(projection, "main", "主路径"),
    ...(projection.strategyPaths ?? []).flatMap((path) => scenesFor(path.projection, path.key, path.label)),
  ];
}

function projectionPeople(projection: TimelineSource) {
  const core = projection.participants.find((person) => person.role === "scenario decision maker");
  return core ? [core, ...projection.participants.filter((person) => person.key !== core.key)] : projection.participants;
}
