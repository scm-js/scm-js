/**
 * The vendoring step the desktop build runs (`scripts/vendor-plugins.mjs`).
 *
 * Nothing here touches the network: what is worth pinning is that the script and
 * `defaults.ts` agree — the script reads that file with a regex, because importing it
 * would pull in `builtin.ts` and its Vite-only `import.meta.glob` — and that every
 * default is pinned, since vendoring a moving ref would let the desktop and web builds
 * of one release drift apart with nothing to show it.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error - a plain .mjs script, imported for its pure parts.
import { dirNameFor, get, keepPath, parseDefaultSpecs, parseGithubSpec } from "../scripts/vendor-plugins.mjs";
import { DEFAULT_REMOTE_PLUGINS } from "../src/plugins/defaults";

const source = readFileSync(join(import.meta.dirname, "../src/plugins/defaults.ts"), "utf8");

describe("vendoring the default plugins", () => {
  it("reads the same defaults the editor does", () => {
    expect(parseDefaultSpecs(source)).toEqual(DEFAULT_REMOTE_PLUGINS.map((d) => ({ spec: d.spec, enabled: d.enabled })));
  });

  it("refuses to vendor anything that is not pinned", () => {
    for (const d of parseDefaultSpecs(source)) {
      const gh = parseGithubSpec(d.spec);
      expect(gh, `${d.spec} names no version`).not.toBeNull();
      expect(gh.ref).not.toBe("HEAD");
    }
    expect(parseGithubSpec("github:o/p")).toBeNull();
    expect(parseGithubSpec("https://x/p/")).toBeNull();
    expect(parseGithubSpec("github:scm-js/plugin-repair@v1.0.0")).toEqual({ owner: "scm-js", repo: "plugin-repair", ref: "v1.0.0", dir: "" });
  });

  it("takes the plugin's runtime source and leaves the rest", () => {
    for (const path of ["plugin.ts", "plugin.json", "icon.svg", "analyze.ts", "convert.ts", "LICENSE", "lib/deep.ts", "data/remastered-regions.json"]) {
      expect(keepPath(path), path).toBe(true);
    }
    // `plugin-api/` is imported with `import type` and erased before the bundler sees it;
    // tests, workflows and package files are not runtime source either.
    for (const path of ["plugin-api/plugins/api.d.ts", "tests/convert.test.ts", "convert.test.ts", ".github/workflows/registry.yml", "package.json", "tsconfig.json", "README.md", ".gitignore", "node_modules/x/index.js"]) {
      expect(keepPath(path), path).toBe(false);
    }
  });

  it("names the directory after the plugin, not the repository", () => {
    expect(dirNameFor("plugin-image-to-terrain")).toBe("image-to-terrain");
    expect(dirNameFor("plugin-scm-scx")).toBe("scm-scx");
    expect(dirNameFor("something-else")).toBe("something-else");
  });
});

describe("fetching a plugin's files", () => {
  /** A `fetch` that gives `answers` in turn (an Error is thrown), with the waits and the calls it saw. */
  const server = (...answers: (Response | Error)[]) => {
    const waits: number[] = [];
    let calls = 0;
    const options = {
      fetch: async () => { const a = answers[Math.min(calls++, answers.length - 1)]; if (a instanceof Error) throw a; return a.clone(); },
      wait: async (ms: number) => { waits.push(ms); },
      log: () => {},
    };
    return { options, waits, calls: () => calls };
  };
  const busy = () => new Response("", { status: 503, statusText: "Backend.max_conn reached" });

  it("tries again when the server is busy or the connection drops", async () => {
    const s = server(busy(), new TypeError("fetch failed"), new Response("", { status: 429 }), new Response("the file"));
    expect(String(await get("https://example.test/a.ts", "text", s.options))).toBe("the file");
    expect(s.waits).toEqual([1000, 2000, 4000]);
  });

  it("gives up after five tries, with the server's answer and the address", async () => {
    const s = server(busy());
    await expect(get("https://example.test/a.ts", "text", s.options)).rejects.toThrow("503 Backend.max_conn reached fetching https://example.test/a.ts");
    expect(s.calls()).toBe(5);
  });

  it("does not try again for a file that is not there", async () => {
    const s = server(new Response("", { status: 404, statusText: "Not Found" }));
    await expect(get("https://example.test/a.ts", "text", s.options)).rejects.toThrow("404 Not Found");
    expect(s.calls()).toBe(1);
  });
});
