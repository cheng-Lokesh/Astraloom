import { chromium } from "playwright";

export const testBrowserExecutable = process.env.CODEX_BROWSER_EXECUTABLE || chromium.executablePath();
