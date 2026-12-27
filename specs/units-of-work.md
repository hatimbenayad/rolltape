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
