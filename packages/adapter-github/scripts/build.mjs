// @ts-check
// Builds both targets from src/content.js:
//   dist/extension/                unpacked Chrome MV3 extension
//   dist/wiremark-github.user.js   Tampermonkey / Violentmonkey userscript
//
// The option/manifest/banner builders are exported so test/build.test.js
// checks the exact configuration that ships.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export const MATCHES = ['https://github.com/*', 'https://gist.github.com/*'];

/** @type {import('esbuild').BuildOptions} */
export const BUILD_OPTIONS = {
  entryPoints: [fileURLToPath(new URL('../src/content.js', import.meta.url))],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome110',
  minify: true,
  legalComments: 'none',
};

export function manifest() {
  return {
    manifest_version: 3,
    name: pkg.displayName,
    version: pkg.version,
    description: pkg.description,
    content_scripts: [{ matches: MATCHES, js: ['content.js'], run_at: 'document_idle' }],
  };
}

export function userscriptBanner() {
  return [
    '// ==UserScript==',
    `// @name         ${pkg.displayName}`,
    '// @namespace    https://github.com/Blackburn-Labs/wiremark',
    `// @version      ${pkg.version}`,
    `// @description  ${pkg.description}`,
    `// @license      ${pkg.license}`,
    ...MATCHES.map((m) => `// @match        ${m}`),
    '// @grant        none',
    '// @run-at       document-idle',
    '// ==/UserScript==',
    '',
  ].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = new URL('../dist/', import.meta.url);
  // start from an empty dist/ so stale artifacts never ride along into the zip
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(new URL('extension/', dist), { recursive: true });

  await build({ ...BUILD_OPTIONS, outfile: fileURLToPath(new URL('extension/content.js', dist)) });
  writeFileSync(new URL('extension/manifest.json', dist), JSON.stringify(manifest(), null, 2) + '\n');
  await build({
    ...BUILD_OPTIONS,
    outfile: fileURLToPath(new URL('wiremark-github.user.js', dist)),
    banner: { js: userscriptBanner() },
  });
  console.log(`built ${pkg.name} ${pkg.version} -> ${fileURLToPath(dist)}`);
}
