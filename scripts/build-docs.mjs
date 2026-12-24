/**
 * `npm run build:docs`: docs.scmjs.dev, built out of the repository's own documentation.
 *
 * Two halves, and only one of them is generated in any interesting sense:
 *
 *   guides   `docs/*.md`, split at their `##` headings into pages and
 *            rendered. These stay the source and are still read on GitHub; this puts the
 *            same words at a URL, with navigation and working cross-links. Nothing here
 *            writes prose — a generator that did would be a fifth document to keep
 *            current, against the four `CLAUDE.md` names.
 *   API      the plugin API reference, read out of the single `index.d.ts` that
 *            `scripts/build-plugin-types.mjs` bundles from `src/plugins/api.ts` — the
 *            same file plugin repositories compile against. `api.ts` is already
 *            thoroughly commented; that is only visible in an editor tooltip today, and
 *            this makes it a page. A member with no comment shows as a bare signature,
 *            which is the true picture of the contract and a thing to fix in `api.ts`.
 *
 * The site is plain static HTML with one stylesheet, like `scm-js/site`. It carries no
 * game data and fetches nothing at runtime.
 *
 *   node scripts/build-docs.mjs                    # → docs-site/
 *   node scripts/build-docs.mjs --out DIR
 *   node scripts/build-docs.mjs --domain docs.scmjs.dev    # write a CNAME too
 *   node scripts/build-docs.mjs --base /docs       # served somewhere other than the root
 *   node scripts/build-docs.mjs --version "0.6.0 + main@abc1234"    # what the footer says
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { assignTypes, buildReference, slugOf } from "./lib/docs/api.mjs";
import { headingsIn, renderMarkdown, splitPages } from "./lib/docs/markdown.mjs";
import { codeBlock, escapeHtml, memberHtml, navHtml, page, tocHtml, typeHtml } from "./lib/docs/render.mjs";
import { codeBlocksOf, playgroundUrl, runnableSnippets } from "./lib/docs/tryit.mjs";
import { buildGuide, IMAGES_DIR, linkResolver, redirects, REPO_URL, SOURCES } from "./lib/docs/site.mjs";

const root = resolve(import.meta.dirname, "..");
const EDITOR_URL = "https://scmjs.dev/editor";
const SITE_URL = "https://scmjs.dev/";
const API_DTS = join(root, "plugin-api/index.d.ts");

/**
 * The plugin repositories, as worked examples. Each is a real plugin that leans on the
 * groups named — `docs/plugins.md` ends with the same list in prose — so a reader who
 * wants more than a signature has somewhere to go that is guaranteed to compile against
 * the version being documented. Written down here rather than derived: which plugin best
 * *demonstrates* a group is a judgement, not a fact in the code.
 */
export const EXAMPLE_PLUGINS = [
  { repo: "plugin-hello-world", name: "Hello World", groups: ["menu", "ui", "i18n"], of: "the smallest complete plugin: one menu item, one dialog and a Korean catalogue, to copy from" },
  { repo: "plugin-api-playground", name: "API Playground", groups: [], of: "running other code in a scope and taking back everything it registered" },
  { repo: "plugin-paint", name: "Paint", groups: ["ui", "palette", "document"], of: "map tools, a floating panel, and painting with the active layer's brush" },
  { repo: "plugin-walkability", name: "Walkability", groups: ["ui", "tileset", "query", "view"], of: "a read-only overlay drawn over the map" },
  { repo: "plugin-image-to-terrain", name: "Terrain from Image", groups: ["terrain", "ui"], of: "an image turned into terrain, one transaction" },
  { repo: "plugin-melee-wizard", name: "Melee Wizard", groups: ["query", "document", "ui"], of: "placing units with the editor's own placement checks" },
  { repo: "plugin-repair", name: "Repair", groups: ["document", "text", "events"], of: "checking a file on open and repairing it" },
  { repo: "plugin-section-explorer", name: "Section Explorer", groups: ["document", "names"], of: "raw section bytes, re-parsed into the open map" },
  { repo: "plugin-scm-scx", name: "scmscx.com", groups: ["document", "ui"], of: "opening a map fetched from elsewhere" },
  { repo: "plugin-trigscript", name: "TrigScript", groups: ["triggers", "commands"], of: "generating a run of triggers and claiming it" },
  { repo: "plugin-trigedit", name: "TrigEdit", groups: ["triggers", "ui"], of: "the text trigger format, and a dialog that offers a slot to other plugins" },
  { repo: "plugin-magenta", name: "Magenta", groups: ["triggers", "consts", "services"], of: "a trigger editor that needs another plugin's service" },
  { repo: "plugin-scm-sim", name: "scm-sim", groups: ["services"], of: "a library plugin whose service talks by message to another page" },
  { repo: "plugin-stamp-library", name: "Stamp Library", groups: ["clipboard", "graphics", "storage"], of: "clips kept in storage, drawn as thumbnails and pasted as one edit" },
  { repo: "plugin-trigger-map", name: "Trigger Map", groups: ["triggers", "view", "ui"], of: "the trigger list as a graph, from what each trigger reads and writes" },
  { repo: "plugin-timelapse", name: "Timelapse", groups: ["events", "graphics", "tileset"], of: "following every commit, one frame per change" },
  { repo: "plugin-aftermath", name: "Aftermath", groups: ["ui", "document", "graphics"], of: "replays opened as view-only maps, with the game shown in the map's place" },
  { repo: "plugin-scmjs-dev", name: "scmjs.dev", groups: ["services", "sync", "menu", "ui"], of: "an account, shared maps, docked panels and dialog slots" },
];

function read(file) {
  return readFileSync(join(root, file), "utf8");
}

function write(out, url, html) {
  const path = join(out, url.replace(/^\//, ""), "index.html");
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, html);
}

/** The guides, split into pages, and the resolver that makes their links work here. */
function buildGuides() {
  const guides = SOURCES.map((source) => buildGuide(source, read(source.file)));
  return { guides, resolve: linkResolver(guides) };
}

/** The API reference: groups, the types each group owns, and the shared ones. */
function buildApi() {
  let dts;
  try {
    dts = readFileSync(API_DTS, "utf8");
  } catch {
    throw new Error("plugin-api/index.d.ts is not there. Run `npm run build:plugin-types` first.");
  }
  const reference = buildReference(dts);
  const { perGroup, shared } = assignTypes(reference);
  const version = /version (\d+)/.exec(dts.slice(0, 400))?.[1] ?? String(reference.root.members.length);
  return { reference, perGroup, shared, apiVersion: version, dts };
}

/**
 * The "Try it" link for a code block, or null: every example in the guides and the
 * reference is type-checked once as an API Playground snippet (`tryit.mjs`), and only the
 * ones that pass get a link.
 */
function tryItLinks(guides, api) {
  const codes = [];
  for (const g of guides) {
    if (g.intro) codes.push(...codeBlocksOf(g.intro));
    for (const p of g.pages) codes.push(...codeBlocksOf(p.body));
  }
  const seen = new Set();
  const walk = (node) => {
    if (!node || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) return node.forEach(walk);
    for (const [key, value] of Object.entries(node)) {
      if (key === "examples" && Array.isArray(value))
        codes.push(...value.filter((x) => typeof x === "string"));
      else walk(value);
    }
  };
  walk(api.reference);
  const runnable = runnableSnippets(codes, api.dts);
  console.log(`Try it links: ${runnable.size} examples run as written.`);
  return (code) => {
    const key = code.replace(/\n$/, "");
    return runnable.has(key) ? playgroundUrl(EDITOR_URL, key) : null;
  };
}

/**
 * Where every declared type name is documented, so a signature can link to it. A type a
 * group owns is on that group's page; everything else is on the shared types page.
 */
function typeUrls(api, base) {
  const urls = new Map();
  for (const [slug, types] of api.perGroup) for (const t of types) urls.set(t.name, `${base}/api/${slug}/#${anchor(t.name)}`);
  for (const t of api.shared) urls.set(t.name, `${base}/api/types/#${anchor(t.name)}`);
  for (const g of api.reference.groups) urls.set(g.name, `${base}/api/${g.slug}/`);
  urls.set("PluginApi", `${base}/api/`);
  return urls;
}

const anchor = (name) => name.toLowerCase();

function main(argv) {
  const at = argv.indexOf("--out");
  const out = at === -1 ? join(root, "docs-site") : resolve(argv[at + 1] ?? "");
  const domainAt = argv.indexOf("--domain");
  const domain = domainAt === -1 ? "" : argv[domainAt + 1] ?? "";
  const baseAt = argv.indexOf("--base");
  const base = baseAt === -1 ? "" : (argv[baseAt + 1] ?? "").replace(/\/$/, "");
  // --version names what the footer says was built: a release's number, or for a docs-only
  // deploy from main the release it follows and the commit (docs.yml).
  const versionAt = argv.indexOf("--version");
  const version = versionAt === -1 ? JSON.parse(read("package.json")).version : argv[versionAt + 1] ?? "";
  const origin = domain ? `https://${domain}` : "";

  const { guides, resolve: resolveLink } = buildGuides();
  const api = buildApi();
  const tryIt = tryItLinks(guides, api);

  /* The sidebar is the same on every page: the eleven guides, then the reference. */
  const tree = [
    ...guides.map((g) => ({ title: g.title, url: `${base}${g.url}`, pages: g.pages.map((p) => ({ title: p.title, url: `${base}${p.url}` })) })),
    {
      title: "API reference",
      url: `${base}/api/`,
      pages: [
        ...api.reference.groups.map((g) => ({ title: `api.${g.property}`, url: `${base}/api/${g.slug}/` })),
        { title: "Shared types", url: `${base}/api/types/` },
      ],
    },
  ];

  const urls = typeUrls(api, base);
  const codeOpts = {
    names: api.reference.names,
    urlFor: (name) => urls.get(name) ?? null,
    idFor: anchor,
    rewriteLink: (href) => resolveLink("docs/plugins.md", href),
    tryIt,
  };

  const index = [];
  // Every page for the sitemap and llms.txt: kept apart from the search index, which readers download.
  const listed = [];
  const apiChanged = newest(lineDates("src/plugins/api.ts"));
  const emit = ({ section, headings = [], changed = "", ...opts }) => {
    const html = page({
      ...opts,
      nav: navHtml(tree, opts.url, ""),
      version,
      editorUrl: EDITOR_URL,
      repoUrl: REPO_URL,
      siteUrl: SITE_URL,
      base,
      origin,
    });
    write(out, opts.url, html);
    listed.push({ title: opts.title, path: opts.url, description: opts.description, section, changed });
    index.push({
      t: opts.title,
      u: opts.url.slice(base.length) || "/",
      s: section,
      h: headings,
      // Capped: the index is fetched whole, and the tail of a long page is not what a
      // one-word query is looking for.
      b: plainTextOf(opts.body).slice(0, 6000),
    });
  };

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  /* ── home ── */
  emit({
    title: "scmJS documentation",
    heading: "scmJS documentation — StarCraft: Brood War map editor",
    description: "Guides and the plugin API reference for scmJS, a StarCraft: Brood War map editor that runs in a browser tab.",
    url: `${base}/`,
    section: "Home",
    changed: newest(lineDates("README.md")),
    body: homeHtml(guides, api, base, splitPages(read("README.md")).sections.find((s) => s.slug === "features")?.body ?? "",
      (md) => renderMarkdown(md, { shift: 0, rewriteLink: (h) => resolveLink("README.md", h), tryIt, code: codeOpts })),
  });

  /* ── the guides ── */
  for (const guide of guides) {
    const dates = lineDates(guide.file);
    const intro = guide.intro ? renderMarkdown(guide.intro, { shift: 0, rewriteLink: (h) => resolveLink(guide.file, h), tryIt, code: codeOpts }) : "";
    emit({
      title: guide.title,
      description: guide.blurb,
      url: `${base}${guide.url}`,
      section: guide.title,
      changed: newest(dates),
      headings: guide.pages.map((p) => p.title),
      body: `<h1>${escapeHtml(guide.title)}</h1>
<p class="lede">${escapeHtml(guide.blurb)}</p>
${intro}
<ul class="cards">
${guide.pages.map((p) => `<li><a class="card" href="${base}${p.url}"><b>${escapeHtml(p.title)}</b><span>${escapeHtml(cardLine(p))}</span></a></li>`).join("\n")}
</ul>`,
    });
    for (const p of guide.pages) {
      emit({
        title: p.title,
        description: summaryOf(p) || `${p.title}, in the ${guide.title} section of the scmJS documentation.`,
        heading: guide.pageTitle ? `${p.title} — ${guide.pageTitle}` : undefined,
        url: `${base}${p.url}`,
        section: guide.title,
        changed: newest(dates.slice(p.from - 1, p.to)),
        headings: p.headings.map((h) => h.text),
        toc: tocHtml(p.headings),
        body: `<h1>${escapeHtml(p.title)}</h1>\n${renderMarkdown(p.body, { shift: -1, rewriteLink: (h) => resolveLink(guide.file, h), tryIt, code: codeOpts })}`,
      });
    }
  }

  /* ── old addresses ── */
  // A page that became part of another (a trigger action, a renamed section) keeps its old
  // address as a forwarding page, left out of the sitemap and the search index.
  for (const { from, to } of redirects(guides)) {
    const target = `${base}${to}`;
    write(out, `${base}${from}`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Moved</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${escapeHtml(origin + target)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
</head><body><p>This page has moved to <a href="${escapeHtml(target)}">${escapeHtml(target)}</a>.</p></body></html>
`);
  }

  /* ── the API reference ── */
  emit({
    title: "API reference",
    description: `Every call a scmJS plugin can make — plugin API version ${api.apiVersion}, generated from the editor's own declarations.`,
    url: `${base}/api/`,
    section: "API reference",
    changed: apiChanged,
    headings: api.reference.groups.map((g) => `api.${g.property}`),
    body: apiIndexHtml(api, base, codeOpts),
  });

  for (const group of api.reference.groups) {
    const types = api.perGroup.get(group.slug) ?? [];
    const examples = EXAMPLE_PLUGINS.filter((p) => p.groups.includes(group.property));
    emit({
      title: `api.${group.property}`,
      description: group.summary || `${group.name}: the ${group.property} group of the scmJS plugin API.`,
      url: `${base}/api/${group.slug}/`,
      toc: tocHtml([
        ...group.members.map((m) => ({ slug: anchor(m.name), text: m.name })),
        ...types.map((t) => ({ slug: anchor(t.name), text: t.name })),
      ]),
      section: "API reference",
      changed: apiChanged,
      headings: [...group.members.map((m) => m.name), ...types.map((t) => t.name)],
      body: groupHtml(group, types, examples, codeOpts),
    });
  }

  emit({
    title: "Shared types",
    description: "The types more than one group of the scmJS plugin API names.",
    url: `${base}/api/types/`,
    toc: tocHtml(api.shared.map((t) => ({ slug: anchor(t.name), text: t.name }))),
    body: `<h1>Shared types</h1>
<p class="lede">The declarations more than one group names — everything else is documented on the page of the group that uses it.</p>
<ul class="chips">${api.shared.map((t) => `<li><a href="#${anchor(t.name)}">${escapeHtml(t.name)}</a></li>`).join("")}</ul>
${api.shared.map((t) => typeHtml(t, codeOpts)).join("\n")}`,
    section: "API reference",
    changed: apiChanged,
    headings: api.shared.map((t) => t.name),
  });

  /* ── assets ── */
  cpSync(join(root, "scripts/lib/docs/assets"), out, { recursive: true });
  cpSync(join(root, IMAGES_DIR), join(out, "images"), { recursive: true });
  writeFileSync(join(out, "search.json"), JSON.stringify(index));
  writeFileSync(join(out, ".nojekyll"), "");
  if (domain) {
    writeFileSync(join(out, "CNAME"), `${domain}\n`);
    // For search engines. Every page is listed; nothing here is kept from them.
    writeFileSync(join(out, "sitemap.xml"), sitemapXml(origin, listed));
    writeFileSync(join(out, "llms.txt"), llmsText(origin, listed));
    writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${origin}${base}/sitemap.xml\n`);
  }

  const pages = countPages(guides, api);
  console.log(`docs: ${out} — ${pages} pages, ${api.reference.groups.length} API groups, ${api.reference.types.length} types (plugin API ${api.apiVersion}, editor ${version}).`);
}

/**
 * The day each line of a file was last changed (`YYYY-MM-DD`), or nothing where git cannot
 * say: no repository, or a shallow clone, which would date every line to the clone.
 */
function lineDates(file) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  try {
    if (git("rev-parse", "--is-shallow-repository").trim() !== "false") return [];
    return [...git("blame", "--line-porcelain", "--", file).matchAll(/^committer-time (\d+)$/gm)]
      .map((m) => new Date(Number(m[1]) * 1000).toISOString().slice(0, 10));
  } catch {
    return [];
  }
}

const newest = (dates) => dates.reduce((a, b) => (b > a ? b : a), "");

/** `pages` are `{ path, changed }`; a page whose date is not known is listed without one. */
export function sitemapXml(origin, pages) {
  const urls = pages.map((p) => `  <url><loc>${escapeHtml(origin + p.path)}</loc>${p.changed ? `<lastmod>${p.changed}</lastmod>` : ""}</url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** `llms.txt` (llmstxt.org): every page with its description, for AI assistants and coding agents. */
export function llmsText(origin, pages) {
  const sections = new Map();
  for (const p of pages) {
    if (p.section === "Home") continue;
    const description = plainTextOf(p.description ?? "").replace(/`/g, "");
    const line = `- [${p.title}](${origin}${p.path})${description ? `: ${description}` : ""}`;
    sections.set(p.section, [...(sections.get(p.section) ?? []), line]);
  }
  return `# scmJS documentation

> scmJS is a free, open source map editor for StarCraft and StarCraft: Brood War, including StarCraft: Remastered. It runs in the browser at ${EDITOR_URL}/ and as a desktop app for Windows, macOS and Linux, and opens and saves .scm, .scx and .chk maps.

These pages cover the editor, TrigScript (triggers written as TypeScript), the scmjs command line, its MCP server for AI tools, the map file format and the plugin API.

${[...sections].map(([title, lines]) => `## ${title}\n\n${lines.join("\n")}\n`).join("\n")}`;
}

function countPages(guides, api) {
  return 1 + guides.length + guides.reduce((n, g) => n + g.pages.length, 0) + 1 + api.reference.groups.length + 1;
}

/**
 * The search index: one entry per page, with its headings and its text.
 *
 * Search on a static site is a JSON file and a scan in the browser — no service to run
 * and nothing fetched until somebody uses the box (`assets/search.js`). The text is the
 * rendered page with its tags taken off, which is why this happens at write time rather
 * than over the Markdown: the API pages have no Markdown behind them.
 */
export function plainTextOf(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(amp|lt|gt|quot|#39|hellip|mdash|nbsp);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", hellip: "…", mdash: "—", nbsp: " " })[e])
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A page's `<meta name=description>`, which is what a search result shows under the title:
 * sentences from the top of the page until there is enough to say what it is about. A first
 * sentence alone is often a caption or "Two kinds.", and a page that opens on a table has
 * none, so that one is described by its own headings instead.
 */
export function summaryOf({ title, body, headings = [] }) {
  const text = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^#{1,6} .*$/gm, "")
    .replace(/^\|.*$/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*] /gm, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  const plain = text
    .replace(/\s+/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]*)\*\*/g, "$1")
    .replace(/\*([^*]*)\*/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim();
  let out = "";
  for (const sentence of plain.match(/.+?(?:[.!?:](?=\s|$)|$)/g) ?? []) {
    out += sentence;
    if (out.length >= 110) break;
  }
  out = out.trim();
  if (out.length < 40 && headings.length) {
    const topics = headings.map((h) => h.text).slice(0, 8).join(", ");
    out = `${title}: ${topics.charAt(0).toLowerCase()}${topics.slice(1)}.`;
  }
  return out.length > 190 ? `${out.slice(0, 187).replace(/\s+\S*$/, "")}…` : out;
}

/**
 * How much a card says, in characters: a sentence is enough at CARD_ENOUGH, one under
 * CARD_SHORT is not, nothing runs past CARD_MOST, and CARD_WHOLE is the least that is
 * kept as it is when what follows will not fit.
 */
const CARD_WHOLE = 12;
const CARD_SHORT = 40;
const CARD_ENOUGH = 60;
const CARD_MOST = 190;

/**
 * A page's prose, block by block: paragraphs and list items, each with the markup taken
 * out. `opening` is true until the page's first table or code block, since prose below
 * one is usually about it. `mask` is the text with what was in backticks blanked, so a
 * full stop or a colon inside code is not read as the sentence's.
 */
function proseBlocks(body) {
  const blocks = [];
  let opening = true;
  let fence = false;
  let lines = [];
  const flush = () => {
    const block = plainBlock(lines.join(" "));
    if (block.text) blocks.push({ ...block, opening });
    lines = [];
  };
  for (const line of body.replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) { flush(); fence = !fence; opening = false; continue; }
    if (fence) continue;
    if (/^\s*\|/.test(line)) { flush(); opening = false; continue; }
    if (/^#{1,6} /.test(line) || line.trim() === "") { flush(); continue; }
    const item = line.match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/);
    if (item) { flush(); lines.push(item[1]); continue; }
    lines.push(line.replace(/^\s*>\s?/, "").trim());
  }
  flush();
  return blocks;
}

function plainBlock(markdown) {
  const parts = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split(/(`[^`]*`)/);
  let text = "";
  let mask = "";
  for (const part of parts) {
    const code = part.startsWith("`") && part.endsWith("`") && part.length > 1;
    const plain = code
      ? part.slice(1, -1).replace(/\s+/g, " ").trim()
      : part.replace(/\*\*/g, "").replace(/\*(?=\S)|(?<=\S)\*/g, "").replace(/\s+/g, " ");
    text += plain;
    mask += code ? "x".repeat(plain.length) : plain;
  }
  const lead = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  return { text: text.slice(lead, end), mask: mask.slice(lead, end) };
}

/** A block's sentences. Its last one ends where the block does, whatever it ends on. */
function sentencesOf({ text, mask }, block) {
  const out = [];
  let at = 0;
  for (const m of mask.match(/.+?(?:[.!?…]["”’)]*(?=\s|$)|$)/g) ?? []) {
    out.push({ text: text.slice(at, at + m.length).trim(), mask: mask.slice(at, at + m.length).trim(), block });
    at += m.length;
  }
  return out.filter((s) => s.text);
}

/**
 * Sentences from the top until the card says something: one when it is long enough, the
 * next as well when it is "There are two kinds." A paragraph that is nearly enough is
 * not filled out from the list under it. When the next sentence will not fit, the card
 * ends where a colon or semicolon leaves it whole, or on the sentences it already has,
 * and only a single sentence too long for the card is cut, at a comma or between words.
 */
function fitCard(sentences) {
  let text = "";
  let mask = "";
  let block = -1;
  let whole = "";
  for (const s of sentences) {
    if (text.length >= CARD_ENOUGH) break;
    if (text.length >= CARD_SHORT && s.block !== block) break;
    whole = text;
    text += (text ? " " : "") + s.text;
    mask += (mask ? " " : "") + s.mask;
    block = s.block;
  }
  if (text.length > CARD_MOST) {
    const clause = Math.max(mask.lastIndexOf(": ", CARD_MOST - 1), mask.lastIndexOf("; ", CARD_MOST - 1));
    if (clause >= CARD_ENOUGH) text = `${text.slice(0, clause)}.`;
    else if (whole.length >= CARD_WHOLE) text = whole;
    else {
      const comma = mask.lastIndexOf(", ", CARD_MOST - 2);
      const cut = comma >= CARD_MOST * 0.6 ? text.slice(0, comma) : text.slice(0, CARD_MOST - 1).replace(/\s+\S*$/, "");
      text = `${cut.replace(/[,;:—–-]+$/, "").trimEnd()}…`;
    }
  }
  // A sentence that led into a list or a listing ends on a colon the card has nothing after.
  return text.replace(/:$/, ".");
}

/**
 * What a page's card on its section page says: the page's opening sentence or two. A
 * page that opens on a table or a listing is described by its `###` headings, and one
 * with neither by whatever prose it has.
 */
export function cardLine({ body, headings = [] }) {
  const blocks = proseBlocks(body);
  const opening = fitCard(blocks.filter((b) => b.opening).flatMap(sentencesOf));
  if (opening.length >= CARD_SHORT) return opening;
  if (headings.length > 1) {
    let topics = "";
    for (const h of headings) {
      const next = topics ? `${topics}, ${h.text}` : h.text;
      if (next.length + 1 > CARD_MOST) break;
      topics = next;
    }
    if (topics) return `${topics}.`;
  }
  return opening || fitCard(blocks.flatMap(sentencesOf));
}

/**
 * The home page. Its feature list is the README's *What it does* section — the
 * repository's front page and the site's are the same pitch — rendered here rather than
 * copied, so the two cannot drift. Its picture is left out: the home page opens on one.
 */
function homeHtml(guides, api, base, features, render) {
  const featuresHtml = features
    ? `<h2 id="what-it-does">What it does</h2>\n${render(features.replace(/^!\[.*$/gm, "").trim())}\n`
    : "";
  return `<h1>scmJS documentation</h1>
<p class="lede">scmJS is a StarCraft: Brood War map editor that runs in a browser tab or as a desktop app. It opens, edits and saves StarCraft maps: <code>.scm</code>, <code>.scx</code> and <code>.chk</code> files and reads <code>.rep</code> files.</p>
<p class="home-shot"><img src="${base}/images/editor-plain.webp" width="1400" height="900" alt="The editor with Big Game Hunters open on the Terrain layer"></p>
<p style="font-weight: bold;">The latest version of the editor is always available at <a href="${EDITOR_URL}/" target="_blank" rel="noopener noreferrer">${EDITOR_URL.replace("https://", "")}</a>.</p>
<p>See the <a href="${base}/guide/getting-started/">getting started page</a> for more information.</p>
${featuresHtml}<h2 id="documents">The documents</h2>
<ul class="cards">
${guides.map((g) => `<li><a class="card" href="${base}${g.url}"><b>${escapeHtml(g.title)}</b><span>${escapeHtml(g.blurb)}</span></a></li>`).join("\n")}
<li><a class="card" href="${base}/api/"><b>API reference</b><span>Every call a plugin can make, group by group — plugin API version ${api.apiVersion}.</span></a></li>
</ul>
<h2 id="start">Where to start</h2>
<ul>
<li>New to the editor: <a href="${base}/guide/getting-started/">Getting started</a>, then <a href="${base}/guide/your-first-map/">Your first map</a>.</li>
<li>Making a scenario with triggers: <a href="${base}/guide/your-first-map/">Your first map</a> for the ground and the bases, then <a href="${base}/guide/triggers/">Triggers</a>, or TrigScript's <a href="${base}/trigscript/quick-start/">Quick start</a> to write them as code.</li>
<li>Bringing a map over from SCMDraft 2: <a href="${base}/guide/coming-from-scmdraft-2/">Coming from SCMDraft 2</a>.</li>
<li>Wondering whether it does the thing you need: <a href="${base}/guide/what-it-does-not-do/">What it does not do</a>.</li>
<li>Installing a plugin, or wondering what one may do: <a href="${base}/plugins/using-plugins/">Using plugins</a>.</li>
<li>Writing a plugin: try the API first in the <a href="${base}/plugins/writing-a-plugin/#trying-the-api-first">API Playground</a>, which runs code against the open map in the editor. Then <a href="${base}/plugins/writing-a-plugin/">Writing a plugin</a> and the <a href="${base}/api/">API reference</a>; <a href="https://github.com/scm-js/plugin-hello-world">Hello World</a> is the repository to copy.</li>
<li>Working on the editor itself: <a href="${base}/development/">Development</a> and <a href="${base}/map-files/">Opening and saving maps</a>.</li>
</ul>`;
}

function apiIndexHtml(api, base, opts) {
  const { reference, apiVersion } = api;
  const rows = reference.groups.map((g) => `<tr>
<th><a href="${base}/api/${g.slug}/"><code>api.${escapeHtml(g.property)}</code></a></th>
<td>${g.summary ? renderMarkdown(g.summary, { shift: 4, headingIds: false, rewriteLink: opts.rewriteLink, code: opts }) : `<p>${escapeHtml(g.name)}</p>`}</td>
</tr>`).join("\n");
  const plain = reference.plain.map((m) => `<li><code>api.${escapeHtml(m.name)}</code> — ${m.summary ? escapeHtml(stripMd(m.summary)) : escapeHtml(m.type || m.signature)}</li>`).join("\n");
  return `<h1>API reference</h1>
<p class="lede">Everything a plugin can see and do, as the editor declares it. Plugin API version ${apiVersion}; generated from <code>src/plugins/api.ts</code>, the same declarations <a href="https://www.npmjs.com/package/@scm-js/plugin-api"><code>@scm-js/plugin-api</code></a> publishes.</p>
<p>A plugin is one <code>activate(api)</code> function. Everything below hangs off that argument.</p>
${codeBlock(`import type { PluginApi } from "@scm-js/plugin-api";

export default function activate(api: PluginApi) {
  api.menu.add("Tools", { label: "Say hello", run: () => api.ui.toast({ title: "Hello" }) });
}`, opts)}
<p>Nothing here is written by hand. A member with no description has no doc comment in <code>api.ts</code>; the fix belongs there, not on this page.</p>
<p>An example marked <b>Try it</b> runs as it is written: the link opens it in the editor's <a href="${base}/plugins/writing-a-plugin/#trying-the-api-first">API Playground</a>, and nothing runs until you press Run.</p>
<h2 id="groups">Groups</h2>
<table><tbody>
${rows}
</tbody></table>
<h2 id="root">On the api object itself</h2>
<ul>
${plain}
<li><code>api.plugin</code> — the manifest of the plugin this <code>api</code> belongs to (<a href="${base}/api/ui/#plugininfo"><code>PluginInfo</code></a>).</li>
</ul>
<h2 id="examples">Plugins to read</h2>
<p>Every plugin the editor ships is a repository of its own, compiled against these declarations; <a href="${base}/plugins/plugins-to-read/">Plugins to read</a> says what each one demonstrates.</p>
<ul class="cards">
${EXAMPLE_PLUGINS.map((p) => `<li><a class="card" href="${REPO_URL.replace("/scm-js/scm-js", "/scm-js")}/${p.repo}"><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.of)}</span></a></li>`).join("\n")}
</ul>`;
}

function groupHtml(group, types, examples, opts) {
  const summary = group.summary ? renderMarkdown(group.summary, { shift: 0, headingIds: false, rewriteLink: opts.rewriteLink, code: opts }) : "";
  const detail = group.detail ? renderMarkdown(group.detail, { shift: 0, headingIds: false, rewriteLink: opts.rewriteLink, code: opts }) : "";
  const seeAlso = examples.length > 0
    ? `<h2 id="seen-in">Seen in</h2>
<ul class="cards">${examples.map((p) => `<li><a class="card" href="https://github.com/scm-js/${p.repo}"><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.of)}</span></a></li>`).join("")}</ul>`
    : "";
  return `<h1>api.${escapeHtml(group.property)}</h1>
<p class="lede">${escapeHtml(group.name)}</p>
${summary}
${detail}
<ul class="chips">${group.members.map((m) => `<li><a href="#${m.name.toLowerCase()}">${escapeHtml(m.name)}</a></li>`).join("")}</ul>
<h2 id="members">Members</h2>
${group.members.map((m) => memberHtml(m, opts)).join("\n")}
${types.length > 0 ? `<h2 id="types">Types</h2>\n<p>Declarations only this group names.</p>\n${types.map((t) => typeHtml(t, opts)).join("\n")}` : ""}
${seeAlso}`;
}

function stripMd(text) {
  return text.replace(/\s+/g, " ").replace(/`([^`]*)`/g, "$1").trim();
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(`docs: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}

export { buildApi, buildGuides, slugOf, headingsIn };
