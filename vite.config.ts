import { copyFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// @ts-expect-error - a plain .mjs module, shared with the tests.
import { buildNotices } from './scripts/lib/notices.mjs'

// The app's version is package.json's, injected as `__APP_VERSION__` (src/version.ts) so the
// splash, the About dialog and the packaged installers all say the same thing. CI rewrites
// package.json before building, so a nightly build carries its own prerelease string.
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

/** src/version.ts#shortVersion, kept in step by hand. */
function shortVersion(v: string): string {
  const dash = v.indexOf('-')
  if (dash < 0) return v.split('+')[0]
  const channel = v.slice(dash + 1).split(/[.+]/)[0]
  return channel ? `${v.slice(0, dash)}-${channel}` : v.slice(0, dash)
}

// https://vite.dev/config/
export default defineConfig(() => ({
  // kascade is only imported inside the extraction worker, on the Remastered route, so the
  // dev server does not see it at startup. Left to find it then, it pre-bundles it mid-install
  // and reloads the page — which looks like the editor restarting and loses the install.
  optimizeDeps: { include: ['kascade'] },
  plugins: [
    react(),
    // `index.html` carries the boot splash (the markup that paints before the bundle
    // evaluates), and its version line has to say the same thing `src/version.ts` does.
    // Vite substitutes `%FOO%` in HTML only for env vars, so this does that one token.
    {
      name: 'scmjs-html-version',
      // The rule is `shortVersion` in src/version.ts (the release plus the channel it was
      // cut on, so a nightly does not read as a release nobody shipped) — copied rather
      // than imported, since this config is its own TypeScript project. Change both.
      // The interface size's early script reads the preferences under the key this build
      // keeps them at: the hosted nightly keeps its own (src/app/storage.ts#namespaced).
      // The hosted nightly is `noindex`, so it must not name the stable editor as its canonical.
      transformIndexHtml: (html: string) =>
        (process.env.SCMJS_SITE === 'nightly' ? html.replace(/\s*<link rel="canonical"[^>]*>/, '') : html)
          .replace(/%APP_VERSION_SHORT%/g, shortVersion(version))
          .replace(/%SCMJS_PREFS_KEY%/g, process.env.SCMJS_SITE === 'nightly' ? 'scmjs-nightly.prefs' : 'scmjs.prefs'),
    },
    // The page again as `404.html`, which is what GitHub Pages answers a path it has no
    // file for. Links into the editor are paths — a shared map's invite is
    // `share/<invite>` — so the editor has to open at any of them. nginx (docker/) and the
    // dev server fall back to index.html themselves; the file is harmless there.
    {
      name: 'scmjs-404',
      apply: 'build' as const,
      writeBundle({ dir }: { dir?: string }) {
        if (dir) copyFileSync(join(dir, 'index.html'), join(dir, '404.html'))
      },
    },
    // The license texts of everything compiled in, at the root of the bundle so the web
    // zip, the installers and the container image all carry them (scripts/lib/notices.mjs).
    {
      name: 'scmjs-notices',
      apply: 'build' as const,
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'THIRD-PARTY-NOTICES.txt',
          source: buildNotices(fileURLToPath(new URL('.', import.meta.url))),
        })
      },
    },
  ],
  // Where the site is served from: GitHub Pages under a repository path needs `/scm-js/`,
  // a custom domain and the desktop app want `/`. The build workflow sets it.
  base: process.env.SCMJS_BASE || '/',
  // Three pages of one build: the editor, the Game Data page (`data.html`) — what a
  // browser holds of the game's files, without the editor around it — and the installer
  // (`install.html`), which another page of the site frames to have a folder installed.
  // They share chunks.
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        data: fileURLToPath(new URL('./data.html', import.meta.url)),
        install: fileURLToPath(new URL('./install.html', import.meta.url)),
      },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(version),
    // "nightly" for the hosted nightly only, which shares scmjs.dev with the stable editor (`src/site.ts`).
    __SCMJS_SITE__: JSON.stringify(process.env.SCMJS_SITE ?? ''),
  },
}))
