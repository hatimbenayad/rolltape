import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ProjectContext } from "./types.js";

interface RawPackageJson {
  name?: unknown;
  description?: unknown;
  keywords?: unknown;
}

function extractReadmeSummary(markdown: string): string | undefined {
  const lines = markdown.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) continue;
    if (line.startsWith("![") || line.startsWith("[![") || line.startsWith("<")) continue;
    if (line.startsWith("```") || line.startsWith("---")) continue;
    const cleaned = line.replace(/^>\s*/, "").replace(/[*_`]/g, "").trim();
    if (cleaned.length >= 16) {
      return cleaned.slice(0, 180);
    }
  }
  return undefined;
}

export async function readProjectContext(
  projectDir?: string,
): Promise<ProjectContext | undefined> {
  if (!projectDir) {
    return undefined;
  }

  const context: ProjectContext = {};

  try {
    const pkgRaw = await readFile(path.join(projectDir, "package.json"), "utf8");
    const pkg = JSON.parse(pkgRaw) as RawPackageJson;
    if (typeof pkg.name === "string" && pkg.name.trim()) {
      context.name = pkg.name.trim();
    }
    if (typeof pkg.description === "string" && pkg.description.trim()) {
      context.description = pkg.description.trim();
    }
    if (Array.isArray(pkg.keywords)) {
      const keywords = pkg.keywords.filter((k): k is string => typeof k === "string");
      if (keywords.length > 0) {
        context.keywords = keywords.slice(0, 8);
      }
    }
  } catch {
    // Missing or unreadable package.json is non-fatal
  }

  try {
    const readmeRaw = await readFile(path.join(projectDir, "README.md"), "utf8");
    const summary = extractReadmeSummary(readmeRaw);
    if (summary) {
      context.readmeSummary = summary;
    }
  } catch {
    // Missing README.md is non-fatal
  }

  if (
    !context.name &&
    !context.description &&
    !context.readmeSummary &&
    !context.keywords
  ) {
    return undefined;
  }

  return context;
}
