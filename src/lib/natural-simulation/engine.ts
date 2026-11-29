import { createHash } from "node:crypto";

export type NaturalInput = {
  reality: string;
  question: string;
  horizon: 30 | 90;
  participants: string[];
  activities: string[];
  paceReduction: number;
  cautiousExpansion?: boolean;
};
type Actor = {
  id: number;
  label: string;
  origin: "self" | "reported" | "encounter";
  arrivedAt: number;
  basis: string;
};
type EventKind =
  | "explore"
  | "advance"
  | "obstacle"
  | "ask"
  | "accept"
  | "decline"
  | "share"
  | "encounter"
  | "introduce"
  | "condition_change"
  | "take_opportunity";
type Candidate = {
  kind: EventKind;
  actor: number;
  topic: number;
  other?: number;
  cause?: number;
  via?: number;
  action?: string;
  setting?: string;
};
type Event = Candidate & {
  id: number;
  day: number;
  text: string;
  previous: number[];
  before: number;
  after: number;
};
type Topic = {
  label: string;
  basis: string;
  affinity: number;
  prerequisite?: string;
  setting?: string;
};
export type Interaction = {
  lane: number;
  kind: EventKind;
  actor: string;
  other?: string;
  subject: string;
  transition: string;
  knownFacts: string[];
  previous: string[];
};
export type Development = {
  detail: string;
  followUp?: string;
  possibleAction?: string;
};
type ResolveInteractions = (
  beats: Interaction[],
) => Promise<Map<number, Development>>;
export type NaturalPath = ReturnType<typeof observePath>;
export type NaturalResult = ReturnType<typeof simulateNature>;

const tokens = new Intl.Segmenter("zh", { granularity: "word" });
function words(text: string) {
  return new Set(
    Array.from(tokens.segment(text.toLowerCase()))
      .filter((x) => x.isWordLike && x.segment.length > 1)
      .map((x) => x.segment),
  );
}
function randomChoice(seed: string, lane: number) {
  let sequence = 0;
  return (length: number) => {
    const limit = 2 ** 32 - (2 ** 32 % length);
    let draw: number;
    do {
      draw = createHash("sha256")
        .update([seed, lane, sequence++].join("/"))
        .digest()
        .readUInt32BE();
    } while (draw >= limit);
    return draw % length;
  };
}

// Take a speaker from a reported exchange. Describing a desired future is
// intentionally excluded from identity extraction.
export function reportedSpeakers(reality: string) {
  const names = new Set<string>();
  for (const match of reality.matchAll(
    /(?:^|[。；！？，,\n])\s*([\p{Script=Han}]{2,6}|[A-Z][a-z]{1,20})(?:昨天|今天|刚才|曾经|曾|刚)?(?:告诉我|跟我说|给我发|问我|向我提出|对我说|和我约定)/gu,
  )) {
    const label = match[1].replace(/(?:昨天|今天|刚才|曾经|曾|刚)$/u, "");
    if (label && !/[我你他她它们]|表示|希望|听说/u.test(label))
      names.add(label);
  }
  return [...names];
}
function topicsFor(input: NaturalInput): Topic[] {
  const goal = words(input.question);
  const statements = input.reality
    .split(/[。！？；;\n]+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const items = [...input.activities, ...statements].filter(
    (s) =>
      !/^(?:(?:参与者|参与人|在场者)[：:]|(?:全程独自|禁止外联|不得公开)$)/u.test(
        s,
      ),
  );
  const seen = new Set<string>();
  return (items.length ? items : statements)
    .flatMap((text) => {
      const basis = statements.find((s) => s.includes(text)) ?? text;
      // Keep a concrete object of work when the speaker stated one. A desired
      // future never enters the initial world as something that has happened.
      const phrase =
        /(?:我(?:们)?(?:正在|计划|打算|准备|想要|想|希望|需要|要)|目前正在|下一步要)([^，,。；;]{2,64})/u.exec(
          text,
        )?.[1] ?? text;
      const label = phrase.trim().slice(0, 100);
      if (!label || seen.has(label)) return [];
      seen.add(label);
      const affinity = [...words(text)].filter((w) => goal.has(w)).length;
      const dependency =
        /(?:还在等|还要等|要等|得等|必须等|需要等)([^。，；,]{2,36})[，,]?才(?:能|可以)([^。，；,]{2,48})/u.exec(
          basis,
        );
      return [
        {
          label: dependency?.[2] ?? label,
          basis,
          affinity,
          prerequisite: dependency?.[1],
          setting:
            /(?:我|我们)(?:已经|常常|经常|每天|每周|最近|刚刚|正在)?(?:参加了?|出席了?|加入了?|常去|常到|路过)([^，,。；;]{2,36})/u.exec(
              basis,
            )?.[1],
        },
      ];
    })
    .slice(0, 6);
}

function* evolve(
  input: NaturalInput,
  startingTopics: Topic[],
  seed: string,
  lane: number,
): Generator<Interaction, NaturalPath, Development | undefined> {
  const topics = startingTopics.slice();
  const choose = randomChoice(seed, lane);
  const actors: Actor[] = [
    {
      id: 0,
      label: "本人",
      origin: "self",
      arrivedAt: 0,
      basis: "用户阐述的现实",
    },
  ];
  for (const label of [...new Set(input.participants)]) {
    if (
      !label ||
      !input.reality.includes(label) ||
      ["我", "本人", "自己"].includes(label)
    )
      continue;
    actors.push({
      id: actors.length,
      label,
      origin: "reported",
      arrivedAt: 0,
      basis:
        input.reality.split(/[。；\n]/u).find((s) => s.includes(label)) ??
        label,
    });
  }
  const topicsState = topics.map((topic) => ({
    progress: 0,
    last: 0,
    open: 0,
    blocked: false,
    conditionPending: Boolean(topic.prerequisite),
  }));
  const knows = actors.map(
    (a) =>
      new Set(
        topics.flatMap((t, i) =>
          a.id === 0 || t.basis.includes(a.label) ? [i] : [],
        ),
      ),
  );
  // An edge carries the event at which contact became possible. A known
  // contact of the user does not automatically know the other contacts.
  const contacts = actors.map(() => new Map<number, number>());
  function connect(a: number, b: number, event: number) {
    contacts[a].set(b, event);
    contacts[b].set(a, event);
  }
  for (const actor of actors.slice(1)) connect(0, actor.id, 0);
  const requests: {
    actor: number;
    other: number;
    topic: number;
    event: number;
  }[] = [];
  const events: Event[] = [];
  const opportunities: Candidate[] = [];
  const visitedSettings = new Set<string>();
  const cooldown = Math.ceil(
    input.horizon * Math.max(0, Math.min(0.1, input.paceReduction)),
  );
  let nextInitiativeDay = 0;
  let constrainedTurns = 0;
  let cautiousTurns = 0;
  const privateSetting =
    /(?:全程独自|只能独自|不能(?:联系他人|接触外界|对外|公开)|不得(?:公开|外传)|不对外|拒绝公开|禁止外联|strictly alone|no outside contact)/iu.test(
      input.reality,
    );
  const tickCount = input.horizon === 30 ? 9 : 20;
  for (let tick = 0; tick < tickCount; tick++) {
    const day =
      1 +
      Math.floor(((tick + choose(1000) / 1000) * input.horizon) / tickCount);
    const candidates: Candidate[] = [];
    let excluded = false;
    let limitedExpansion = false;
    const add = (candidate: Candidate) => {
      if (
        candidate.actor === 0 &&
        day < nextInitiativeDay &&
        ["advance", "share", "ask", "take_opportunity"].includes(candidate.kind)
      )
        excluded = true;
      else if (
        input.cautiousExpansion &&
        candidate.actor === 0 &&
        candidate.kind === "share" &&
        topicsState[candidate.topic].blocked
      )
        limitedExpansion = true;
      else candidates.push(candidate);
    };
    for (const [topic, state] of topicsState.entries()) {
      if (state.progress >= 3) continue;
      if (state.conditionPending)
        add({ kind: "condition_change", actor: 0, topic });
      for (const actor of actors) {
        if (!knows[actor.id].has(topic)) continue;
        add({ kind: "explore", actor: actor.id, topic });
        if (!state.blocked && !state.conditionPending)
          add({ kind: "advance", actor: actor.id, topic });
        if (state.progress > 0 && !state.blocked)
          add({ kind: "obstacle", actor: actor.id, topic });
        if (!privateSetting && !state.open && actors.length < 10)
          add({ kind: "share", actor: actor.id, topic });
        for (const otherId of contacts[actor.id].keys()) {
          if (
            privateSetting &&
            /全程独自|只能独自|不能联系他人|禁止外联|strictly alone|no outside contact/iu.test(
              input.reality,
            )
          )
            continue;
          const other = actors[otherId];
          if (
            !requests.some(
              (r) =>
                r.topic === topic &&
                r.actor === actor.id &&
                r.other === other.id,
            )
          )
            add({
              kind: "ask",
              actor: actor.id,
              other: other.id,
              topic,
              cause: contacts[actor.id].get(other.id) || undefined,
            });
          if (privateSetting || !knows[other.id].has(topic)) continue;
          for (const peer of contacts[other.id].keys()) {
            if (peer !== actor.id && !contacts[actor.id].has(peer))
              add({
                kind: "introduce",
                actor: other.id,
                other: actor.id,
                via: peer,
                topic,
              });
          }
        }
      }
      const setting = topics[topic].setting;
      if (
        !privateSetting &&
        setting &&
        !visitedSettings.has(setting) &&
        actors.length < 10
      ) {
        add({ kind: "encounter", actor: 0, topic, setting });
      }
      if (state.open && actors.length < 10) {
        const invitation = events[state.open - 1];
        add({
          kind: "encounter",
          actor: invitation.actor,
          topic,
          cause: state.open,
        });
      }
    }
    for (const option of opportunities) {
      const state = topicsState[option.topic];
      if (state.progress < 3 && !state.blocked && !state.conditionPending)
        add(option);
    }
    for (const request of requests) {
      if (topicsState[request.topic].progress >= 3) continue;
      for (const kind of ["accept", "decline"] as const)
        add({
          kind,
          actor: request.other,
          other: request.actor,
          topic: request.topic,
          cause: request.event,
        });
    }
    if (excluded) constrainedTurns++;
    if (limitedExpansion) cautiousTurns++;
    if (!candidates.length) break;
    const c = candidates[choose(candidates.length)];
    const state = topicsState[c.topic],
      anchor = topics[c.topic];
    const id = events.length + 1,
      before = state.progress,
      who = actors[c.actor].label;
    const other = c.other === undefined ? "" : actors[c.other].label;
    const subject = "「" + anchor.label + "」";
    let text: string;
    const previous = [
      ...new Set(
        [
          state.last,
          c.cause,
          c.via === undefined ? 0 : contacts[c.actor].get(c.via),
          c.other === undefined ? 0 : contacts[c.actor].get(c.other),
          actors[c.actor].arrivedAt,
          c.other === undefined ? 0 : actors[c.other].arrivedAt,
        ].filter((n): n is number => Boolean(n)),
      ),
    ];
    switch (c.kind) {
      case "take_opportunity":
        opportunities.splice(opportunities.indexOf(c), 1);
        state.progress++;
        text = who + "尝试了此前出现的一种做法：" + c.action + "。";
        break;
      case "condition_change":
        state.conditionPending = false;
        text =
          "在这条走向里，此前等待的条件「" +
          anchor.prerequisite +
          "」在此时满足，" +
          subject +
          "从此时起可以尝试。";
        break;
      case "explore":
        text = state.blocked
          ? who + "重新梳理" + subject + "的卡点，找到可以继续尝试的切入点。"
          : who + "重新核对" + subject + "的情况，暂时没有进一步推进。";
        state.blocked = false;
        break;
      case "advance":
        state.progress++;
        text =
          who +
          "就" +
          subject +
          [
            "",
            "做了第一次尝试。",
            "在上一次尝试的基础上又推进了一步。",
            "完成了这一轮尝试，可以观察实际反馈。",
          ][state.progress];
        break;
      case "obstacle":
        state.blocked = true;
        text =
          who + "在推进" + subject + "时碰到阻碍，后续尝试需要先解决这个卡点。";
        break;
      case "ask":
        requests.push({
          actor: c.actor,
          other: c.other!,
          topic: c.topic,
          event: id,
        });
        knows[c.other!].add(c.topic);
        text = who + "就" + subject + "向" + other + "发起沟通，回应尚未确定。";
        break;
      case "accept":
      case "decline":
        requests.splice(
          requests.findIndex((r) => r.event === c.cause),
          1,
        );
        if (c.kind === "accept" && !state.conditionPending) {
          state.progress = Math.min(3, state.progress + 1);
          state.blocked = false;
        }
        text =
          who +
          (c.kind === "accept" ? "回应了" : "暂时没有接下") +
          other +
          "关于" +
          subject +
          "的请求，" +
          (c.kind === "accept"
            ? state.conditionPending
              ? "双方愿意协作，仍需等外部条件满足。"
              : "双方推进了一次协作。"
            : "这次协作未能接续。");
        break;
      case "introduce":
        connect(c.other!, c.via!, id);
        knows[c.via!].add(c.topic);
        text =
          who +
          "围绕" +
          subject +
          "把" +
          other +
          "介绍给" +
          actors[c.via!].label +
          "，两人此后可以直接交流。";
        break;
      case "share":
        state.open = id;
        text =
          who + "把" + subject + "带到新的交流场合，是否有人回应仍然未知。";
        break;
      case "encounter": {
        const label =
          "新接触者" +
          (actors.filter((a) => a.origin === "encounter").length + 1);
        c.other = actors.length;
        actors.push({
          id: c.other,
          label,
          origin: "encounter",
          arrivedAt: id,
          basis: c.setting ? anchor.basis : "此次接触来自事件 " + c.cause,
        });
        knows.push(new Set([c.topic]));
        contacts.push(new Map());
        connect(c.actor, c.other, id);
        if (c.setting) {
          visitedSettings.add(c.setting);
          text =
            who +
            "在「" +
            c.setting +
            "」与" +
            label +
            "有过一次交流。这次相遇让双方此后可以直接联系。";
          break;
        }
        state.open = 0;
        text =
          label +
          "回应了" +
          who +
          "此前分享的" +
          subject +
          "，双方由此建立了第一次联系。";
        break;
      }
    }
    if (
      c.actor === 0 &&
      ["advance", "share", "ask", "take_opportunity"].includes(c.kind)
    )
      nextInitiativeDay = day + cooldown;
    if (tick % Math.ceil(tickCount / 3) === 0) {
      const development = yield {
        lane,
        kind: c.kind,
        actor: c.kind === "condition_change" ? "外部条件" : who,
        other: c.other === undefined ? undefined : actors[c.other].label,
        subject: anchor.label,
        transition: text,
        knownFacts: [...knows[c.actor]].map((index) => topics[index].label),
        previous: events
          .filter(
            (e) =>
              e.actor === c.actor || e.other === c.actor || e.via === c.actor,
          )
          .slice(-4)
          .map((e) => e.text),
      };
      if (development) {
        text = development.detail;
        if (development.possibleAction && c.kind !== "condition_change") {
          opportunities.push({
            kind: "take_opportunity",
            actor: c.actor,
            other: c.other,
            topic: c.topic,
            cause: id,
            action: development.possibleAction,
          });
        }
        if (
          development.followUp &&
          topics.length < 9 &&
          !topics.some((t) => t.label === development.followUp)
        ) {
          const index = topics.length;
          topics.push({
            label: development.followUp,
            basis: "本路径模拟事件 " + id,
            affinity: anchor.affinity,
          });
          topicsState.push({
            progress: 0,
            last: id,
            open: 0,
            blocked: false,
            conditionPending: false,
          });
          knows[c.actor].add(index);
          if (c.other !== undefined) knows[c.other].add(index);
        }
      }
    }
    events.push({
      ...c,
      id,
      day,
      text,
      previous,
      before,
      after: state.progress,
    });
    state.last = id;
  }
  const focal = topics.map((t, i) => ({
    topic: t.label,
    affinity: t.affinity,
    progress: topicsState[i].progress,
    blocked: topicsState[i].blocked,
    last: topicsState[i].last,
  }));
  return observePath(
    input.question,
    actors,
    events,
    constrainedTurns,
    cautiousTurns,
    focal,
  );
}

function observePath(
  question: string,
  actors: Actor[],
  events: Event[],
  constrainedTurns: number,
  cautiousTurns: number,
  focal: {
    topic: string;
    affinity: number;
    progress: number;
    blocked: boolean;
    last: number;
  }[],
) {
  const social =
    /(?:遇到|遇见|碰到|见到)[^？?。]{0,8}(?:谁|人|朋友)|结识|认识谁|什么人|哪些人|新朋友|who.{0,16}(meet|encounter)/i.test(
      question,
    );
  const observer =
    actors.find((a) => a.origin === "reported" && question.startsWith(a.label))
      ?.id ?? 0;
  const entirePath = /场景中|过程中|全局|所有人/.test(question);
  const encounters = events.filter((e) => {
    if (e.kind === "encounter") return entirePath || e.actor === observer;
    return (
      e.kind === "introduce" &&
      (entirePath || e.other === observer || e.via === observer)
    );
  });
  const target = focal
    .filter((t) => t.last)
    .sort((a, b) => b.affinity - a.affinity || b.last - a.last)[0];
  const turning = events.filter(
    (e) => e.kind === "accept" || e.kind === "decline" || e.kind === "obstacle",
  );
  const relevant = target
    ? events.filter((e) => e.topic === focal.indexOf(target))
    : [];
  const last =
    turning.filter((e) => relevant.includes(e)).at(-1) ?? relevant.at(-1);
  const observation = social
    ? {
        text: encounters.length
          ? "这条走向中出现了 " +
            encounters.length +
            " 次新接触。最近一次是：" +
            encounters.at(-1)!.text
          : "在这个时间窗口内，这条走向没有产生新的接触。",
        events: encounters.map((e) => e.id),
      }
    : {
        text: last
          ? (target?.affinity
              ? "围绕你关注的问题，"
              : "现有材料不足以直接判断这个问题。这条路径里可以观察到：") +
            last.text
          : "现有条件没有产生可以回答这个问题的模拟事件。",
        events: last ? [last.id] : [],
      };
  return {
    actors,
    events,
    constrainedTurns,
    cautiousTurns,
    focal,
    observation,
  };
}

function world(input: NaturalInput, seed: string) {
  const topics = topicsFor(input);
  return {
    topics,
    lanes: [0, 1, 2].map((lane) => evolve(input, topics, seed, lane)),
  };
}
function result(input: NaturalInput, topics: Topic[], paths: NaturalPath[]) {
  return {
    version: "natural-v1" as const,
    question: input.question,
    topics,
    horizon: input.horizon,
    paths,
  };
}
export function simulateNature(input: NaturalInput, seed: string) {
  const { topics, lanes } = world(input, seed);
  return result(
    input,
    topics,
    lanes.map((lane) => {
      let next = lane.next();
      while (!next.done) next = lane.next(undefined);
      return next.value;
    }),
  );
}

// Resolve a wave of independent interactions from their path-local histories.
export async function simulateWithDevelopments(
  input: NaturalInput,
  seed: string,
  resolve: ResolveInteractions,
) {
  const { topics, lanes } = world(input, seed);
  const turns = lanes.map((lane) => lane.next());
  let accepted = 0;
  while (turns.some((turn) => !turn.done)) {
    const beats = turns.flatMap((turn) => (turn.done ? [] : [turn.value]));
    const developments = await resolve(beats);
    for (const beat of beats) {
      const next = developments.get(beat.lane);
      if (next) accepted++;
      turns[beat.lane] = lanes[beat.lane].next(next);
    }
  }
  return {
    run: result(
      input,
      topics,
      turns.map((turn) => {
        if (!turn.done) throw new Error("unfinished natural simulation");
        return turn.value;
      }),
    ),
    accepted,
  };
}
