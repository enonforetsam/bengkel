# Offline page editor

The workshop embeds `codemirror.js` directly. Its `pageCM` variable exposes the CodeMirror modules selected in `build.mjs`. All dependencies and license notices are bundled for offline use.

To regenerate the script from this directory with Node.js 22 and npm 10, run `npm ci && npm run build`. Check in the generated script with any changes to the exports or pinned dependencies, then rebuild the workshop HTML.
