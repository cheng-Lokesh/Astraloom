import { afterEach, expect, it, vi } from "vitest";
import { contextualInteractions } from "./developments.server";
import { callDeepSeekChatCompletions } from "@/lib/llm/llm-gateway";
import type { Interaction } from "./engine";
import type { SeedContextDraft } from "@/types/seed-context";
vi.mock("@/lib/llm/llm-gateway", () => ({
  callDeepSeekChatCompletions: vi.fn(),
}));
const draft: SeedContextDraft = {
  id: "local-test",
  questionText: "这件事最后能成吗？",
  situationSummary: "只有本人知道的一段往事",
  trackType: "crossroad",
  timeWindow: "30_days",
  status: "submitted",
  keyPeopleText: "",
  privacyAck: true,
  locale: "zh",
  createdAt: "",
  updatedAt: "",
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("gives the provider only one actor's visible facts and one path's past interactions per request", async () => {
  vi.stubEnv("LLM_ENABLED", "true");
  vi.stubEnv("DEEPSEEK_API_KEY", "test-fixture");
  const beats: Interaction[] = ["阿禾", "白桐"].map((actor, lane) => ({
    lane,
    kind: "explore",
    actor,
    subject: "整理散页",
    transition: actor + "翻阅散页。",
    knownFacts: ["纸张受潮"],
    previous: ["路径记录" + lane],
  }));
  vi.mocked(callDeepSeekChatCompletions).mockImplementation(
    async ({ messages }) => {
      const input = JSON.parse(messages[1].content).interaction as Interaction;
      expect(messages[1].content).not.toContain("路径记录" + (1 - input.lane));
      expect(messages[1].content).not.toContain(draft.situationSummary);
      return {
        ok: true,
        model: "fixture",
        content: JSON.stringify({
          detail:
            input.lane === 0
              ? "阿禾发现页边有两份指法记录。"
              : "另一人直接拿走了琴谱。",
          possibleAction: "把指法与手稿逐页对照",
          followUp: null,
        }),
      };
    },
  );
  const resolve = contextualInteractions(draft)!;
  const options = await resolve(beats);
  expect(options.get(0)?.possibleAction).toBe("把指法与手稿逐页对照");
  expect(options.has(1)).toBe(false);
  expect(callDeepSeekChatCompletions).toHaveBeenCalledTimes(2);
});
it("uses the local engine without a configured provider", () => {
  vi.stubEnv("LLM_ENABLED", "false");
  expect(contextualInteractions(draft)).toBeNull();
  expect(callDeepSeekChatCompletions).not.toHaveBeenCalled();
});
