/* ============================================================================
 * smith-i18n — tiny translation layer.
 *
 * English is the source language: every user-visible string is written in
 * English in the page and in the code, and looked up here as-is. A locale is a
 * plain { "English text": "translation" } object registered by the
 * "smith-i18n-data" script. A missing key falls back to the English text.
 *
 *   t('Zero or infinite impedance.')             -> translated string
 *   t('{0} points', n)                           -> {0}, {1}... are replaced by the arguments
 *   applyStatic(root)                            -> translates the static HTML (text nodes,
 *                                                   title / aria-label / placeholder attributes)
 * ========================================================================== */
const SmithI18n = (() => {
  'use strict';
  const LANGS = [['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['es', 'Español']];
  const dicts = {};
  let lang = 'en';
  const format = (s, args) => (args.length ? s.replace(/\{(\d+)\}/g, (m, i) => (i < args.length ? String(args[i]) : m)) : s);
  // Variants: alternative wordings of some keys, chosen in the settings (e.g. "shunt" for "parallel").
  // A language without the chosen variant keeps its usual wording.
  const variants = {};
  let variant = null;
  const has = (o, key) => Boolean(o) && Object.prototype.hasOwnProperty.call(o, key);
  const t = (key, ...args) => {
    const v = variant && variants[lang] && variants[lang][variant];
    if (has(v, key)) return format(v[key], args);
    const d = dicts[lang];
    return format(has(d, key) ? d[key] : key, args);
  };
  const register = (code, dict) => { dicts[code] = Object.assign(dicts[code] || {}, dict); };
  const registerVariant = (code, name, dict) => {
    variants[code] = variants[code] || {};
    variants[code][name] = Object.assign(variants[code][name] || {}, dict);
  };
  const setVariant = (name) => { variant = typeof name === 'string' ? name : null; };
  const supported = (code) => LANGS.some(([c]) => c === code);
  const detect = () => {
    const wanted = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
    for (const l of wanted) { const c = String(l || '').slice(0, 2).toLowerCase(); if (supported(c)) return c; }
    return 'en';
  };
  const setLang = (code) => { lang = supported(code) ? code : 'en'; return lang; };

  // Static HTML: remember the English original of each node the first time it is seen.
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  const originals = new WeakMap();
  const applyStatic = (root) => {
    // Containers filled by the page's own code (already translated by t()) carry data-i18n-skip.
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && n.hasAttribute('data-i18n-skip') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        const key = n.textContent.trim();
        if (!key) continue;
        let o = originals.get(n);
        if (!o) { o = { key, lead: /^\s*/.exec(n.textContent)[0], trail: /\s*$/.exec(n.textContent)[0] }; originals.set(n, o); }
        n.textContent = o.lead + t(o.key) + o.trail;
      } else if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName)) {
        let o = originals.get(n);
        for (const a of ATTRS) {
          if (!n.hasAttribute(a)) continue;
          if (!o) { o = {}; originals.set(n, o); }
          if (!(a in o)) o[a] = n.getAttribute(a);
          n.setAttribute(a, t(o[a]));
        }
      }
    }
  };
  return { LANGS, dicts, variants, t, register, registerVariant, supported, detect, setLang, setVariant, applyStatic, get lang() { return lang; } };
})();
