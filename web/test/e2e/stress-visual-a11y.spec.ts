// File: web/test/e2e/stress-visual-a11y.spec.ts
// hackathon-stress Phase 3: every public route at 320, 768, 1024, 1440 and 1920 px. Sideways overflow, accessible names on
// every interactive element, labelled inputs, image alt text, one h1, a language, and a visible focus ring when tabbing.
// Reads only, no wallet. Screenshots go to STRESS_SHOTS (default test-results/stress-shots). Contrast is pinned separately
// by test/design-contrast.test.ts (design-owned).
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/loans", "/borrow", "/evidence", "/tour", "/loan/0x8cda928514d6f03a2f3b6d0c592bd45c92218300", "/census", "/proof", "/demo", "/keeper", "/app/borrow", "/app/pledge", "/app/rescue", "/status-truth", "/rescue/0x85dc8944ED69055938B61a5b6478045Dffca47dF", "/skin"];
const WIDTHS = [320, 768, 1024, 1440, 1920];
const SHOTS = process.env.STRESS_SHOTS ?? join(process.cwd(), "test-results", "stress-shots");

for (const width of WIDTHS) {
  test(`visual and a11y at ${width} px`, async ({ page }) => {
    test.setTimeout(180_000);
    mkdirSync(SHOTS, { recursive: true });
    await page.setViewportSize({ width, height: width < 768 ? 740 : 900 });
    const problems: string[] = [];
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      // pages that read the chain first show a loading skeleton; give the read time to land before judging structure
      await page.locator("h1").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
      const name = route === "/" ? "home" : route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40);
      await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: false });
      const r = await page.evaluate(() => {
        const out: string[] = [];
        const doc = document.documentElement;
        if (doc.scrollWidth > window.innerWidth + 1) {
          const wide = [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}`);
          out.push(`overflow ${doc.scrollWidth}>${window.innerWidth} (${wide.join(", ")})`);
        }
        if (!doc.lang) out.push("no html lang");
        const h1 = document.querySelectorAll("h1").length;
        if (h1 !== 1) out.push(`${h1} h1 elements`);
        for (const el of document.querySelectorAll<HTMLElement>("a, button, [role=button]")) {
          // textContent, not innerText: links inside a closed <details> are content-visibility hidden, so innerText reads ""
          const label = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").trim();
          const hasImgAlt = [...el.querySelectorAll("img, svg")].some((i) => (i.getAttribute("alt") ?? i.getAttribute("aria-label") ?? "").trim());
          if (!label && !hasImgAlt && el.offsetParent !== null) out.push(`unnamed ${el.tagName.toLowerCase()} ${el.outerHTML.slice(0, 60)}`);
        }
        for (const el of document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]), select, textarea")) {
          const labelled = el.closest("label") || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || (el.id && document.querySelector(`label[for="${el.id}"]`));
          if (!labelled) out.push(`unlabelled ${el.tagName.toLowerCase()}`);
        }
        for (const img of document.querySelectorAll("img")) if (img.getAttribute("alt") === null) out.push(`img without alt ${img.src.slice(-40)}`);
        return out;
      });
      // keyboard: the first few tab stops each show a focus indicator
      await page.keyboard.press("Tab");
      for (let i = 0; i < 4; i++) {
        const ring = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return "none";
          const s = getComputedStyle(el);
          const visible = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
          return visible ? "ok" : `no focus ring on ${el.tagName.toLowerCase()} ${el.textContent?.trim().slice(0, 30) ?? ""}`;
        });
        if (ring !== "ok" && ring !== "none") r.push(ring);
        await page.keyboard.press("Tab");
      }
      for (const p of r) problems.push(`${route} @${width}: ${p}`);
    }
    console.log(JSON.stringify({ width, problems }));
    expect(problems, problems.join("\n")).toEqual([]);
  });
}
