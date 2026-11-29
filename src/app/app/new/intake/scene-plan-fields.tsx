"use client";

import { Button } from "@/components/ui-foundation";
import type {
  ScenePath,
  ScenePlan,
  SceneResource,
  SceneStep,
} from "@/lib/auto-simulate/scene-plan";

const field = "mf-input mt-1 block w-full min-w-0 p-2";
const newPath = (): ScenePath => ({
  label: "",
  steps: [{ kind: "action", text: "" }],
});
type Kind = SceneStep["kind"];
function newStep(kind: Kind): SceneStep {
  switch (kind) {
    case "action":
      return { kind, text: "" };
    case "ask":
      return { kind, text: "", person: "" };
    case "response":
      return { kind, signal: "neutral" };
    case "spend":
      return { kind, resourceIndex: 0, amount: 0 };
  }
}
export function ScenePlanFields({
  plan,
  change,
  people,
  condition,
  maxSteps,
  disabled,
}: {
  plan: ScenePlan;
  change: (plan: ScenePlan) => void;
  people: string[];
  condition?: string;
  maxSteps: number;
  disabled: boolean;
}) {
  const updatePath = (index: number, path: ScenePath) =>
    change({
      ...plan,
      paths: plan.paths.map((p, i) => (i === index ? path : p)),
    });
  const resources = plan.resources ?? [];
  const updateResource = (index: number, resource: SceneResource) =>
    change({
      ...plan,
      resources: resources.map((current, i) =>
        i === index ? resource : current,
      ),
    });
  function removeResource(index: number) {
    change({
      ...plan,
      resources: resources.filter((_, i) => i !== index),
      paths: plan.paths.map((path) => ({
        ...path,
        steps: path.steps.map((step) =>
          step.kind !== "spend" || step.resourceIndex < index
            ? step
            : {
                ...step,
                resourceIndex:
                  step.resourceIndex === index ? -1 : step.resourceIndex - 1,
              },
        ),
      })),
    });
  }
  return (
    <fieldset className="space-y-4" disabled={disabled}>
      <legend>你想试哪些做法？</legend>
      <p className="text-sm">
        每条路径单独运行。可以只写自己的行动，也可以加入询问、对方可能的回应或资源投入。
      </p>
      {resources.map((resource, index) => (
        <fieldset key={index} className="grid gap-2 sm:grid-cols-2">
          <legend>资源 {index + 1}</legend>
          <label>
            资源名称
            <input
              className={field}
              maxLength={80}
              value={resource.label}
              onChange={(e) =>
                updateResource(index, { ...resource, label: e.target.value })
              }
            />
          </label>
          <label>
            资源类型
            <select
              className={field}
              value={resource.resourceType}
              onChange={(e) =>
                updateResource(index, {
                  ...resource,
                  resourceType: e.target.value as SceneResource["resourceType"],
                })
              }
            >
              <option value="time">时间</option>
              <option value="budget">可用预算或物资</option>
              <option value="position_availability">容量或名额</option>
              <option value="information">信息</option>
            </select>
          </label>
          <label>
            可用数量
            <input
              className={field}
              type="number"
              step="any"
              value={resource.available || ""}
              onChange={(e) =>
                updateResource(index, {
                  ...resource,
                  available: Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            计量单位
            <input
              className={field}
              maxLength={32}
              value={resource.unit}
              onChange={(e) =>
                updateResource(index, { ...resource, unit: e.target.value })
              }
            />
          </label>
          <Button type="button" onClick={() => removeResource(index)}>
            移除这项资源
          </Button>
        </fieldset>
      ))}
      {resources.length < 8 && (
        <Button
          type="button"
          onClick={() =>
            change({
              ...plan,
              resources: [
                ...resources,
                { label: "", unit: "", resourceType: "budget", available: 0 },
              ],
            })
          }
        >
          添加要计算的资源
        </Button>
      )}
      {plan.paths.map((path, i) => {
        const setStep = (n: number, step: SceneStep) =>
          updatePath(i, {
            ...path,
            steps: path.steps.map((s, j) => (j === n ? step : s)),
          });
        return (
          <fieldset
            key={i}
            className="space-y-3 border border-[var(--astral-hair)] p-3"
          >
            <legend>{i === 0 ? "当前做法" : "备选做法 " + i}</legend>
            <label>
              做法名称
              <input
                className={field}
                maxLength={100}
                value={path.label}
                onChange={(e) => {
                  const label = e.target.value;
                  const steps = path.steps.map((s, n) =>
                    n === 0 && s.kind === "action" && s.text === path.label
                      ? { ...s, text: label }
                      : s,
                  );
                  updatePath(i, { label, steps });
                }}
              />
            </label>
            {path.steps.map((step, n) => (
              <div key={n} className="space-y-2">
                <label>
                  第 {n + 1} 步
                  <select
                    className={field}
                    value={step.kind}
                    onChange={(e) =>
                      setStep(n, newStep(e.target.value as Kind))
                    }
                  >
                    <option value="action">自己的行动</option>
                    <option value="ask" disabled={!people.length}>
                      向参与者询问
                    </option>
                    <option
                      value="response"
                      disabled={path.steps[n - 1]?.kind !== "ask"}
                    >
                      假设上一步的对方回应
                    </option>
                    <option value="spend" disabled={!resources.length}>
                      投入资源
                    </option>
                  </select>
                </label>
                {step.kind === "ask" && (
                  <label>
                    询问谁
                    <select
                      className={field}
                      value={step.person}
                      onChange={(e) =>
                        setStep(n, { ...step, person: e.target.value })
                      }
                    >
                      <option value="">选择已确认的人物</option>
                      {people.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {(step.kind === "action" || step.kind === "ask") && (
                  <label>
                    {step.kind === "action" ? "具体行动" : "要问的内容"}
                    <input
                      className={field}
                      maxLength={240}
                      value={step.text}
                      onChange={(e) =>
                        setStep(n, { ...step, text: e.target.value })
                      }
                    />
                  </label>
                )}
                {step.kind === "response" && (
                  <label>
                    本次想检验的回应
                    <select
                      className={field}
                      value={step.signal}
                      onChange={(e) =>
                        setStep(n, {
                          ...step,
                          signal: e.target.value as typeof step.signal,
                        })
                      }
                    >
                      <option value="neutral">暂未表态</option>
                      <option value="positive">支持</option>
                      <option value="negative">反对</option>
                    </select>
                  </label>
                )}
                {step.kind === "spend" && (
                  <div>
                    <label>
                      投入哪项资源
                      <select
                        className={field}
                        value={step.resourceIndex}
                        onChange={(e) =>
                          setStep(n, {
                            ...step,
                            resourceIndex: Number(e.target.value),
                          })
                        }
                      >
                        <option value={-1}>请选择资源</option>
                        {resources.map((resource, i) => (
                          <option key={i} value={i}>
                            {resource.label || "资源 " + (i + 1)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      投入数量（{resources[step.resourceIndex]?.unit}）
                      <input
                        className={field}
                        type="number"
                        step="any"
                        value={step.amount || ""}
                        onChange={(e) =>
                          setStep(n, {
                            ...step,
                            amount: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                )}
                {condition && step.kind !== "response" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={step.whileCondition === condition}
                      onChange={(e) =>
                        setStep(n, {
                          ...step,
                          whileCondition: e.target.checked
                            ? condition
                            : undefined,
                        })
                      }
                    />{" "}
                    仅在「{condition}」成立时执行
                  </label>
                )}
                {path.steps.length > 1 && (
                  <Button
                    type="button"
                    onClick={() =>
                      updatePath(i, {
                        ...path,
                        steps: path.steps.filter((_, j) => j !== n),
                      })
                    }
                  >
                    移除这一步
                  </Button>
                )}
              </div>
            ))}
            {path.steps.length < maxSteps && (
              <Button
                type="button"
                onClick={() =>
                  updatePath(i, {
                    ...path,
                    steps: [...path.steps, newStep("action")],
                  })
                }
              >
                添加下一步
              </Button>
            )}
            {i > 0 && (
              <Button
                type="button"
                onClick={() =>
                  change({
                    ...plan,
                    paths: plan.paths.filter((_, j) => j !== i),
                  })
                }
              >
                移除这条路径
              </Button>
            )}
          </fieldset>
        );
      })}
      {plan.paths.length < 3 && (
        <Button
          type="button"
          onClick={() => change({ ...plan, paths: [...plan.paths, newPath()] })}
        >
          添加另一种做法
        </Button>
      )}
    </fieldset>
  );
}
