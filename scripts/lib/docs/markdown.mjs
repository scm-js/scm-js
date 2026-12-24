/**
 * The Markdown half of `scripts/build-docs.mjs`: splitting the repository's own guides
 * into pages, and rendering them.
 *
 * Nothing here writes documentation. `docs/guide.md` is the map-maker's guide and
 * the other `docs/*.md` its companions, and they stay the source — this turns them into
 * a site so the same words can be read at a URL instead of on a GitHub blob page. A
 * generator that *wrote* prose would be a fifth thing to keep current; a generator that
 * renders what is already maintained is not.
 *
 * A guide is split at its `##` headings, one page each, because the user guide alone is
 * well over a thousand lines. The `###` beneath a `##` become the
 * page's own contents list, which is what a heading three levels down is for.
 */
import { Marked } from "marked";
import { highlightAs } from "./highlight.mjs";

/**
 * GitHub's heading slug, which is what the source documents' own `#fragment` links
 * already point at: lower case, punctuation dropped, spaces to hyphens.
 */
export function slug(text) {
  return text
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^\p{L}\p{N}_\- ]+/gu, "")
    .trim()
    .replace(/ +/g, "-");
}

/** Strip the inline markup a heading may carry, so it can be a title and a slug. */
export function plainText(md) {
  return md
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]*)\*\*/g, "$1")
    .replace(/\*([^*]*)\*/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim();
}

/**
 * Headings outside fenced code. The fences matter: `docs/development.md` has shell
 * blocks full of `# comments`, and every one of them would otherwise become a page.
 */
export function headingsIn(source) {
  const out = [];
  let fence = null;
  for (const line of source.split("\n")) {
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (f) { fence = fence ? null : f[1][0]; continue; }
    if (fence) continue;
    const h = /^(#{1,6}) +(.*?)\s*#*\s*$/.exec(line);
    if (h) out.push({ depth: h[1].length, text: plainText(h[2]), slug: slug(plainText(h[2])) });
  }
  return out;
}

/**
 * One guide split into pages: the `#` title, whatever comes before the first `##`, and a
 * page per `##`. A document with no `##` at all is one page — nothing in this repository
 * is shaped that way, but a generator that dropped the body of one would be a silent
 * hole in the site rather than an error.
 */
export function splitPages(source) {
  const lines = source.split("\n");
  let title = "";
  const intro = [];
  const sections = [];
  let current = null;
  let fence = null;
  for (const [at, line] of lines.entries()) {
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (f) fence = fence ? null : f[1][0];
    if (!fence) {
      const h1 = /^# +(.*)$/.exec(line);
      if (h1 && !title) { title = plainText(h1[1]); continue; }
      const h2 = /^## +(.*)$/.exec(line);
      if (h2) {
        const text = plainText(h2[1]);
        current = { title: text, slug: slug(text), lines: [], from: at + 1 };
        sections.push(current);
        continue;
      }
    }
    (current ? current.lines : intro).push(line);
  }
  return {
    title,
    intro: intro.join("\n").trim(),
    sections: sections.map((s) => ({ title: s.title, slug: s.slug, body: s.lines.join("\n").trim(), from: s.from, to: s.from + s.lines.length })),
  };
}

/**
 * Markdown to HTML.
 *
 * `rewriteLink(href)` is where a relative `docs/plugins.md` becomes a page on this site
 * and everything else in the repository becomes a link to GitHub — see `links.mjs`.
 * `shift` moves the heading levels, because a page's own `<h1>` is the `##` it was split
 * at, so its `###` have to render as `<h2>` rather than starting a second level 3.
 * `code` is `highlight`'s options: the names a ```ts block links to the reference.
 */
const escapeText = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A code block with a "Try it" link over its corner (`tryit.mjs`), or the block as it was. */
export function withTryIt(pre, url) {
  if (!url) return pre;
  return `<div class="code-try">${pre}<a class="try-it" href="${escapeText(url)}" target="_blank" rel="noopener" title="Open this example in the editor's API Playground. Nothing runs until you press Run.">Try it</a></div>`;
}

export function renderMarkdown(source, { rewriteLink = (h) => h, shift = 0, headingIds = true, tryIt = () => null, code } = {}) {
  const seen = new Map();
  const marked = new Marked({ gfm: true }, {
    walkTokens: (token) => {
      if (token.type === "link" || token.type === "image") token.href = rewriteLink(token.href) ?? token.href;
    },
  });
  marked.use({
    renderer: {
      // A block in a language `highlight.mjs` knows is coloured, and an example that runs as
      // written gets a "Try it" link (`tryit.mjs`); every other block is marked's own.
      code({ text, lang }) {
        const name = (lang ?? "").split(/\s/)[0];
        const html = highlightAs(name, text, code);
        const url = tryIt(text);
        if (html === null && !url) return false;
        return `${withTryIt(`<pre><code class="language-${escapeText(name)}">${html ?? escapeText(text)}\n</code></pre>`, url)}\n`;
      },
      // A short code span with no space in it (`--frames`, `map_info`) never breaks: a browser
      // otherwise breaks it after a hyphen, which in a table's narrow first column leaves `--`
      // on a line of its own. Longer spans keep breaking where they can.
      codespan({ text }) {
        if (text.length > 24 || /\s/.test(text)) return false;
        return `<code class="nw">${escapeText(text)}</code>`;
      },
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const level = Math.min(6, Math.max(1, depth + shift));
        if (!headingIds) return `<h${level}>${inner}</h${level}>\n`;
        // The id is the source heading's own slug, so a `#fragment` written in one of
        // these documents still lands where it did on GitHub. A repeat gets a suffix.
        const base = slug(plainText(tokens.map((t) => t.raw ?? "").join("")));
        const n = (seen.get(base) ?? 0) + 1;
        seen.set(base, n);
        const id = n === 1 ? base : `${base}-${n}`;
        return `<h${level} id="${id}">${inner}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${level}>\n`;
      },
    },
  });
  return marked.parse(source).trim();
}
