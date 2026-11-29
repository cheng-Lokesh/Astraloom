import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const location = vi.hoisted(() => ({ pathname: "/app/dashboard", locale: "zh" }));
vi.mock("next/navigation", () => ({ usePathname: () => location.pathname }));
vi.mock("@/components/language-provider", () => ({ useLanguage: () => ({ locale: location.locale }) }));
vi.mock("@/components/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/localized-text-layer", () => ({ LocalizedTextLayer: () => null }));

import { AppShell } from "./app-shell";

function render(mode: "formal" | "isolated" = "formal") {
  // eslint-disable-next-line react/no-children-prop
  return renderToStaticMarkup(createElement(AppShell, { navigation: mode, children: createElement("main", { id: "main-content" }, "Page content") }));
}

const routes = ["/app/dashboard", "/app/simulation/running", "/app/compare", "/app/agents", "/app/evidence",
  "/app/actions", "/app/archive", "/app/settings"];

describe("Consumer workspace navigation", () => {
  beforeEach(() => { location.pathname = "/app/dashboard"; location.locale = "zh"; });

  it("offers the same eight modules in the responsive sidebar", () => {
    const html = render();
    const sidebar = html.match(/<aside[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "";
    for (const href of routes) expect(sidebar).toContain(`href="${href}"`);
    expect(sidebar).toContain("Astraloom");
    expect(html).toMatch(/aria-controls="workspace-navigation" aria-expanded="false"/);
    expect(sidebar).not.toMatch(/reality-profile|life-climate|\/app\/new\/(people|graph|agents)|LIVE/);
  });

  it("highlights the 3D studio when showing its saved result", () => {
    location.pathname = "/app/simulation/result";
    expect(render()).toMatch(/<a(?=[^>]*href="\/app\/simulation\/running")(?=[^>]*aria-current="page")[^>]*>/);
  });

  it("keeps similarly prefixed routes inactive", () => {
    location.pathname = "/app/archive-other";
    expect(render()).not.toContain('aria-current="page"');
  });

  it("supports English labels without changing destination URLs", () => {
    location.locale = "en";
    const html = render();
    expect(html).toContain("Decision desk");
    expect(html).toContain("Branch lab");
    for (const href of routes) expect(html).toContain(`href="${href}"`);
  });

  it("preserves one main landmark and keeps isolated pages free of workspace tools", () => {
    const html = render("isolated");
    expect(html).not.toMatch(/<nav|<aside|<dialog|href="\/app\//);
    expect(html).toContain("app-cinematic-main");
    expect(html.match(/<main(?:\s|>)/g)).toHaveLength(1);
    expect(render().match(/<main(?:\s|>)/g)).toHaveLength(1);
  });
});
