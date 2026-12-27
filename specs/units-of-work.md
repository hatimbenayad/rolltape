# `rolltape` Units of Work & Dependency DAG

> Decomposition of the entire build into 12 atomic, verifiable Units of Work (`U01`–`U12`).
> Each Unit maps 1:1 to a GitHub Issue, a dedicated feature branch, a Unit Spec folder (`specs/units/<id>/`), and a single squash-merged PR into `develop`.

---

## 1. Dependency DAG

```mermaid
flowchart TD
    I0["#1 Inception Specs & Baseline CI"] --> U01["#2 U01: Repo Scaffold & Tooling"]
    U01 --> U02["#3 U02: Zod Schemas & Contracts"]
    U02 --> U03["#4 U03: App Discovery & Storyboarder"]
    U02 --> U05["#6 U05: Motion Physics (Cursor & Zoom)"]
    U03 --> U04["#5 U04: Playwright Recorder & Telemetry"]
    U04 --> U06["#7 U06: Remotion Studio Compositor"]
    U05 --> U06
    U02 --> U07["#8 U07: Procedural Audio & Pluggable TTS"]
    U05 --> U07
    U06 --> U07
    U03 --> U08["#9 U08: Zero-Config CLI & Orchestrator"]
    U04 --> U08
    U06 --> U08
    U07 --> U08
    U08 --> U09["#10 U09: MCP Server (rolltape mcp)"]
    U08 --> U10["#11 U10: Portable SKILL.md & Agent Docs"]
    U09 --> U10
    U08 --> U11["#12 U11: Demo App Fixture & E2E Regression"]
    U09 --> U11
    U10 --> U12["#13 U12: Launch Polish, Hero Demo & Release"]
    U11 --> U12
```

---

## 2. Units Registry

| Unit | Issue | Slug / Spec Path | Dependencies | Milestone | Primary Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Inception** | `#1` | `specs/` | None | `v0.1.0 - Core Pipeline` | Spec completeness + baseline `ci` green |
| **U01** | `#2` | `specs/units/U01-repo-scaffold/` | `#1` | `v0.1.0 - Core Pipeline` | `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` |
| **U02** | `#3` | `specs/units/U02-schemas/` | `#2` | `v0.1.0 - Core Pipeline` | Schema unit tests (valid, invalid, defaults, JSON schema) |
| **U03** | `#4` | `specs/units/U03-discovery-planner/` | `#3` | `v0.1.0 - Core Pipeline` | DOM inspection + deterministic plan generation + LLM fallback tests |
| **U04** | `#5` | `specs/units/U04-recorder-telemetry/` | `#3`, `#4` | `v0.1.0 - Core Pipeline` | Local fixture Playwright recording -> CFR 60fps MP4 + valid `telemetry.json` |
| **U05** | `#6` | `specs/units/U05-motion-physics/` | `#3` | `v0.2.0 - Studio Motion & Audio` | Mathematical invariant tests (determinism, continuity, edge clamping, spring convergence) |
| **U06** | `#7` | `specs/units/U06-studio-compositor/` | `#5`, `#6` | `v0.2.0 - Studio Motion & Audio` | Remotion layout/theme tests + real still PNG & short MP4/GIF render test |
| **U07** | `#8` | `specs/units/U07-audio-engine/` | `#3`, `#6`, `#7` | `v0.2.0 - Studio Motion & Audio` | WAV binary validity, peak headroom, event sync, TTS provider fallback tests |
| **U08** | `#9` | `specs/units/U08-cli-orchestrator/` | `#4`, `#5`, `#7`, `#8` | `v0.3.0 - MCP, Skill & Launch` | CLI flags, exit codes `0/1/2/3`, `--json` contract, `doctor` tests |
| **U09** | `#10` | `specs/units/U09-mcp-server/` | `#9` | `v0.3.0 - MCP, Skill & Launch` | In-memory MCP client/server integration tests across all 5 tools |
| **U10** | `#11` | `specs/units/U10-agent-skill/` | `#9`, `#10` | `v0.3.0 - MCP, Skill & Launch` | Skill frontmatter & CLI/MCP contract parity tests |
| **U11** | `#12` | `specs/units/U11-demo-fixture-e2e/` | `#9`, `#10` | `v0.3.0 - MCP, Skill & Launch` | Full E2E `fixtures/demo-app` -> MP4 + GIF + `ffprobe` & visual frame checks |
| **U12** | `#13` | `specs/units/U12-launch-release/` | `#11`, `#12` | `v0.3.0 - MCP, Skill & Launch` | Self-recorded hero assets, README, `llms.txt`, `SECURITY.md`, release prep |

---

## 3. Unit Execution Contract (Per PR)

Every Unit in Phase 2 Construction follows this exact loop:
1. Checkout latest `develop` and branch `feat/<issue>-<slug>` (or `chore/<issue>-<slug>`).
2. Author `specs/units/<unit-id>/spec.md`, `plan.md`, and `tasks.md`.
3. Implement code + tests (TDD / alongside implementation) satisfying 100% of acceptance criteria.
4. Run full local verification: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
5. Open PR targeting `develop` with `Closes #<issue>` and AI-DLC Evidence Summary.
6. Wait for `ci` check to pass, then squash-merge and delete head branch.


---

## 4. `v0.2.0` Launch Video Engine — 20-Unit DAG (`U13`–`U32`)

```mermaid
flowchart TD
    U13["#33 U13: v0.2.0 Specs & DAG"] --> U14["#34 U14: Launch Plan Schema"]
    U13 --> U15["#35 U15: Launch RenderConfig Schema"]
    U14 --> U16["#36 U16: Auto-Hook/Outro Storyboarder"]
    U15 --> U16
    U16 --> U17["#37 U17: Launch Pacing & Macro Hints"]
    U15 --> U18["#38 U18: 3D Perspective Camera Rig"]
    U15 --> U19["#39 U19: Focus Spotlight & Macro Zoom"]
    U14 --> U20["#40 U20: Whip-Pan & Blur Transitions"]
    U18 --> U21["#41 U21: Multi-Kind Launch Timeline"]
    U19 --> U21
    U20 --> U21
    U15 --> U22["#42 U22: Living Backdrops & Bright Themes"]
    U21 --> U23["#43 U23: Kinetic Typography Scenes"]
    U22 --> U23
    U18 --> U24["#44 U24: 3D WindowFrame & iPhone Chrome"]
    U22 --> U24
    U19 --> U25["#45 U25: Spotlight Overlay & Watermark"]
    U22 --> U25
    U21 --> U26["#46 U26: Split Layouts & Transition Comp"]
    U23 --> U26
    U24 --> U26
    U25 --> U26
    U21 --> U27["#47 U27: Whip-Whoosh & Title Pop SFX"]
    U15 --> U28["#48 U28: BGM Bed & Auto-Ducking"]
    U27 --> U28
    U17 --> U29["#49 U29: CLI Launch Mode Flags"]
    U26 --> U29
    U28 --> U29
    U29 --> U30["#50 U30: MCP Launch Tools Upgrade"]
    U29 --> U31["#51 U31: SKILL.md v0.2 Launch Docs"]
    U30 --> U31
    U30 --> U32["#52 U32: Launch E2E & Hero Trailer"]
    U31 --> U32
```

| Unit | Issue | Bolt | Spec Path | Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **U13** | `#33` | Bolt 8 | `specs/units/U13-launch-specs/` | `v0.1.0` |
| **U14** | `#34` | Bolt 8 | `specs/units/U14-launch-plan-schema/` | `#33` |
| **U15** | `#35` | Bolt 8 | `specs/units/U15-launch-render-schema/` | `#33` |
| **U16** | `#36` | Bolt 9 | `specs/units/U16-launch-storyboarder/` | `#34`, `#35` |
| **U17** | `#37` | Bolt 9 | `specs/units/U17-launch-pacing-planner/` | `#36` |
| **U18** | `#38` | Bolt 10 | `specs/units/U18-camera-3d-rig/` | `#35` |
| **U19** | `#39` | Bolt 10 | `specs/units/U19-spotlight-engine/` | `#35` |
| **U20** | `#40` | Bolt 10 | `specs/units/U20-transition-physics/` | `#34` |
| **U21** | `#41` | Bolt 10 | `specs/units/U21-launch-timeline/` | `#38`, `#39`, `#40` |
| **U22** | `#42` | Bolt 11 | `specs/units/U22-living-backdrops/` | `#35` |
| **U23** | `#43` | Bolt 11 | `specs/units/U23-kinetic-typography/` | `#41`, `#42` |
| **U24** | `#44` | Bolt 11 | `specs/units/U24-3d-window-iphone-frame/` | `#38`, `#42` |
| **U25** | `#45` | Bolt 11 | `specs/units/U25-spotlight-watermark/` | `#39`, `#42` |
| **U26** | `#46` | Bolt 11 | `specs/units/U26-launch-layouts-transitions/` | `#41`, `#43`, `#44`, `#45` |
| **U27** | `#47` | Bolt 12 | `specs/units/U27-transition-sfx/` | `#41` |
| **U28** | `#48` | Bolt 12 | `specs/units/U28-bgm-ducking/` | `#35`, `#47` |
| **U29** | `#49` | Bolt 13 | `specs/units/U29-cli-launch-mode/` | `#37`, `#46`, `#48` |
| **U30** | `#50` | Bolt 13 | `specs/units/U30-mcp-launch-tools/` | `#49` |
| **U31** | `#51` | Bolt 13 | `specs/units/U31-skill-launch-docs/` | `#49`, `#50` |
| **U32** | `#52` | Bolt 13 | `specs/units/U32-launch-showcase-e2e/` | `#50`, `#51` |
