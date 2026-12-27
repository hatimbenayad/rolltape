import type {
  BoundingBox,
  RenderPacing,
  RenderStyle,
  RollTapePlan,
  Viewport,
} from "../schema/index.js";

export type ElementCategory =
  | "cta"
  | "tab"
  | "input"
  | "nav"
  | "toggle"
  | "link"
  | "other";

export interface DiscoveredElement {
  selector: string;
  tag: string;
  role: string;
  label: string;
  category: ElementCategory;
  boundingBox: BoundingBox;
  inViewport: boolean;
  salience: number;
  inputType?: string;
  placeholder?: string;
  isDestructive: boolean;
}

export interface ProjectContext {
  name?: string;
  description?: string;
  readmeSummary?: string;
  keywords?: string[];
}

export interface DiscoveryResult {
  url: string;
  title: string;
  description?: string;
  headings: string[];
  elements: DiscoveredElement[];
  pageHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  projectContext?: ProjectContext;
}

export interface DiscoverOptions {
  url: string;
  projectDir?: string;
  viewport?: Partial<Viewport>;
  maxElements?: number;
  timeoutMs?: number;
}

export interface LlmRefinementInput {
  discovery: DiscoveryResult;
  baselinePlan: RollTapePlan;
  goal?: string;
}

export type LlmTransport = (prompt: string) => Promise<string>;

export interface PlanOptions extends DiscoverOptions {
  maxScenes?: number;
  style?: RenderStyle;
  pacing?: RenderPacing;
  useAi?: boolean;
  goal?: string;
  llmTransport?: LlmTransport;
}

export interface PlanGenerationResult {
  plan: RollTapePlan;
  discovery: DiscoveryResult;
  aiRefined: boolean;
}

export class DiscoveryError extends Error {
  public readonly url: string;
  public readonly causeError?: unknown;

  constructor(url: string, message: string, causeError?: unknown) {
    super(message);
    this.name = "DiscoveryError";
    this.url = url;
    this.causeError = causeError;
  }
}
