/**
 * One file over HTTP for the build scripts, trying again when the server is busy or the connection drops. GitHub's file
 * server answers `503 Backend.max_conn reached` now and then, and a build or a release asks it for enough files that a
 * single one of those used to stop it.
 */

/** The waits before each further try, in ms: five tries over about fifteen seconds. */
const RETRY_WAITS = [1000, 2000, 4000, 8000];
/** Answers that may be different a moment later. A 404 is not one: the file is not there. */
const passing = (status) => status === 408 || status === 429 || status >= 500;

/**
 * The body of `url`: a Buffer, or the parsed value with `kind: "json"`. Throws once the tries are used up, or at once for
 * an answer another try will not change; the error's `status` is the server's, when it answered. The body is read inside
 * the try, since a connection can drop there too.
 */
export async function download(url, { kind = "bytes", headers, fetch = globalThis.fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log } = {}) {
  for (let tried = 0; ; tried++) {
    let problem;
    let final = false;
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return kind === "json" ? await res.json() : Buffer.from(await res.arrayBuffer());
      problem = Object.assign(new Error(`${res.status} ${res.statusText} fetching ${url}`), { status: res.status });
      final = !passing(res.status);
    } catch (err) {
      problem = new Error(`${err instanceof Error ? err.message : err} fetching ${url}`, { cause: err });
    }
    if (final || tried >= RETRY_WAITS.length) throw problem;
    log(`  ${problem.message}; trying again in ${RETRY_WAITS[tried] / 1000} s`);
    await wait(RETRY_WAITS[tried]);
  }
}
