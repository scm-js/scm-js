// The terrain eval (evals/terrain/): builds the command the agent's MCP server runs (cli/dist/scmjs.mjs) and the
// eval itself, then runs it. Needs a copy of StarCraft for the tilesets and the `claude` command, signed in; every
// task is a paid Claude Code session. Results go to .claude/hillclimb/terrain-mcp/ (ignored by git: transcripts and
// pictures of local maps stay on this machine).
//   npm run eval:terrain -- --tasks lake,river-connected
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { bundleTool } from "./lib/cli-bundle.mjs";

if (!process.argv.includes("--help") && !process.argv.includes("-h")) execFileSync("node", ["scripts/build-cli.mjs", "--quiet"], { stdio: "inherit" });
await bundleTool({ entry: "evals/terrain/eval.ts", outDir: "evals/terrain/.dist", fileName: "eval.mjs" });
await import(pathToFileURL(resolve("evals/terrain/.dist/eval.mjs")).href);
