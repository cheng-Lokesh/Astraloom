import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "@/components/language-provider";
import ScenePage from "./page";

vi.mock("next/navigation", () => ({ usePathname: () => "/app/new/scene" }));

describe("Decision templates in the C-end workspace", () => {
  it("offers three editable scenarios, a blank intake and independent long-term observation", () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ScenePage)));
    for (const path of ["/app/new/intake?preset=career", "/app/new/intake?preset=collab", "/app/new/intake?preset=relationship", "/app/new/intake"]) {
      expect(html).toContain(`href="${path}"`);
    }
    expect(html).toContain('href="/app/new/life-climate"');
    expect(html).not.toContain('href="/app/reality-profile"');
  });
});
