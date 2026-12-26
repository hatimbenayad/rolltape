# Security Policy

## Local-First Privacy Guarantee
- `rolltape` executes 100% locally by default — it never phones home, never collects telemetry, and never uploads screenshots, recordings, or source code to external servers.
- Optional LLM storyboard refinement (`--ai`) only transmits compact DOM selector metadata and text labels when explicitly requested by the user AND an API key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`) is configured in the local environment.
- The deterministic planner explicitly excludes destructive UI controls (`delete`, `remove`, `destroy`, `logout`, `sign out`, `reset`, etc.) from auto-generated demo plans.

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `0.1.x` | Yes |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.
Instead, report vulnerabilities privately via GitHub Security Advisories on `hatimbenayad/rolltape` (Security -> Report a vulnerability) or email the maintainer listed on the repository profile. Include reproduction steps and affected version; you can expect an acknowledgment within 72 hours.
