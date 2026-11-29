import { describe, expect, it } from "vitest";
import {
  reportedSpeakers,
  simulateNature,
  simulateWithDevelopments,
  type NaturalInput,
} from "./engine";

const base: NaturalInput = {
  reality:
    "阿禾告诉我旧琴谱已经找到。白桐问我能不能修复残页。我准备整理旧琴谱。",
  question: "修复琴谱的事情会如何发展？",
  participants: ["阿禾", "白桐", "材料中没有的人"],
  activities: [],
  horizon: 90,
  paceReduction: 0,
};
describe("natural simulations", () => {
  it("replays a seed, varies new draws, and keeps the desired future out of the starting world", () => {
    const first = simulateNature(base, "1");
    expect(first).toEqual(simulateNature(base, "1"));
    expect(first.paths[0].events).not.toEqual(
      simulateNature(base, "2").paths[0].events,
    );
    const goal = simulateNature(
      { ...base, question: "将来会不会遇到一位出资人？" },
      "1",
    );
    expect(goal.paths.map((p) => p.events)).toEqual(
      first.paths.map((p) => p.events),
    );
    expect(
      goal.paths.every((p) =>
        p.actors.every((a) => !["出资人", "材料中没有的人"].includes(a.label)),
      ),
    ).toBe(true);
    expect(reportedSpeakers(base.reality)).toEqual(["阿禾", "白桐"]);
  });
  it("allows inter-person contact and responses only after the relevant connection or invitation exists", () => {
    const kinds = new Set<string>();
    let independent = false;
    for (let seed = 0; seed < 20; seed++)
      for (const path of simulateNature(base, String(seed)).paths) {
        const edge = (a: number, b: number) =>
          [a, b].sort((x, y) => x - y).join("/");
        const edges = new Set(
          path.actors
            .filter((a) => a.origin === "reported")
            .map((a) => edge(0, a.id)),
        );
        for (const e of path.events) {
          kinds.add(e.kind);
          expect(e.previous.every((id) => id > 0 && id < e.id)).toBe(true);
          if (e.kind === "encounter") {
            expect(path.events[e.cause! - 1].kind).toBe("share");
            expect(path.actors[e.other!].arrivedAt).toBe(e.id);
            edges.add(edge(e.actor, e.other!));
          }
          if (e.kind === "introduce") {
            expect(edges.has(edge(e.actor, e.other!))).toBe(true);
            expect(edges.has(edge(e.actor, e.via!))).toBe(true);
            edges.add(edge(e.other!, e.via!));
          }
          if (e.kind === "ask") {
            expect(edges.has(edge(e.actor, e.other!))).toBe(true);
            if (e.actor > 0 && e.other! > 0) independent = true;
          }
          if (e.kind === "accept" || e.kind === "decline") {
            const ask = path.events[e.cause! - 1];
            expect([ask.kind, ask.actor, ask.other]).toEqual([
              "ask",
              e.other,
              e.actor,
            ]);
          }
        }
      }
    expect(independent).toBe(true);
    for (const kind of ["encounter", "accept", "decline", "introduce"])
      expect(kinds.has(kind)).toBe(true);
  });
  it("keeps outside contact closed when specified and waits for an explicit real-world prerequisite", () => {
    const input = {
      ...base,
      reality: "我必须等海风变小才能出航。全程独自。",
      participants: [],
    };
    let progress = false;
    for (let n = 0; n < 10; n++)
      for (const path of simulateNature(input, String(n)).paths) {
        expect(path.actors).toHaveLength(1);
        let opened = false;
        for (const e of path.events.filter((e) => e.topic === 0)) {
          if (e.kind === "condition_change") opened = true;
          if (e.after > e.before) {
            expect(opened).toBe(true);
            progress = true;
          }
        }
      }
    expect(progress).toBe(true);
  });
  it("can form an unsolicited contact at a reported gathering without an earlier share", () => {
    const observed = new Set<boolean>();
    for (let n = 0; n < 12; n++)
      for (const path of simulateNature(
        {
          ...base,
          reality: "我参加了地方志交流会。",
          participants: [],
          horizon: 30,
        },
        String(n),
      ).paths) {
        const contact = path.events.find(
          (e) => e.kind === "encounter" && e.setting,
        );
        observed.add(Boolean(contact));
        if (contact)
          expect(path.actors[contact.other!].basis).toContain("地方志交流会");
      }
    expect(observed).toEqual(new Set([true, false]));
  });
  it("limits the owner's available actions and leaves other people free to respond", () => {
    let paced = false,
      restrained = false;
    for (let n = 0; n < 15; n++)
      for (const p of simulateNature(
        { ...base, paceReduction: 0.1, cautiousExpansion: true },
        String(n),
      ).paths) {
        const actions = p.events.filter(
          (e) =>
            e.actor === 0 &&
            ["advance", "ask", "share", "take_opportunity"].includes(e.kind),
        );
        actions
          .slice(1)
          .forEach((e, i) =>
            expect(e.day - actions[i].day).toBeGreaterThanOrEqual(9),
          );
        paced ||= p.constrainedTurns > 0;
        restrained ||= p.cautiousTurns > 0;
      }
    expect(paced && restrained).toBe(true);
    expect(
      simulateNature(base, "1").paths.every(
        (p) => !p.constrainedTurns && !p.cautiousTurns,
      ),
    ).toBe(true);
  });
  it("draws previously unseen actions from an earlier development without sharing them across paths", async () => {
    let selected = false,
      skipped = false;
    for (let n = 0; n < 15; n++) {
      let wave = 0;
      const { run } = await simulateWithDevelopments(
        base,
        String(n),
        async (beats) => {
          if (wave++ > 0) return new Map();
          const beat = beats.find((b) => b.lane === 0)!;
          expect(beat.previous).toEqual([]);
          return new Map([
            [
              0,
              {
                detail: beat.transition,
                followUp: "找到一份有批注的底本",
                possibleAction: "把残页与底本逐页对照",
              },
            ],
          ]);
        },
      );
      const first = run.paths[0];
      const action = first.events.find((e) => e.kind === "take_opportunity");
      if (action) {
        expect(action.previous).toContain(1);
        expect(action.text).toContain("逐页对照");
        selected = true;
      } else skipped = true;
      expect(first.focal.some((t) => t.topic.includes("底本"))).toBe(true);
      expect(JSON.stringify(run.paths.slice(1))).not.toContain("底本");
    }
    expect(selected && skipped).toBe(true);
  });
});
