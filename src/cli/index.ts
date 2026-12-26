import { ROLLTAPE_VERSION } from "../index.js";

export function runCli(argv: string[] = process.argv.slice(2)): number {
  if (argv.includes("--version") || argv.includes("-v")) {
    process.stdout.write(`${ROLLTAPE_VERSION}\n`);
    return 0;
  }

  process.stdout.write(
    `rolltape v${ROLLTAPE_VERSION} — Open-source Screen Studio for coding agents.\n`,
  );
  return 0;
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectExecution) {
  process.exitCode = runCli();
}
