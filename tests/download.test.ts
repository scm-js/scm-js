/** The build scripts' download (`scripts/lib/download.mjs`): what is tried again, how often, and what is not. */
import { describe, expect, it } from "vitest";
// @ts-expect-error - a plain .mjs script.
import { download } from "../scripts/lib/download.mjs";

const URL = "https://example.test/a.ts";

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

describe("a build script's download", () => {
  it("tries again when the server is busy or the connection drops", async () => {
    const s = server(busy(), new TypeError("fetch failed"), new Response("", { status: 429 }), new Response("the file"));
    expect(String(await download(URL, s.options))).toBe("the file");
    expect(s.waits).toEqual([1000, 2000, 4000]);
  });

  it("reads JSON when asked", async () => {
    const s = server(busy(), new Response('{"a":1}'));
    expect(await download(URL, { ...s.options, kind: "json" })).toEqual({ a: 1 });
  });

  it("gives up after five tries, with the server's answer and the address", async () => {
    const s = server(busy());
    await expect(download(URL, s.options)).rejects.toMatchObject({ status: 503, message: `503 Backend.max_conn reached fetching ${URL}` });
    expect(s.calls()).toBe(5);
  });

  it("does not try again for a file that is not there, and says so by its status", async () => {
    const s = server(new Response("", { status: 404, statusText: "Not Found" }));
    await expect(download(URL, s.options)).rejects.toMatchObject({ status: 404 });
    expect(s.calls()).toBe(1);
  });
});
