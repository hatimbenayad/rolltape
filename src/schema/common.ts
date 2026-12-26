import { z } from "zod";
import type { ZodError, ZodIssue } from "zod";

export const SCHEMA_VERSION = "1.0" as const;
export const SCHEMA_MODULE_VERSION = SCHEMA_VERSION;

export const HttpUrlSchema = z
  .string()
  .trim()
  .min(1, "URL must be non-empty")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must be a valid http:// or https:// address");

export const NavigateTargetSchema = z
  .string()
  .trim()
  .min(1, "Navigation target must be non-empty")
  .refine((value) => {
    if (value.startsWith("/")) {
      return true;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Navigation target must be a relative path starting with '/' or a valid http(s) URL");

export const BoundingBoxSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(0),
  height: z.number().finite().min(0),
});
export type BoundingBox = z.infer<typeof BoundingBoxSchema>;

export const ViewportSchema = z.object({
  width: z.number().int().min(320).max(3840).default(1440),
  height: z.number().int().min(320).max(2160).default(900),
  deviceScaleFactor: z.number().min(1).max(3).default(2),
});
export type Viewport = z.infer<typeof ViewportSchema>;

export const DEFAULT_VIEWPORT: Viewport = {
  width: 1440,
  height: 900,
  deviceScaleFactor: 2,
};

export const ModifierKeySchema = z.enum(["Meta", "Control", "Alt", "Shift"]);
export type ModifierKey = z.infer<typeof ModifierKeySchema>;

export function formatZodError(error: ZodError, context?: string): string {
  const header = context ? `Invalid ${context}:` : "Validation failed:";
  const lines = error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return `  - ${path}: ${issue.message}`;
  });
  return [header, ...lines].join("\n");
}

export class RollTapeValidationError extends Error {
  public readonly context: string;
  public readonly issues: readonly ZodIssue[];

  constructor(context: string, zodError: ZodError) {
    super(formatZodError(zodError, context));
    this.name = "RollTapeValidationError";
    this.context = context;
    this.issues = zodError.issues;
  }
}

export function serializeStableJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
