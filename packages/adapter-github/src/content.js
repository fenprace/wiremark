// @ts-check
/**
 * Content script: renders ```wiremark / ```wireframe fences on github.com as
 * wiremark previews. Shipped both as a Chrome extension and as a userscript
 * (scripts/build.mjs); it runs once per page and keeps up with GitHub's
 * client-side navigation through a MutationObserver.
 */
import { render } from '@wiremark/core';

import { resolveTheme } from './theme.js';

/** @typedef {import('./theme.js').WiremarkTheme} WiremarkTheme */

/**
 * @typedef {object} Block
 * @property {HTMLElement} code     hidden while the preview shows: GitHub's copy-button wrapper, or the <pre>
 * @property {HTMLElement} preview
 * @property {string} source
 * @property {string} [imageUrl]
 */

// GitHub renders an unknown fence language as `<pre lang="…"><code>`.
const SELECTOR = 'pre[lang="wiremark"], pre[lang="wireframe"]';

const STYLE = `
.wiremark-gh { position: relative; width: fit-content; max-width: 100%; margin-bottom: 16px; }
/* Showing code: collapse to a zero-height anchor so the button floats over the code block. */
.wiremark-gh--code { width: auto; height: 0; margin: 0; z-index: 1; }
.wiremark-gh-toggle {
  position: absolute; top: 8px; right: 8px;
  font: 12px/20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  padding: 0 8px; cursor: pointer; border-radius: 6px;
  color: var(--fgColor-muted, #59636e);
  background: var(--bgColor-muted, #f6f8fa);
  border: 1px solid var(--borderColor-default, #d1d9e0);
}
/* Leave room for GitHub's copy button in the code block's top-right corner. */
.wiremark-gh--code .wiremark-gh-toggle { right: 48px; }
.wiremark-gh-img { display: block; max-width: 100%; height: auto; }
.wiremark-gh-error {
  color: var(--fgColor-danger, #d1242f); white-space: pre-wrap;
  font: 12px ui-monospace, SFMono-Regular, Menlo, monospace;
}
`;

/** @type {Map<HTMLPreElement, Block>} */
const blocks = new Map();

/** @returns {WiremarkTheme} */
function currentTheme() {
  return resolveTheme(
    document.documentElement.dataset.colorMode,
    matchMedia('(prefers-color-scheme: dark)').matches,
  );
}

/** @param {Block} block */
const bodyOf = (block) => /** @type {HTMLElement} */ (block.preview.querySelector('.wiremark-gh-body'));
/** @param {Block} block */
const toggleOf = (block) => /** @type {HTMLButtonElement} */ (block.preview.querySelector('.wiremark-gh-toggle'));

/**
 * Render into an <img> backed by a blob: URL, not inline SVG: GitHub's CSP
 * (`font-src github.githubassets.com`) blocks the data: font that wiremark
 * embeds, while an SVG image document is not subject to the page CSP.
 * @param {Block} block
 * @param {WiremarkTheme} theme
 */
function paint(block, theme) {
  if (block.imageUrl) URL.revokeObjectURL(block.imageUrl);
  block.imageUrl = undefined;

  try {
    const { svg } = render(block.source, { theme });
    block.imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = document.createElement('img');
    img.className = 'wiremark-gh-img';
    img.alt = 'wiremark preview';
    img.src = block.imageUrl;
    bodyOf(block).replaceChildren(img);
    setShowingPreview(block, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const pre = document.createElement('pre');
    pre.className = 'wiremark-gh-error';
    pre.textContent = `wiremark: ${message}`;
    bodyOf(block).replaceChildren(pre);
    // Keep the source visible so the author can find the mistake.
    block.code.style.display = '';
    block.preview.classList.remove('wiremark-gh--code');
    toggleOf(block).style.display = 'none';
  }
}

/**
 * @param {Block} block
 * @param {boolean} showPreview
 */
function setShowingPreview(block, showPreview) {
  const toggle = toggleOf(block);
  bodyOf(block).style.display = showPreview ? '' : 'none';
  block.code.style.display = showPreview ? 'none' : '';
  block.preview.classList.toggle('wiremark-gh--code', !showPreview);
  toggle.textContent = showPreview ? 'Code' : 'Preview';
  toggle.style.display = '';
}

/** @param {HTMLPreElement} pre */
function attach(pre) {
  const wrapper = pre.parentElement;
  const code = wrapper?.classList.contains('snippet-clipboard-content') ? wrapper : pre;

  const preview = document.createElement('div');
  preview.className = 'wiremark-gh';
  preview.innerHTML =
    '<button type="button" class="wiremark-gh-toggle"></button><div class="wiremark-gh-body"></div>';
  code.before(preview);

  /** @type {Block} */
  const block = { code, preview, source: pre.textContent ?? '' };
  toggleOf(block).addEventListener('click', () => {
    setShowingPreview(block, block.code.style.display !== 'none');
  });
  blocks.set(pre, block);
  paint(block, currentTheme());
}

/**
 * @param {HTMLPreElement} pre
 * @param {Block} block
 */
function forget(pre, block) {
  if (block.imageUrl) URL.revokeObjectURL(block.imageUrl);
  block.preview.remove();
  blocks.delete(pre);
}

function scan() {
  // GitHub's React views may drop our node or reuse a <pre> with new text.
  for (const [pre, block] of blocks) {
    const stale =
      !pre.isConnected || !block.preview.isConnected || pre.textContent !== block.source;
    if (!stale) continue;
    forget(pre, block);
    if (!pre.isConnected) block.code.style.display = '';
  }
  for (const pre of document.querySelectorAll(SELECTOR)) {
    if (!blocks.has(/** @type {HTMLPreElement} */ (pre))) attach(/** @type {HTMLPreElement} */ (pre));
  }
}

function repaintAll() {
  const theme = currentTheme();
  for (const block of blocks.values()) {
    const showingCode = block.code.style.display !== 'none' && block.imageUrl !== undefined;
    paint(block, theme);
    if (showingCode) setShowingPreview(block, false);
  }
}

function start() {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);

  let queued = false;
  const scheduleScan = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  };

  // Turbo navigation swaps <body>, so watch the whole document.
  new MutationObserver((records) => {
    // Ignore mutations we caused inside our own preview nodes.
    const relevant = records.some(
      (r) => !(r.target instanceof Element && r.target.closest('.wiremark-gh')),
    );
    if (relevant) scheduleScan();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  new MutationObserver(repaintAll).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-color-mode'],
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaintAll);

  scan();
}

start();
