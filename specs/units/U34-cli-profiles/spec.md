# Unit Spec: U34 — Curated CLI Launch Profiles (`--profile`)

- **Issue:** #76

## Purpose
Provide 4 memorable one-flag launch profiles (`product-hunt`, `x-launch`, `readme-gif`, `mobile-reel`) via `--profile <name>` so developers and coding agents can pick an opinionated social/README format in one flag while still overriding any individual option.

## Acceptance Criteria
1. `LAUNCH_PROFILES` defines `product-hunt`, `x-launch`, `readme-gif`, and `mobile-reel` in `src/cli/profiles.ts`.
2. Explicit CLI flags (`--theme`, `--preset`, `--bgm`, `--no-camera-3d`, etc.) override profile defaults cleanly.
3. Invalid `--profile` values throw `CliArgError` -> exit code `2` (`EXIT_CODES.INVALID_ARGS`).
4. `test/cli-profiles.test.ts` verifies all 4 profiles, explicit overrides, and invalid-profile exit code `2`.
