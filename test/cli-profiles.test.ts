import { describe, expect, it } from "vitest";
import {
  EXIT_CODES,
  LAUNCH_PROFILES,
  LAUNCH_PROFILE_NAMES,
  buildRenderConfigFromFlags,
  resolveLaunchProfile,
  runCli,
} from "../src/cli/index.js";

describe("U34 Curated CLI Launch Profiles (--profile)", () => {
  it("resolves all 4 curated profiles into valid RenderConfigs", () => {
    expect(LAUNCH_PROFILE_NAMES).toEqual([
      "product-hunt",
      "x-launch",
      "readme-gif",
      "mobile-reel",
    ]);

    const ph = buildRenderConfigFromFlags({ profile: "product-hunt" });
    expect(ph).toMatchObject({
      preset: "16:9",
      style: "launch",
      pacing: "launch",
      theme: "apple-clean",
      windowFrame: "macos-light",
    });
    expect(ph.bgm.mode).toBe("auto");
    expect(ph.camera3d.enabled).toBe(true);
    expect(ph.spotlight.enabled).toBe(true);

    const x = buildRenderConfigFromFlags({ profile: "x-launch" });
    expect(x).toMatchObject({ preset: "1:1", theme: "pastel-aurora", style: "launch" });

    const gif = buildRenderConfigFromFlags({ profile: "readme-gif" });
    expect(gif).toMatchObject({
      preset: "gif",
      theme: "aurora",
      windowFrame: "macos-dark",
      audio: "off",
    });

    const reel = buildRenderConfigFromFlags({ profile: "mobile-reel" });
    expect(reel).toMatchObject({
      preset: "9:16",
      theme: "violet-glow",
      windowFrame: "iphone-dark",
      style: "launch",
    });
    expect(Object.keys(LAUNCH_PROFILES)).toHaveLength(4);
  });

  it("allows explicit CLI flags to override profile defaults and rejects unknown profiles with exit code 2", async () => {
    const custom = buildRenderConfigFromFlags({
      profile: "product-hunt",
      theme: "studio-dark",
      camera3d: false,
      bgm: "off",
    });
    expect(custom.theme).toBe("studio-dark");
    expect(custom.camera3d.enabled).toBe(false);
    expect(custom.bgm.mode).toBe("off");
    expect(custom.spotlight.enabled).toBe(true); // inherited from profile

    expect(() => resolveLaunchProfile("unknown-profile")).toThrow();

    let captured = "";
    const orig = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array): boolean => {
      captured += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
      return true;
    }) as typeof process.stdout.write;
    try {
      const code = await runCli(["http://localhost:3000", "--profile", "nope", "--json"]);
      expect(code).toBe(EXIT_CODES.INVALID_ARGS);
      expect((JSON.parse(captured) as { ok: boolean }).ok).toBe(false);
    } finally {
      process.stdout.write = orig;
    }
  });
});
