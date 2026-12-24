// Packs the game into one html file that opens with a double click.
// Usage: node build.mjs [out.html]   (needs esbuild installed where you run it: npm i esbuild)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { build } = createRequire(join(process.cwd(), 'x.js'))('esbuild');
const out = resolve(process.argv[2] || join(root, 'dist/september-1939.html'));

const missing = {
  name: 'missing-parts',
  setup(b) {
    b.onResolve({ filter: /^\.\/\w+\/index\.js$/ }, (a) => {
      try { readFileSync(join(a.resolveDir, a.path)); } catch { return { path: a.path, namespace: 'missing' }; }
    });
    b.onLoad({ filter: /.*/, namespace: 'missing' }, (a) => {
      console.warn('missing part:', a.path);
      return { contents: `export function create() { throw new Error('missing'); }` };
    });
  },
};
const res = await build({
  entryPoints: [join(root, 'src/main.js')], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8',
  alias: { three: join(root, 'vendor/three.module.js'), 'three/addons': join(root, 'vendor/addons') },
  plugins: [missing], legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
html = html.replace(/<script type="module"[^>]*><\/script>/, () => `<!-- Uses three.js r188, MIT licence, three.js authors -->\n<!-- Heads made from the Microsoft Rocketbox Avatar Library.\n${readFileSync(join(root, 'tools/models/ROCKETBOX-LICENSE.txt'), 'utf8').trim()} -->\n<script>${js}</script>`);
writeFileSync(out, html);
console.log(out, (html.length / 1e6).toFixed(2) + ' MB');
