# wiremark for GitHub

Renders ` ```wireframe ` and ` ```wiremark ` fenced blocks as wiremark
previews when you browse Markdown on GitHub (files, READMEs, issues, pull
requests, gists). GitHub does not render wiremark natively.

Each block gets a floating **Code / Preview** toggle in its top-right corner.
A block with a syntax error shows the error and keeps its source visible. The
preview follows GitHub's light or dark theme.

This package is not published to npm. It builds a Chrome extension and a
userscript from the same source.

## Build

From the repository root:

```sh
npm install
npm run build --workspace @wiremark/adapter-github
```

### Chrome / Edge extension

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select `packages/adapter-github/dist/extension`.

`npm run package --workspace @wiremark/adapter-github` also writes
`dist/wiremark-github.zip` for the Chrome Web Store.

### Userscript

Install `dist/wiremark-github.user.js` in Tampermonkey or Violentmonkey.

## How it works

- `src/content.js` finds `pre[lang="wiremark"]` and `pre[lang="wireframe"]`,
  which is how GitHub outputs a fence in a language it does not know.
- A `MutationObserver` catches GitHub's client-side navigation and React re-renders.
- The SVG is shown as an `<img>` with a `blob:` URL, not as inline SVG.
  GitHub's CSP (`font-src github.githubassets.com`) blocks the `data:` font
  that core embeds in the SVG. An SVG image document is not subject to the
  page CSP, so the sketch font still loads. Because of this, `to=#id` links
  in the wireframe are not clickable.
- `scripts/build.mjs` bundles the same source into the extension and the
  userscript.
