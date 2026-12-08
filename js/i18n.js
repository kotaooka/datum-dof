// 画面の文の切り替え。<html lang="en"> のときだけ window.I18N_EN（js/i18n-en.js）で置き換え、{0} などに値を差し込む。
export const lang = (typeof document !== 'undefined' && document.documentElement.lang) || 'ja';
const dict = lang === 'en' ? (globalThis.I18N_EN || {}) : {};
const has = Object.prototype.hasOwnProperty;

export function t(s, ...args) {
  const text = has.call(dict, s) ? dict[s] : s;
  return text.replace(/\{(\d+)\}/g, (m, i) => (args[i] === undefined ? m : String(args[i])));
}

// 自由度の記号などを並べるときの区切り（日本語は「・」、英語は「, 」）
export const list = a => a.join(lang === 'en' ? ', ' : '・');
