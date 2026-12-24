/**
 * The documentation site generator (`scripts/build-docs.mjs` and `scripts/lib/docs/`).
 *
 * What is worth pinning is the two things that go wrong silently. One is the split: the
 * site's pages *are* the `##` headings of `README.md` and `docs/*.md`, so a `#` inside a
 * fenced shell block becoming a page, or a section losing its body, would publish a
 * broken site from documents that read perfectly on GitHub. The other is the links:
 * those documents are written to be read as blobs, and every relative path in them has
 * to become either a page here or a link back to the repository — a rule with no visible
 * symptom short of clicking every link.
 *
 * The API reference is generated from `plugin-api/index.d.ts`, which a clone does not
 * have until `npm run build:plugin-types` runs, so those cases skip when it is absent
 * (as the real-map suites do) rather than failing a fresh checkout.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
// @ts-expect-error - plain .mjs build scripts, imported for their pure parts.
import { headingsIn, renderMarkdown, slug, splitPages } from "../scripts/lib/docs/markdown.mjs";
// @ts-expect-error - as above.
import { buildGuide, linkResolver, MOVED, redirects, resolvePath, SOURCES } from "../scripts/lib/docs/site.mjs";
// @ts-expect-error - as above.
import { buildReference, docCommentFor, isGroupType, parseDeclarations, parseDoc, assignTypes } from "../scripts/lib/docs/api.mjs";
// @ts-expect-error - as above.
import { highlight } from "../scripts/lib/docs/render.mjs";
// @ts-expect-error - as above.
import { codeBlocksOf, playgroundUrl, runnableSnippets } from "../scripts/lib/docs/tryit.mjs";
// @ts-expect-error - as above.
import { cardLine, llmsText, plainTextOf, sitemapXml, summaryOf } from "../scripts/build-docs.mjs";
// @ts-expect-error - as above.
import { docFiles, wrap, WIDTH } from "../scripts/wrap-docs.mjs";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const DTS = join(root, "plugin-api/index.d.ts");
const haveTypes = existsSync(DTS);

describe("splitting a guide into pages", () => {
  it("takes the `#` as the title and a page per `##`", () => {
    const { title, intro, sections } = splitPages("# Title\n\nlede\n\n## One\n\na\n\n## Two\n\nb\n");
    expect(title).toBe("Title");
    expect(intro).toBe("lede");
    expect(sections.map((s: { title: string }) => s.title)).toEqual(["One", "Two"]);
    expect(sections[1].body).toBe("b");
  });

  it("leaves a `#` inside a fenced block alone", () => {
    const { sections } = splitPages("# T\n\n```sh\n# a comment\n## another\n```\n\n## Real\n\nx\n");
    expect(sections.map((s: { title: string }) => s.title)).toEqual(["Real"]);
    expect(headingsIn("```sh\n## no\n```\n\n### yes\n")).toEqual([{ depth: 3, text: "yes", slug: "yes" }]);
  });

  it("slugs a heading the way GitHub does, so the documents' own `#fragment` links still land", () => {
    expect(slug("What works, and what does not")).toBe("what-works-and-what-does-not");
    expect(slug("`api.terrain` and ISOM")).toBe("apiterrain-and-isom");
    expect(slug("Für Elise")).toBe("für-elise");
  });

  it("keeps every line of every guide: nothing is dropped between the pages", () => {
    for (const source of SOURCES) {
      const text = read(source.file);
      const { intro, sections } = splitPages(text);
      const kept = [intro, ...sections.map((s: { body: string }) => s.body)].join("\n").split("\n").filter((l: string) => l.trim()).length;
      const headings = headingsIn(text).filter((h: { depth: number }) => h.depth <= 2).length;
      const all = text.split("\n").filter((l) => l.trim()).length;
      expect(kept).toBe(all - headings);
    }
  });

  it("gives every guide at least two pages", () => {
    for (const source of SOURCES) {
      expect(buildGuide(source, read(source.file)).pages.length).toBeGreaterThan(1);
    }
  });
});

describe("links", () => {
  const guides = SOURCES.map((s: { file: string }) => buildGuide(s, read(s.file)));
  const resolve = linkResolver(guides);

  it("resolves a path against the document it was written in", () => {
    expect(resolvePath("docs/plugins.md", "../README.md")).toEqual({ path: "README.md", above: 0 });
    expect(resolvePath("README.md", "docs/game-data.md")).toEqual({ path: "docs/game-data.md", above: 0 });
    expect(resolvePath("docs/development.md", "../../releases")).toEqual({ path: "releases", above: 1 });
  });

  it("turns a cross-document link into a page here", () => {
    expect(resolve("README.md", "docs/plugins.md")).toBe("/plugins/");
    expect(resolve("docs/plugins.md", "guide.md")).toBe("/guide/");
    expect(resolve("docs/development.md", "game-data.md#getting-the-files")).toBe("/game-data/getting-the-files/");
  });

  it("sends a `#fragment` to whichever page that heading ended up on", () => {
    const at = resolve("docs/guide.md", "#keyboard-and-preferences");
    expect(at).toBe("/guide/keyboard-and-preferences/");
  });

  it("keeps the README off the site, and sends a guide's link to it to the home page", () => {
    expect(SOURCES.map((s: { file: string }) => s.file)).not.toContain("README.md");
    expect(resolve("docs/guide.md", "../README.md#documentation")).toBe("/");
    // The README's links into the guide, as the home page renders them.
    expect(resolve("README.md", "docs/guide.md#saving")).toBe("/guide/checking-testing-and-saving/#saving");
  });

  it("keeps the README section the home page renders as its feature list", () => {
    expect(read("README.md")).toContain("\n## Features\n");
  });

  it("leaves no README link into the guide pointing at a heading it does not have", () => {
    const headings = new Set(headingsIn(read("docs/guide.md")).map((h: { slug: string }) => h.slug));
    for (const m of read("README.md").matchAll(/\]\(docs\/guide\.md#([^)]+)\)/g)) expect(headings.has(m[1]), m[1]).toBe(true);
  });

  it("sends everything else in the repository back to GitHub, and leaves absolute links alone", () => {
    expect(resolve("README.md", "LICENSE")).toBe("https://github.com/scm-js/scm-js/blob/main/LICENSE");
    expect(resolve("docs/development.md", "../../releases")).toBe("https://github.com/scm-js/scm-js/releases");
    expect(resolve("README.md", "https://editor.scmjs.dev")).toBe("https://editor.scmjs.dev");
  });

  it("serves the guides' pictures from the site rather than sending them to a blob page", () => {
    expect(resolve("README.md", "docs/images/units.webp")).toBe("/images/units.webp");
    expect(resolve("docs/plugins.md", "images/paint.webp")).toBe("/images/paint.webp");
    const html = renderMarkdown("![The Units layer](docs/images/units.webp)", { rewriteLink: (h: string) => resolve("README.md", h) });
    expect(html).toContain('src="/images/units.webp"');
  });

  it("names no picture that is not in docs/images", () => {
    for (const guide of guides) {
      const text = read(guide.file);
      for (const m of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
        const { path } = resolvePath(guide.file, m[1]);
        expect(existsSync(join(root, path)), `${guide.file}: ${m[1]}`).toBe(true);
      }
    }
  });

  it("leaves no relative link in any guide pointing at a file the site does not serve", () => {
    for (const guide of guides) {
      for (const page of guide.pages) {
        const html = renderMarkdown(page.body, { rewriteLink: (h: string) => resolve(guide.file, h) });
        for (const m of html.matchAll(/href="([^"]+)"/g)) {
          expect(m[1], `${guide.file} § ${page.title}`).toMatch(/^(https?:|\/|#)/);
        }
      }
    }
  });
});

describe("rendering", () => {
  it("gives a heading an id and an anchor, shifted to the page's own level", () => {
    const html = renderMarkdown("### Deep\n", { shift: -1 });
    expect(html).toContain('<h2 id="deep">');
    expect(html).toContain('href="#deep"');
  });

  it("colours code and links the names it is given", () => {
    const html = highlight('const x: Rect = { x0: 0 }; // note', { names: new Set(["Rect"]), urlFor: () => "/api/types/#rect" });
    expect(html).toContain('<a class="t" href="/api/types/#rect">Rect</a>');
    expect(html).toContain('<span class="k">const</span>');
    expect(html).toContain('<span class="c">// note</span>');
  });

  it("colours a guide's fenced blocks by the language the fence names", () => {
    const ts = renderMarkdown("```ts\nconst r: Rect = f(); // note\n```", { code: { names: new Set(["Rect"]), urlFor: () => "/api/types/#rect" } });
    expect(ts).toContain('<pre><code class="language-ts"><span class="k">const</span>');
    expect(ts).toContain('<a class="t" href="/api/types/#rect">Rect</a>');
    const sh = renderMarkdown("```sh\nnpm run dev   # it's the dev server\necho \"a#b\"\n```");
    expect(sh).toContain('<span class="c"># it&#39;s the dev server</span>');
    expect(sh).toContain('<span class="s">&quot;a#b&quot;</span>');
    const trig = renderMarkdown('```trigedit\nSet Deaths("Player 1", "Terran Marine", Add, 1);\n```');
    expect(trig).toContain('<span class="f">Set Deaths</span>(<span class="s">&quot;Player 1&quot;</span>');
    expect(trig).toContain('<span class="n">1</span>');
    expect(renderMarkdown("```yaml\n- name: build # ci\n```")).toContain('<span class="k">name</span>: build <span class="c"># ci</span>');
  });

  it("leaves a block in no language it knows as it was, escaped", () => {
    expect(renderMarkdown("```text\na < b // not a comment\n```")).toBe('<pre><code class="language-text">a &lt; b // not a comment\n</code></pre>');
    expect(renderMarkdown("```\nconst a = 1;\n```")).toBe("<pre><code>const a = 1;\n</code></pre>");
  });

  it("escapes what it does not colour", () => {
    expect(highlight("a < b && c > d")).toContain("&lt;");
    expect(plainTextOf("<p>a &amp; <code>b</code></p>")).toBe("a & b");
  });

  it("takes a page's opening sentence for its card", () => {
    const card = (body: string, headings: { text: string }[] = []) => cardLine({ body, headings });
    const long = "Layers along the left rail, each with a palette of its own and a set of tools.";
    expect(card(`${long} And more.\n\nNext para.`)).toBe(long);
    expect(card("![The editor window](docs/images/editor.webp)\n\nThe parts of the window, each numbered in the picture.")).toBe("The parts of the window, each numbered in the picture.");
    // A sentence that says too little takes the next one with it.
    expect(card("There are two kinds of sprite. Pure sprites are a graphic drawn where it stands.")).toBe("There are two kinds of sprite. Pure sprites are a graphic drawn where it stands.");
    // Markup goes, and what was in backticks is not read for punctuation.
    expect(card("The revision is the `VER ` value. It decides which *sections* the game **reads**:\n\n| a |")).toBe("The revision is the VER value. It decides which sections the game reads.");
    expect(card("**`on.*` runs a function each time something happens to a unit**, from the frame it is written on.")).toBe("on.* runs a function each time something happens to a unit, from the frame it is written on.");
    expect(card("The files are `a. b` and `c: d`, which the editor reads when it opens a map of this kind.")).toBe("The files are a. b and c: d, which the editor reads when it opens a map of this kind.");
  });

  it("gives a card whole sentences where it can", () => {
    const card = (body: string, headings: { text: string }[] = []) => cardLine({ body, headings });
    const tail = "one, two and three, ".repeat(12);
    // Too long: ended at the colon, where it is still a sentence.
    expect(card(`The editor opens replays and shows, on the map the game was played on, what the players did: ${tail}and more.`)).toBe("The editor opens replays and shows, on the map the game was played on, what the players did.");
    // A short sentence stays alone when the next will not fit.
    expect(card(`Each player's race. In a game ${tail}and more.`)).toBe("Each player's race.");
    // One sentence too long for the card is cut after a word, never inside one.
    const cut = card(`A protected map is ${tail}and more.`);
    expect(cut.length).toBeLessThanOrEqual(190);
    expect(cut).toMatch(/(one|two and three)…$/);
    // A list is prose, a continuation line with it; a paragraph that is nearly enough is not filled from the list.
    expect(card("- The command line keeps and lists plugins and never\n  runs them on your computer.\n- Another.")).toBe("The command line keeps and lists plugins and never runs them on your computer.");
    expect(card("1. Install the app and sign in.\n2. Download the extension for your computer:\n   - Windows")).toBe("Install the app and sign in. Download the extension for your computer.");
    expect(card("The window has nine parts, numbered below.\n\n1. **Menu bar.** Everything.")).toBe("The window has nine parts, numbered below.");
  });

  it("describes a page that opens on a table or a listing by its headings", () => {
    const headings = [{ text: "Conditions and actions" }, { text: "Names from the map" }];
    expect(cardLine({ body: "A trigger is one call:\n\n```ts\ntrigger();\n```\n\nProse about the listing, which is not the page's opening.", headings })).toBe("Conditions and actions, Names from the map.");
    expect(cardLine({ body: "### Terms\n\n| a | b |\n\nProse about the table above, further down the page.", headings })).toBe("Conditions and actions, Names from the map.");
    expect(cardLine({ body: "```sh\nnpm run dev\n```\n\nThe dev server." })).toBe("The dev server.");
    expect(cardLine({ body: "| a |" })).toBe("");
  });

  it("has something to say on every page's card", () => {
    for (const source of SOURCES) {
      for (const page of buildGuide(source, read(source.file)).pages) {
        const card: string = cardLine(page);
        const where = `${source.file} ▸ ${page.title}: "${card}"`;
        expect(card.length, where).toBeGreaterThanOrEqual(12);
        expect(card.length, where).toBeLessThanOrEqual(190);
        expect(card, where).not.toMatch(/ {2}|:$/);
        expect(/^\d+\.$/.test(card), where).toBe(false);
      }
    }
  });

  it("describes a page with enough of its opening to say what it is about", () => {
    const body = "![A picture](docs/images/x.webp)\n\nTwo kinds. Pure sprites are a graphic drawn where it stands with no unit behind it, at editor.scmjs.dev or anywhere else. Then more text that is not needed here.";
    expect(summaryOf({ title: "Sprites", body })).toBe("Two kinds. Pure sprites are a graphic drawn where it stands with no unit behind it, at editor.scmjs.dev or anywhere else.");
    const table = "### Map files\n\n| a | b |\n| --- | --- |\n\n### Terrain\n\n| c | d |";
    expect(summaryOf({ title: "What works", body: table, headings: [{ text: "Map files" }, { text: "Terrain" }] })).toBe("What works: map files, Terrain.");
    expect(summaryOf({ title: "Nothing", body: "| a |" })).toBe("");
  });

  it("lists every page in the sitemap", () => {
    const xml = sitemapXml("https://docs.example", [{ path: "/", changed: "" }, { path: "/guide/", changed: "2026-12-01" }]);
    expect(xml).toContain("<loc>https://docs.example/</loc>");
    expect(xml).toContain("<loc>https://docs.example/guide/</loc><lastmod>2026-12-01</lastmod>");
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it("knows which lines of the guide a page came from, for the date it was changed", () => {
    const text = "# T\n\nlede\n\n## One\n\na\n\n## Two\n\nb";
    const lines = text.split("\n");
    const of = splitPages(text).sections.map((s: { from: number; to: number }) => lines.slice(s.from - 1, s.to).join("\n").trim());
    expect(of).toEqual(["## One\n\na", "## Two\n\nb"]);
  });

  it("lists the pages in llms.txt under their guide, with what each is about", () => {
    const text = llmsText("https://docs.example", [
      { title: "Home", path: "/", description: "x", section: "Home" },
      { title: "User guide", path: "/guide/", description: "How to use it.", section: "User guide" },
      { title: "Terrain", path: "/guide/terrain/", description: "", section: "User guide" },
    ]);
    expect(text).toMatch(/^# scmJS documentation\n\n> /);
    expect(text).toContain("## User guide\n\n- [User guide](https://docs.example/guide/): How to use it.\n- [Terrain](https://docs.example/guide/terrain/)\n");
    expect(text).not.toContain("[Home]");
  });
});

describe("doc comments", () => {
  it("reads the comment above a declaration, and only that one", () => {
    const source = "/** first */\ninterface A {}\n// a note\n/** second */\ninterface B {}\n";
    const decls = parseDeclarations(source);
    expect(decls.map((d: { name: string; summary: string }) => [d.name, d.summary])).toEqual([["A", "first"], ["B", "second"]]);
  });

  it("keeps the indentation inside a comment, so a code sample survives", () => {
    const source = "/**\n * Text.\n *\n *     indented\n */\ninterface A {}\n";
    const decls = parseDeclarations(source);
    expect(decls[0].summary).toBe("Text.\n\n    indented");
  });

  it("splits `@example` out of the prose", () => {
    const doc = parseDoc("Does a thing.\n\n@example\nconst a = 1;\n\n@deprecated use b");
    expect(doc.summary).toBe("Does a thing.");
    expect(doc.examples).toEqual(["const a = 1;"]);
    expect(doc.tags).toEqual([{ name: "deprecated", text: "use b" }]);
  });

  it("is the same reader `docCommentFor` uses on a member", () => {
    const source = "interface A {\n  /** m. */\n  m(): void;\n}\n";
    expect(parseDeclarations(source)[0].members[0].summary).toBe("m.");
    expect(typeof docCommentFor).toBe("function");
  });
});

/**
 * `docs/plugins.md` is the plugin author's guide, and both ways it goes wrong are quiet.
 *
 * It can go **stale**: a group renamed or a member dropped leaves prose naming a call that
 * no longer exists, and a reader only finds out when their plugin does not compile. Every
 * `api.x.y` in it is therefore resolved against the declarations — inline code and prose
 * as well as fenced blocks, since the wrong ones found by hand (`api.on` for
 * `api.events.on`) were all in prose.
 *
 * And it can drift **off-audience**: the whole document is written for somebody who has
 * the npm package and none of this repository (the editor's half is
 * `docs/development.md#the-plugin-host`). A Jotai atom or a `src/` path in it is a fact
 * they cannot act on, so it belongs over there.
 */
describe.skipIf(!haveTypes)("the plugin guide", () => {
  const guide = read("docs/plugins.md");
  const reference = haveTypes ? buildReference(readFileSync(DTS, "utf8")) : null;

  it("names no call the API does not declare", () => {
    const groups = new Map(reference!.groups.map((g: { property: string }) => [g.property, g]));
    const root = new Set([...groups.keys(), ...reference!.plain.map((m: { name: string }) => m.name)]);
    const bad: string[] = [];
    for (const m of guide.matchAll(/\bapi\.([A-Za-z_]\w*)(?:\.([A-Za-z_]\w*))?/g)) {
      const [, group, member] = m;
      if (group === "ts") continue; // `api.ts`, the editor's own file, named on the host side
      if (!root.has(group)) { bad.push(`api.${group}`); continue; }
      const g = groups.get(group) as { members: { name: string }[] } | undefined;
      if (g && member && !g.members.some((x) => x.name === member)) bad.push(`api.${group}.${member}`);
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it("documents every group of the API", () => {
    const tour = guide.slice(guide.indexOf("## The API, group by group"), guide.indexOf("## Plugins to read"));
    const missing = reference!.groups.filter((g: { property: string }) => !tour.includes(`api.${g.property}`));
    expect(missing.map((g: { property: string }) => g.property)).toEqual([]);
  });

  it("keeps the editor's internals out of it", () => {
    const internals = /\b(\w+Atom|src\/[\w./-]+|host\.ts|loader\.ts|builtin\.ts|MapViewport|MenuBar|usePlugins|Jotai)\b/g;
    expect([...new Set([...guide.matchAll(internals)].map((m) => m[0]))]).toEqual([]);
  });
});

/**
 * The guides are written for readers — map makers, mod makers, developers meeting the
 * format — and not as implementation notes (those are `.claude/internals/` and the source's
 * own comments). Each guide in `GUIDES` ends with one "In the source" section that points a
 * developer at the modules; that section is the only place a `src/` path belongs. The
 * prose rule also covers the guides with no such section (the user guide, the installing
 * guide, the three TrigScript guides and the README): no `src/` path at all. An atom or hook
 * name belongs in none of them.
 */
describe("the map files and game data guides", () => {
  const GUIDES = ["docs/file-formats.md", "docs/game-data.md", "docs/triggers.md", "docs/chk-format.md", "docs/cli.md", "docs/ai-tools.md", "docs/core.md", "docs/mods.md", "docs/bots.md"];
  const MARKER = "## In the source";
  const BOT_INTERFACE_NAMES = new Set(["useTech", "useMapSettings", "useDefault"]);

  it("end with the one section that names the source", () => {
    for (const file of GUIDES) {
      const text = read(file);
      const at = text.indexOf(MARKER);
      expect(at, file).toBeGreaterThan(0);
      expect(text.indexOf("\n## ", at + 1), `${file}: a section after ${MARKER}`).toBe(-1);
    }
  });

  it("keep the editor's internals out of the prose", () => {
    for (const file of [...GUIDES, "docs/installing.md", "docs/guide.md", "docs/trigscript.md", "docs/trigscript-language.md", "docs/trigscript-library.md", "README.md"]) {
      const text = read(file);
      const prose = text.includes(MARKER) ? text.slice(0, text.indexOf(MARKER)) : text;
      const paths = [...prose.matchAll(/\bsrc\/[\w./-]+/g)].map((m) => m[0]);
      expect(paths, file).toEqual([]);
      // Two members of the bot interface read like hooks and are not: a unit's `useTech` order
      // and `init.useMapSettings`, which the bot guide has to name. `useDefault` is a field of the settings
      // `scmjs map set --settings` takes (the Unit Settings dialog's "use default" tick).
      const names = [...text.matchAll(/\b(\w+Atom|use[A-Z]\w+|Jotai)\b/g)].map((m) => m[0]).filter((name) => !BOT_INTERFACE_NAMES.has(name));
      expect(names, file).toEqual([]);
    }
  });
});

describe.skipIf(!haveTypes)("the API reference", () => {
  const dts = haveTypes ? readFileSync(DTS, "utf8") : "";

  it("finds a group for every `…Api` member of PluginApi", () => {
    const reference = buildReference(dts);
    expect(reference.groups.length).toBeGreaterThan(15);
    for (const group of reference.groups) {
      expect(isGroupType(group.name)).toBe(true);
      expect(group.members.length).toBeGreaterThan(0);
    }
    // What is left on the root is data, `log` and `scope`, not a group with no page.
    expect(reference.plain.map((m: { name: string }) => m.name).sort()).toEqual(["apiVersion", "log", "plugin", "scope"]);
  });

  it("documents every group, so no page reads as a bare interface name", () => {
    const missing = buildReference(dts).groups.filter((g: { summary: string }) => !g.summary);
    expect(missing.map((g: { property: string }) => g.property)).toEqual([]);
  });

  it("puts every declared type on exactly one page", () => {
    const reference = buildReference(dts);
    const { perGroup, shared } = assignTypes(reference);
    const placed = [...perGroup.values()].flat().length + shared.length;
    expect(placed).toBe(reference.types.length);
    const names = new Set([...[...perGroup.values()].flat(), ...shared].map((t: { name: string }) => t.name));
    expect(names.size).toBe(reference.types.length);
  });
});

describe("Try it links", () => {
  it("carry the snippet in the playground's link format and offer the plugin", () => {
    const code = 'console.log("한", api.document.info());';
    const url = new URL(playgroundUrl("https://editor.scmjs.dev", code));
    expect(url.searchParams.get("plugin")).toBe("github:scm-js/plugin-api-playground");
    const param = url.searchParams.get("playground")!;
    expect(param[0]).toBe("1");
    expect(inflateRawSync(Buffer.from(param.slice(1), "base64url")).toString("utf8")).toBe(code);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("pick the ```ts and ```js blocks out of a guide", () => {
    expect(codeBlocksOf("text\n```ts\napi.log(1);\n```\n```json\n{}\n```\n```js\nlet a;\n```\n")).toEqual(["api.log(1);", "let a;"]);
  });

  it("go on the blocks the renderer is told run, and nowhere else", () => {
    const html = renderMarkdown("```ts\napi.log(1);\n```\n\n```ts\napi.log(2);\n```", { tryIt: (code: string) => (code === "api.log(1);" ? "https://e/?a=1&b=2" : null) });
    expect(html.match(/class="try-it"/g)).toHaveLength(1);
    expect(html).toContain('href="https://e/?a=1&amp;b=2"');
    expect(html).toContain('api.log(<span class="n">2</span>);');
  });

  it.skipIf(!haveTypes)("only on examples that type-check as they are written", () => {
    const dts = readFileSync(DTS, "utf8");
    const good = 'const info = api.document.info();\nconsole.log(info?.name);';
    const plugin = 'import type { PluginApi } from "@scm-js/plugin-api";\nexport default function activate(api: PluginApi) {\n  api.menu.add("Tools", { label: "Hi", run: () => api.log("hi") });\n}';
    const fragment = "api.document.edit(\"Fill\", (tx) => tx.fillFlat(rect, terrain));";
    const unrelated = "const x = 1;";
    expect([...runnableSnippets([good, plugin, fragment, unrelated, good], dts)]).toEqual([good, plugin]);
  });
});

describe("the guides' prose", () => {
  it(`is wrapped at ${WIDTH} columns (node scripts/wrap-docs.mjs rewraps it)`, () => {
    for (const file of docFiles(root)) expect(wrap(read(file)) === read(file), file).toBe(true);
  });

  it("renders the same after wrapping", () => {
    const loose = read("docs/guide.md").split("\n\n").slice(0, 40).map((p: string) => p.replace(/\n(?!\s*([-*|#>`]|\d+\.))/g, " ")).join("\n\n");
    const flat = (html: string) => html.replace(/\s+/g, " ");
    expect(flat(renderMarkdown(wrap(loose)))).toBe(flat(renderMarkdown(loose)));
  });
});

describe("old addresses", () => {
  const guides = SOURCES.map((s: { file: string }) => buildGuide(s, read(s.file)));
  const pages = new Set(guides.flatMap((g: { url: string; pages: { url: string }[] }) => [g.url, ...g.pages.map((p) => p.url)]));
  const sent = new Map(redirects(guides).map((r: { from: string; to: string }) => [r.from, r.to]));

  it("sends a heading that used to be a page to its anchor", () => {
    expect(sent.get("/triggers/set-deaths/")).toBe("/triggers/actions/#set-deaths");
  });

  it("forwards only to pages the site has, and never shadows one", () => {
    for (const [from, to] of sent) {
      expect(pages.has(from), from).toBe(false);
      expect(pages.has(to.replace(/#.*$/, "")), `${from} → ${to}`).toBe(true);
    }
    for (const from of Object.keys(MOVED)) expect(sent.has(from) || pages.has(from), from).toBe(true);
  });
});
