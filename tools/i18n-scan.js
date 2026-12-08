// JS の文字列を集める（英語版のテストが使う）。日本語を含む文は i18n/en.json に訳が要る。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JA } from './make-en.js';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['js/app.js', 'js/steps.js', 'js/scene.js', 'js/models.js', 'js/dof.js', 'js/i18n.js'];
const LIT = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\n])*\]|[^/\\\n[])+\/[gimsuy]*(?=\s*[.,;)\]}])|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;

export function scan(files = FILES) {
  const strings = [];
  const templates = [];
  for (const f of files) {
    const src = readFileSync(new URL(f, ROOT), 'utf8');
    for (const m of src.matchAll(LIT)) {
      const lit = m[0];
      if (lit[0] === '/') continue;
      if (lit[0] === '`') {
        const outside = lit.replace(/\$\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, '');
        if (JA.test(outside)) templates.push({ file: f, text: lit });
        for (const inner of lit.matchAll(/'(?:\\.|[^'\\\n])*'/g)) strings.push({ file: f, text: Function('return ' + inner[0])() });
        continue;
      }
      strings.push({ file: f, text: Function('return ' + lit)() });
    }
  }
  return { strings, templates };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { strings, templates } = scan();
  console.log(JSON.stringify([...new Set(strings.filter(s => JA.test(s.text)).map(s => s.text))], null, 1));
  if (templates.length) console.log('TEMPLATES WITH JA:', templates.map(t => t.file + ': ' + t.text.slice(0, 80)));
}
