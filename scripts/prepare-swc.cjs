// Next's Windows fallback loader expects an absolute package location.
const fs = require('node:fs');
const path = require('node:path');
const source = path.dirname(require.resolve('@next/swc-wasm-nodejs/package.json'));
const target = path.join(path.dirname(require.resolve('next/package.json')), 'wasm', '@next', 'swc-wasm-nodejs');
fs.mkdirSync(target, { recursive: true });
for (const file of ['package.json', 'wasm.js', 'wasm_bg.wasm']) {
  fs.copyFileSync(path.join(source, file), path.join(target, file));
}
