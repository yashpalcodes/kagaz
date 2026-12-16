import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "screenshots");

// Chrome needs one "wide" and one "narrow" screenshot for the richer install dialog.
// Sizes must stay within 320-3840 px per side and an aspect ratio of at most 2.3:1.
const SHOTS = [
  { file: "wide.png", width: 1280, height: 720 },
  { file: "narrow.png", width: 540, height: 960 },
] as const;

mkdirSync(OUT, { recursive: true });

const server = await createServer({
  root: ROOT,
  server: { port: 5199, strictPort: true },
  logLevel: "error",
});
await server.listen();
const url = server.resolvedUrls?.local[0] ?? "http://localhost:5199/";

const browser = await chromium.launch();
try {
  for (const shot of SHOTS) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: 1,
      locale: "en-IN",
    });
    const page = await context.newPage();

    // The backend is not needed: the health check is answered here.
    await page.route("**/api/health", (route) => route.fulfill({ json: { status: "ok" } }));

    await page.goto(url);
    await page.getByText("Service connected").waitFor();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(OUT, shot.file) });
    console.log(`wrote public/screenshots/${shot.file} (${shot.width}x${shot.height})`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
