import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const entry = `
export {EditorView, Decoration, WidgetType, keymap, placeholder, ViewPlugin,
        drawSelection, highlightSpecialChars} from '@codemirror/view';
export {EditorState, EditorSelection, StateEffect, StateField, Prec,
        Transaction, Text} from '@codemirror/state';
export {defaultKeymap, history, historyKeymap, undo, redo, isolateHistory}
  from '@codemirror/commands';
`;

const {metafile, outputFiles} = await build({
  stdin: {contents: entry, resolveDir: process.cwd()},
  bundle: true, minify: true, metafile: true, write: false,
  globalName: 'pageCM', format: 'iife', target: 'es2020', platform: 'browser',
  legalComments: 'inline'
});
const [output] = Object.values(metafile.outputs);
if (outputFiles.length !== 1 || output.imports.length) throw Error('Expected a self-contained script');

// Include the full license for every package that contributes code. Identical
// notices can be shared, including only when the copyright text also matches.
const packages = new Set();
for (const [path, input] of Object.entries(output.inputs)) {
  if (!input.bytesInOutput || path === '<stdin>') continue;
  const dir = path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)?.[1];
  if (!dir) throw Error('Check license for ' + path);
  packages.add(dir);
}
const notices = new Map();
for (const dir of [...packages].sort()) {
  const {name, version} = JSON.parse(readFileSync(dir + '/package.json', 'utf8'));
  const license = readFileSync(dir + '/LICENSE', 'utf8').trim();
  if (license.includes('*/')) throw Error('Unexpected license comment in ' + name);
  if (!notices.has(license)) notices.set(license, []);
  notices.get(license).push(name + '@' + version);
}
const header = [...notices].map(([text, names]) => names.join(', ') + '\n' + text).join('\n\n');
const script = '/*! Bundled by editor/build.mjs\n' + header + '\n*/\n' + outputFiles[0].text;
if (/<\/script|<!--|\/\* pack-|__BADGE_CATALOG__|__PACK_/i.test(script)) {
  throw Error('Unexpected HTML or template marker in editor script');
}
writeFileSync('codemirror.js', script);
console.log('codemirror.js', Buffer.byteLength(script), 'bytes,', gzipSync(script).length,
            'gzipped,', packages.size, 'licensed packages');
