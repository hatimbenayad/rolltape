import { chromium } from "playwright";
import { DEFAULT_VIEWPORT, HttpUrlSchema } from "../schema/index.js";
import { readProjectContext } from "./project-context.js";
import { scoreElement } from "./salience.js";
import type { RawDomCandidate } from "./salience.js";
import { DiscoveryError } from "./types.js";
import type { DiscoverOptions, DiscoveryResult } from "./types.js";

interface PageInspectionPayload {
  title: string;
  description?: string;
  headings: string[];
  pageHeight: number;
  candidates: RawDomCandidate[];
}

// Pure browser script string so bundlers/transpilers (tsup/tsx/esbuild)
// can never inject Node-side helpers like __name into Playwright evaluate().
const INSPECT_DOM_SCRIPT = `(() => {
  function escapeAttr(value) {
    return value.replace(/\\\\/g, "\\\\\\\\").replace(/"/g, '\\\\"');
  }

  function cssEscape(value) {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
      return CSS.escape(value);
    }
    return value.replace(/[^a-zA-Z0-9_-]/g, "\\\\$&");
  }

  function isUnique(selector) {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  }

  function buildSelector(el) {
    const testId = el.getAttribute("data-testid") || el.getAttribute("data-test-id");
    if (testId) {
      const attr = el.hasAttribute("data-testid") ? "data-testid" : "data-test-id";
      const sel = "[" + attr + '="' + escapeAttr(testId) + '"]';
      if (isUnique(sel)) {
        return { selector: sel, hasTestId: true, hasId: false };
      }
    }

    const id = el.getAttribute("id");
    if (id && id.trim().length > 0) {
      const sel = "#" + cssEscape(id.trim());
      if (isUnique(sel)) {
        return { selector: sel, hasTestId: false, hasId: true };
      }
    }

    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel && ariaLabel.trim().length > 0 && ariaLabel.trim().length <= 60) {
      const sel = el.tagName.toLowerCase() + '[aria-label="' + escapeAttr(ariaLabel.trim()) + '"]';
      if (isUnique(sel)) {
        return { selector: sel, hasTestId: false, hasId: false };
      }
    }

    const nameAttr = el.getAttribute("name");
    if (nameAttr && nameAttr.trim().length > 0) {
      const sel = el.tagName.toLowerCase() + '[name="' + escapeAttr(nameAttr.trim()) + '"]';
      if (isUnique(sel)) {
        return { selector: sel, hasTestId: false, hasId: false };
      }
    }

    const segments = [];
    let current = el;
    while (current && current !== document.body && segments.length < 5) {
      const tag = current.tagName.toLowerCase();
      const currentId = current.getAttribute("id");
      if (currentId && isUnique("#" + cssEscape(currentId))) {
        segments.unshift("#" + cssEscape(currentId));
        break;
      }
      const parentEl = current.parentElement;
      if (!parentEl) {
        segments.unshift(tag);
        break;
      }
      const siblings = Array.from(parentEl.children).filter(
        (child) => child.tagName === current.tagName
      );
      const idx = siblings.indexOf(current) + 1;
      segments.unshift(siblings.length > 1 ? tag + ":nth-of-type(" + idx + ")" : tag);
      current = parentEl;
    }
    return { selector: segments.join(" > "), hasTestId: false, hasId: false };
  }

  const title = document.title.trim();
  const metaEl = document.querySelector('meta[name="description"]');
  const description = (metaEl && metaEl.getAttribute("content") && metaEl.getAttribute("content").trim()) || undefined;

  const headings = Array.from(document.querySelectorAll("h1, h2"))
    .map((h) => (h.textContent || "").replace(/\\s+/g, " ").trim())
    .filter((text) => text.length > 0)
    .slice(0, 6);

  const query =
    'button, a[href], [role="button"], [role="tab"], [role="switch"], input:not([type="hidden"]), textarea, select, [data-testid]';
  const nodes = Array.from(document.querySelectorAll(query));
  const seenSelectors = new Set();
  const candidates = [];

  for (const node of nodes) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.disabled || node.getAttribute("aria-disabled") === "true") continue;

    const style = window.getComputedStyle(node);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number.parseFloat(style.opacity) <= 0.05
    ) {
      continue;
    }

    const rect = node.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) continue;

    const built = buildSelector(node);
    if (!built.selector || seenSelectors.has(built.selector)) continue;
    seenSelectors.add(built.selector);

    const rawLabel =
      node.getAttribute("aria-label") ||
      node.placeholder ||
      node.innerText ||
      node.textContent ||
      node.getAttribute("title") ||
      node.getAttribute("name") ||
      "";
    const label = rawLabel.replace(/\\s+/g, " ").trim().slice(0, 80);
    if (!label && node.tagName.toLowerCase() !== "input") continue;

    const inViewport =
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth;

    const classStr = typeof node.className === "string" ? node.className : "";
    const isPrimaryStyled =
      /\\b(primary|cta|btn-primary|accent|submit)\\b/i.test(classStr) ||
      node.getAttribute("type") === "submit";
    const inNav = node.closest("nav, header") !== null;

    const tagLower = node.tagName.toLowerCase();
    const inputType = tagLower === "input" ? (node.getAttribute("type") || "text").toLowerCase() : undefined;
    const placeholder =
      tagLower === "input" || tagLower === "textarea"
        ? node.getAttribute("placeholder") || undefined
        : undefined;

    candidates.push({
      selector: built.selector,
      tag: tagLower,
      role: node.getAttribute("role") || tagLower,
      label: label || placeholder || "Input",
      boundingBox: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      inViewport,
      hasTestId: built.hasTestId,
      hasId: built.hasId,
      isPrimaryStyled,
      inNav,
      inputType,
      placeholder,
    });
  }

  return {
    title,
    description,
    headings,
    pageHeight: Math.max(
      document.documentElement.scrollHeight,
      (document.body && document.body.scrollHeight) || 0,
      window.innerHeight
    ),
    candidates,
  };
})()`;

export async function discoverApp(options: DiscoverOptions): Promise<DiscoveryResult> {
  const urlCheck = HttpUrlSchema.safeParse(options.url);
  if (!urlCheck.success) {
    throw new DiscoveryError(
      options.url,
      `Invalid target URL "${options.url}": must be a valid http:// or https:// address.`,
    );
  }

  const url = urlCheck.data;
  const viewportWidth = options.viewport?.width ?? DEFAULT_VIEWPORT.width;
  const viewportHeight = options.viewport?.height ?? DEFAULT_VIEWPORT.height;
  const deviceScaleFactor = options.viewport?.deviceScaleFactor ?? DEFAULT_VIEWPORT.deviceScaleFactor;
  const maxElements = options.maxElements ?? 32;
  const timeoutMs = options.timeoutMs ?? 15_000;

  const projectContext = await readProjectContext(options.projectDir);

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: viewportWidth, height: viewportHeight },
      deviceScaleFactor,
    });
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
    } catch (err) {
      throw new DiscoveryError(
        url,
        `Could not load ${url}. Ensure your local dev server is running and reachable.`,
        err,
      );
    }

    // Bounded networkidle settle so HMR / SSE dev servers never stall discovery
    try {
      await page.waitForLoadState("networkidle", { timeout: 2500 });
    } catch {
      // Non-fatal: continue with rendered DOM
    }
    await page.waitForTimeout(250);

    const payload = (await page.evaluate(INSPECT_DOM_SCRIPT)) as PageInspectionPayload;

    const elements = payload.candidates
      .map(scoreElement)
      .sort((a, b) => b.salience - a.salience || a.selector.localeCompare(b.selector))
      .slice(0, maxElements);

    return {
      url,
      title: payload.title || projectContext?.name || new URL(url).hostname,
      description: payload.description,
      headings: payload.headings,
      elements,
      pageHeight: payload.pageHeight,
      viewportWidth,
      viewportHeight,
      projectContext,
    };
  } catch (err) {
    if (err instanceof DiscoveryError) {
      throw err;
    }
    throw new DiscoveryError(
      url,
      `Failed to inspect ${url} with Playwright Chromium: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
