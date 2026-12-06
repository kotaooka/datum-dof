import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const THREE_VERSION = '0.187.0';
const ESBUILD_VERSION = '0.28.2';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'js', 'vendor', 'three.min.js');

const used = new Set();
for (const f of ['scene.js']) {
  for (const m of readFileSync(join(ROOT, 'js', f), 'utf8').matchAll(/THREE\.([A-Za-z0-9_]+)/g)) used.add(m[1]);
}
const addons = { OrbitControls: 'controls/OrbitControls.js', CSS2DRenderer: 'renderers/CSS2DRenderer.js', CSS2DObject: 'renderers/CSS2DRenderer.js' };
const core = [...used].filter(n => !(n in addons)).sort();
const extra = [...used].filter(n => n in addons).sort();

const dir = mkdtempSync(join(tmpdir(), 'vendor-three-'));
try {
  writeFileSync(join(dir, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--silent', `three@${THREE_VERSION}`, `esbuild@${ESBUILD_VERSION}`], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
  const entry = [`export { ${core.join(', ')} } from 'three';`, ...extra.map(n => `export { ${n} } from 'three/addons/${addons[n]}';`)].join('\n');
  writeFileSync(join(dir, 'entry.js'), entry);
  const esbuild = createRequire(join(dir, 'package.json'))('esbuild');
  esbuild.buildSync({
    entryPoints: [join(dir, 'entry.js')], bundle: true, minify: true, format: 'esm', outfile: OUT, legalComments: 'none',
    banner: { js: `/* three.js r${THREE_VERSION.split('.')[1]} (MIT License, Copyright 2010-2026 Three.js Authors). Built by tools/vendor_three.mjs: ${[...core, ...extra].join(' ')} */` }
  });
  esbuild.stop?.();
  console.log(`${OUT}: ${readFileSync(OUT).length} bytes, ${core.length + extra.length} exports`);
} finally {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.warn(`could not remove ${dir}: ${e.code}`); }
}
