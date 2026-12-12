(() => {
'use strict';

const LS_KEY = 'phoneos.v1';
const store = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { s = {}; }
  s.done = s.done || {};
  s.typed = s.typed || {};
  s.last = s.last || null;
  return s;
})();
const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) {} };

const LANGS = ['en', 'ru'];
const UI = {
  en: {
    book: 'How to write your own OS',
    author: 'An old OnePlus 5 and an OS written from scratch in Rust',
    chapters: 'Chapters', contents: 'Contents', glossary: 'Glossary', terms: 'terms', allTerms: 'All terms →', reference: 'Reference',
    filter: 'Filter terms…', noDef: 'No definition yet.', theme: 'Theme', themeNames: { auto: 'auto', light: 'light', dark: 'dark' },
    chapter: 'Chapter', minutes: 'min', done: 'done', solvedCount: 'questions solved', saved: 'Progress is saved in this browser',
    start: 'Start reading', cont: 'Continue', printBook: 'Book as PDF', coming: 'coming',
    checkYourself: 'Check yourself', correct: 'Correct.', notQuite: 'Not quite.', thinkAgain: 'Think again, then try another option.', solved: 'Solved.',
    check: 'Check', showAnswer: 'Show the answer', hideAnswer: 'Hide the answer', hint: 'Hint', answer: 'Answer',
    right: 'Right!', try: 'Try it', typeNumber: 'Type a number: hex 0x83200000 or 83200000h, decimal, or binary 0b1010', typeText: 'Type the answer',
    youTyped: 'You typed', binaryNeeds: 'Binary needs 0b in front, for example 0b1010.', notANumber: 'That is not a number I can read.',
    reset: '↺ Reset', resetTitle: 'Put everything back as it was at the start', failed: 'This figure failed to start: ',
    back: '← Back', next: 'Next →', figure: 'Figure', answers: 'Answers', blockFailed: 'Block failed: ',
    chComplete: 'Chapter complete.', bookComplete: 'You have read every chapter so far!', onward: 'On to the next one.',
    fullTitle: 'I took my old OnePlus 5 and started writing an operating system for it in Rust, from the first instruction. Each chapter is one step that worked on the real phone: the numbers it showed, the code, and the commands that find the same numbers on another Android phone.',
    level: 'Difficulty', needs: 'Needs chapters', idea: 'The new idea', levelNames: ['', 'easy', 'medium', 'hard'],
    code: 'Code', lines: 'lines', notesHint: 'Point at a line with a note, or tap it.', words: 'New words',
    inGlossary: 'Open in the glossary →', inChapter: 'In this chapter',
  },
  ru: {
    book: 'Как написать свою ОС',
    author: 'Старый OnePlus 5 и ОС на Rust с нуля',
    chapters: 'Главы', contents: 'Содержание', glossary: 'Словарь', terms: 'терминов', allTerms: 'Все термины →', reference: 'Справка',
    filter: 'Найти термин…', noDef: 'Определения пока нет.', theme: 'Тема', themeNames: { auto: 'авто', light: 'светлая', dark: 'тёмная' },
    chapter: 'Глава', minutes: 'мин', done: 'готово', solvedCount: 'вопросов решено', saved: 'Прогресс хранится в этом браузере',
    start: 'Начать читать', cont: 'Продолжить', printBook: 'Книга в PDF', coming: 'скоро',
    checkYourself: 'Проверьте себя', correct: 'Верно.', notQuite: 'Не совсем.', thinkAgain: 'Подумайте ещё и выберите другой вариант.', solved: 'Решено.',
    check: 'Проверить', showAnswer: 'Показать ответ', hideAnswer: 'Скрыть ответ', hint: 'Подсказка', answer: 'Ответ',
    right: 'Правильно!', try: 'Проверь себя', typeNumber: 'Введите число: шестнадцатеричное 0x83200000 или 83200000h, десятичное или двоичное 0b1010', typeText: 'Введите ответ',
    youTyped: 'Вы ввели', binaryNeeds: 'Перед двоичным числом нужно 0b, например 0b1010.', notANumber: 'Не могу прочитать это как число.',
    reset: '↺ Сбросить', resetTitle: 'Вернуть всё как было в начале', failed: 'Рисунок не запустился: ',
    back: '← Назад', next: 'Дальше →', figure: 'Рис.', answers: 'Ответы', blockFailed: 'Блок не отрисовался: ',
    chComplete: 'Глава пройдена.', bookComplete: 'Вы прочитали все готовые главы!', onward: 'Дальше — следующая.',
    fullTitle: 'Я взял свой старый OnePlus 5 и начал писать для него операционную систему на Rust, с первой инструкции. Каждая глава — один шаг, который заработал на настоящем телефоне: числа, которые он показал, код и команды, которыми те же числа находятся на другом Android-телефоне.',
    level: 'Сложность', needs: 'Нужны главы', idea: 'Новая идея', levelNames: ['', 'лёгкая', 'средняя', 'трудная'],
    code: 'Код', lines: 'строки', notesHint: 'Наведите на строку с пояснением или коснитесь её.', words: 'Новые слова',
    inGlossary: 'Открыть в словаре →', inChapter: 'В этой главе',
  },
};
let lang = 'en';
const t = k => (UI[lang] && UI[lang][k] !== undefined ? UI[lang][k] : UI.en[k]);
const L = x => (x && typeof x === 'object' && !Array.isArray(x) ? (x[lang] !== undefined ? x[lang] : x.en) : x);

const lessons = [];
const glossary = {};
const autoTerms = [];
const images = {};
const sources = {};
let disposers = [];
const onDispose = fn => disposers.push(fn);

const Course = window.Course = {
  /** Registers one chapter page. See CLAUDE.md for the object shape. */
  lesson(l) { lessons.push(l); },
  /** Adds glossary terms: { key: { term: { ru }, en, ru } }. */
  glossary(obj) { for (const k in obj) glossary[k.toLowerCase()] = obj[k]; },
  /** Marks phrases in the book's text as glossary terms: [[{ en: /bootloader/i, ru: /загрузчик\p{L}*\/iu }, 'bootloader']]. */
  autoterm(list) { list.forEach(x => autoTerms.push(x)); },
  /** Stores an image as a data URL (injected by the build from img/). */
  image(name, url) { images[name] = url; },
  /** Stores the text of a source file at a git tag, key 'ch00:path' (injected by the build). */
  source(key, text) { sources[key] = text; },
  /** Whether `typed` is a right answer to a check block (used by tools/verify.mjs). */
  checkAnswer: (typed, b) => checkAnswer(typed, b).ok,
  boot,
};

const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const terms = s => String(s || '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, k, x) => `<button type="button" class="term" data-k="${esc(k.trim().toLowerCase())}">${x || k}</button>`);
const rich = s => terms(L(s));
/** Links the first use of each glossary phrase in a chapter (the autoterm list) to its definition. */
function applyAutoTerms(html, seen) {
  for (const m of html.matchAll(/data-k="([^"]+)"/g)) seen.add(m[1]);
  if (!autoTerms.length) return html;
  const parts = html.split(/(<[^>]+>)/);
  let depth = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (i % 2) {
      const m = p.match(/^<(\/?)(code|button|a|kbd|pre)\b/i);
      if (m) depth = Math.max(0, depth + (m[1] ? -1 : 1));
      continue;
    }
    if (depth || !p.trim()) continue;
    for (const [p0, key] of autoTerms) {
      const pat = p0 instanceof RegExp || typeof p0 === 'string' ? p0 : p0[lang];
      if (!pat || seen.has(key)) continue;
      const re = pat instanceof RegExp ? new RegExp(pat.source, pat.flags.replace('g', '')) : new RegExp(`\\b${pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
      const m = parts[i].match(re);
      if (m) {
        seen.add(key);
        parts[i] = parts[i].slice(0, m.index) + `<button type="button" class="term" data-k="${esc(key)}">${m[0]}</button>` + parts[i].slice(m.index + m[0].length);
      }
    }
  }
  return parts.join('');
}
const richT = (s, ctx) => ctx && ctx.seenTerms ? applyAutoTerms(rich(s), ctx.seenTerms) : rich(s);

function toast(msg, kind = 'ok') {
  const e = h('div', 'toast ' + kind, msg);
  document.body.appendChild(e);
  requestAnimationFrame(() => e.classList.add('in'));
  setTimeout(() => { e.classList.remove('in'); setTimeout(() => e.remove(), 400); }, 2600);
}

const probeEl = h('i');
probeEl.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
const colorCache = new Map();
let colorGen = 0;
const css = name => {
  const key = colorGen + name;
  let c = colorCache.get(key);
  if (c) return c;
  if (!probeEl.isConnected) document.body.appendChild(probeEl);
  probeEl.style.color = `var(${name})`;
  c = getComputedStyle(probeEl).color;
  colorCache.set(key, c);
  return c;
};
const refreshColors = () => { colorGen++; colorCache.clear(); };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PRINT = () => document.body.classList.contains('print');

function requiredKeys(l) {
  const keys = [];
  l.blocks.forEach((b, i) => { if (b.type === 'quiz' || b.type === 'check') keys.push(`${l.id}:${b.id || i}`); });
  return keys;
}
function lessonProgress(l) {
  const k = requiredKeys(l);
  return { done: k.filter(x => store.done[x]).length, total: k.length };
}
const readKey = l => `${l.id}:read`;
function chapterProgress(l) {
  const p = lessonProgress(l);
  return p.total ? p : { done: store.done[readKey(l)] ? 1 : 0, total: 1 };
}
const chapterDone = l => { const p = chapterProgress(l); return p.done === p.total; };
function markDone(key, lesson) {
  if (store.done[key]) return;
  store.done[key] = true;
  save();
  refreshSidebar();
  const p = lessonProgress(lesson);
  const lp = document.querySelector('.l-prog');
  if (lp) lp.textContent = `${p.done} / ${p.total} ${t('done')}`;
  if (p.total && p.done === p.total) toast(`${t('chComplete')} ${lesson !== lessons[lessons.length - 1] ? t('onward') : t('bookComplete')}`, 'big');
}

const words = s => new Set(s.split(' '));
const LANG = {
  rust: {
    kw: words('as break const continue crate else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while dyn macro_rules'),
    ty: words('u8 u16 u32 u64 u128 usize i8 i16 i32 i64 isize bool char str Option Some None Result Ok Err Vec String Box'),
    re: /(\/\/[^\n]*)|("(?:\\.|[^"\\])*"|b"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])')|(#!?\[[^\]\n]*\])|(\b0x[0-9a-fA-F_]+\b|\b0b[01_]+\b|\b\d[\d_]*(?:\.\d+)?(?:u8|u16|u32|u64|usize|i32|i64)?\b)|([A-Za-z_][\w]*!)|('[a-z_]+\b)|([A-Za-z_]\w*)/g,
    kinds: ['c', 's', 'a', 'n', 'f', 'k', 'w'],
  },
  c: {
    kw: words('if else for while do return struct union enum typedef static const sizeof break continue goto switch case default extern inline void'),
    ty: words('int char long short unsigned signed uint8_t uint32_t uint64_t size_t atomic_t'),
    re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])')|(#\s*\w+)|(\b0x[0-9a-fA-F]+\b|\b\d+\b)|(\.\.\.)|(\u0000)|([A-Za-z_]\w*)/g,
    kinds: ['c', 's', 'd', 'n', 'c', 'x', 'w'],
  },
  asm: {
    kw: words('b bl br ret mov movz movk adrp add sub cmp str ldr stp ldp msr mrs isb dsb dmb wfe wfi lsr lsl and orr eor smc hvc svc b.eq b.ne b.hs b.lo b.hi b.ls cbz cbnz'),
    ty: words('sp xzr wzr lr fp daifset daifclr spsel'),
    re: /(\/\/[^\n]*|;[^\n]*)|("(?:\\.|[^"\\])*")|(^\s*\.[a-z0-9_]+|^\s*[A-Za-z_0-9]+:|\b\d+[bf]\b)|(#?-?\b0x[0-9a-fA-F]+\b|#-?\d+\b|\b\d+\b)|(\b[xw](?:[12]?\d|30)\b)|(:lo12:)|([A-Za-z_][\w.]*)/gm,
    kinds: ['c', 's', 'd', 'n', 'r', 'd', 'w'],
  },
  ld: {
    kw: words('ENTRY SECTIONS KEEP ALIGN NOLOAD DISCARD COMMON'),
    ty: words(''),
    re: /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*")|(\/DISCARD\/|\.[a-z_][\w.]*\*?)|(\b0x[0-9a-fA-F]+\b|\b\d+\b)|(\*)|(\u0000)|([A-Za-z_][\w]*)/g,
    kinds: ['c', 's', 'd', 'n', 'x', 'x', 'w'],
  },
  dts: {
    kw: words('reg ranges compatible model device_type bootargs no-map'),
    ty: words(''),
    re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*")|(\/dts-v1\/|[#\w,-]+(?=\s*=)|^\s*[\w,-]+(?:@[0-9a-f]+)?(?=\s*\{))|(\b0x[0-9a-fA-F]+\b|\b\d+\b)|(<|>)|(\u0000)|([A-Za-z_][\w-]*)/gm,
    kinds: ['c', 's', 'd', 'n', 'x', 'x', 'w'],
  },
  toml: {
    kw: words('true false'),
    ty: words(''),
    re: /(#[^\n]*)|("(?:\\.|[^"\\])*")|(^\s*\[[^\]]+\])|(\b\d+\b)|(^\s*[\w.-]+(?=\s*=))|(\u0000)|([A-Za-z_][\w-]*)/gm,
    kinds: ['c', 's', 'd', 'n', 'k', 'x', 'w'],
  },
  sh: {
    kw: words('cargo adb fastboot su cat dtc xxd nm rustup'),
    ty: words(''),
    re: /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^'\n]*')|(^\$ )|(\b0x[0-9a-fA-F]+\b|\b\d+\b)|(\s--?[\w-]+)|(\u0000)|([A-Za-z_][\w./-]*)/gm,
    kinds: ['c', 's', 'p', 'n', 'd', 'x', 'w'],
  },
  console: {
    kw: words('OKAY bye'),
    ty: words(''),
    re: /(\u0000)|(\u0000)|(^\$ [^\n]*)|(\b0x[0-9a-fA-F]+\b|\b\d[\d.]*\b)|(\u0000)|(\u0000)|([A-Za-z_][\w-]*)/gm,
    kinds: ['c', 's', 'p', 'n', 'x', 'x', 'w'],
  },
};
LANG.txt = { kw: words(''), ty: words(''), re: /(\u0000)/g, kinds: ['x'] };
/** Highlights `src` as one of the languages in LANG; returns HTML with spans t-c (comment), t-s (string), t-k (keyword), t-t (type or register), t-n (number), t-f (function or macro), t-d (directive or label), t-a (attribute), t-p (prompt). */
function highlight(src, lg) {
  const L0 = LANG[lg] || LANG.txt;
  const re = new RegExp(L0.re.source, L0.re.flags);
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += esc(src.slice(last, m.index));
    const tok = esc(m[0]);
    const g = m.findIndex((x, i) => i > 0 && x !== undefined);
    const kind = L0.kinds[g - 1];
    if (kind === 'w') {
      const w = m[0];
      const lw = lg === 'asm' ? w.toLowerCase() : w;
      if (L0.kw.has(lw)) out += `<span class="t-k">${tok}</span>`;
      else if (L0.ty.has(lw) || (lg === 'asm' && /_el[0-3]$/i.test(w)) || (lg === 'asm' && /^CurrentEL$/.test(w))) out += `<span class="t-t">${tok}</span>`;
      else if ((lg === 'rust' || lg === 'c') && /^\s*\(/.test(src.slice(re.lastIndex, re.lastIndex + 30))) out += `<span class="t-f">${tok}</span>`;
      else if (lg === 'rust' && /^[A-Z]/.test(w)) out += `<span class="t-t">${tok}</span>`;
      else out += tok;
    }
    else if (kind === 'r') out += `<span class="t-t">${tok}</span>`;
    else if (kind === 'x') out += tok;
    else out += `<span class="t-${kind}">${tok}</span>`;
    last = re.lastIndex;
  }
  return out + esc(src.slice(last));
}
const LANG_OF = { rs: 'rust', S: 'asm', s: 'asm', ld: 'ld', dts: 'dts', toml: 'toml', c: 'c', h: 'c', sh: 'sh' };
/** Parses a line selection '1-13', '61-82,95-96' or [[61, 82], [95, 96]] into [[from, to], …]. */
function parseRanges(sel, total) {
  if (!sel) return [[1, total]];
  const list = Array.isArray(sel) ? sel : String(sel).split(',').map(x => x.trim().split('-').map(Number));
  return list.map(r => Array.isArray(r) ? [r[0], r[1] === undefined ? r[0] : r[1]] : [r, r]);
}
/** The lines a code block shows: [{ n, text } | { gap: true }]. */
function codeLines(b) {
  const text = b.from ? sources[b.from] : L(b.code);
  if (text === undefined) throw new Error('no source for ' + b.from);
  const all = String(text).replace(/\n$/, '').split('\n');
  const out = [];
  parseRanges(b.lines, all.length).forEach(([a, z], k) => {
    if (k) out.push({ gap: true });
    for (let n = a; n <= z; n++) out.push({ n, text: all[n - 1] });
  });
  return out;
}
function renderCode(b, ctx) {
  const lg = b.lang || (b.from ? LANG_OF[b.from.split('.').pop()] : 'txt') || 'txt';
  const rows = codeLines(b);
  const d = h('figure', 'b-code' + (b.notes ? ' annotated' : '') + (lg === 'console' || lg === 'sh' ? ' term-out' : ''));
  const path = b.from ? b.from.split(':').slice(1).join(':') : '';
  const tag = b.from ? b.from.split(':')[0] : '';
  const title = b.title ? rich(b.title) : esc(path);
  if (title || tag) d.append(h('figcaption', 'c-head', `<span class="c-file">${title}</span>${tag ? `<span class="c-tag">${esc(tag)}${b.lines ? ` · ${t('lines')} ${esc(Array.isArray(b.lines) ? b.lines.map(r => r.join('–')).join(', ') : String(b.lines).replace(/-/g, '–'))}` : ''}</span>` : ''}`));
  const notes = Object.entries(b.notes || {}).map(([k, v]) => { const [a, z] = k.split('-').map(Number); return { a, z: z || a, html: v }; }).sort((x, y) => x.a - y.a);
  const body = h('div', 'c-body');
  const numbered = b.from || b.numbers;
  let segNote = null, pending = [];
  const lineHTML = r => {
    if (r.gap) return `<div class="c-ln c-gap"><span class="c-n"></span><span class="c-t">…</span></div>`;
    const lead = r.text.match(/^[ \t]*/)[0], ind = [...lead].reduce((s, c) => s + (c === '\t' ? 4 : 1), 0);
    return `<div class="c-ln"><span class="c-n">${numbered ? r.n : ''}</span><span class="c-t"${ind ? ` style="padding-left:calc(1.2em + ${ind}ch)"` : ''}>${highlight(r.text.slice(lead.length), lg) || ' '}</span></div>`;
  };
  const flush = () => {
    if (!pending.length) return;
    const s = h('div', 'c-seg' + (segNote ? ' has-note' : ''));
    if (segNote) {
      const a = h('aside', 'c-note');
      a.innerHTML = `<span class="c-lines">${segNote.a === segNote.z ? segNote.a : `${segNote.a}–${segNote.z}`}</span>` + richT(segNote.html, ctx);
      s.append(a);
    }
    s.append(h('pre', 'c-pre', pending.map(lineHTML).join('')));
    body.append(s);
    pending = []; segNote = null;
  };
  for (const r of rows) {
    const n = r.gap ? null : r.n;
    const note = n !== null && notes.find(x => x.a === n);
    const inNote = segNote && n !== null && n <= segNote.z && n >= segNote.a;
    if (note) { flush(); segNote = note; pending.push(r); continue; }
    if (segNote && !inNote && !(r.text !== undefined && !r.text.trim())) flush();
    pending.push(r);
  }
  flush();
  d.append(body);
  if (b.caption) d.append(h('div', 'c-cap', richT(b.caption, ctx)));
  return d;
}

function renderText(b, ctx) { return h('div', 'b-text prose', richT(b.html, ctx)); }
const headId = (l, b, i) => `s-${l.id}-${b.id || i}`;
function renderH(b, ctx, i) { const e = h('h2', 'b-h', rich(b.text)); e.id = headId(ctx.lesson, b, i); return e; }
/** A collapsible spoiler (`details`): `kind` phone | code | more, `title`, nested `blocks`; open in print. Terms first linked inside it are linked again in the main text. */
function renderDetails(b, ctx) {
  const d = h('details', 'b-details k-' + (b.kind || 'more'));
  d.append(h('summary', '', `<span class="d-t">${rich(b.title)}</span>`));
  const body = h('div', 'd-body');
  const sub = Object.assign(Object.create(ctx), { seenTerms: new Set(ctx.seenTerms) });
  b.blocks.forEach((x, i) => { const el = renderBlock(x, sub, `${b.id || 'd'}-${i}`); if (el) body.append(el); });
  d.append(body);
  if (PRINT()) d.open = true;
  return d;
}
/** The chapter's opening: a photo (`image`) or a log (`log`) beside 2–3 lines of `html` about what works now. */
function renderLead(b, ctx) {
  const d = h('section', 'b-lead' + (b.log !== undefined ? ' has-log' : ''));
  const media = h('div', 'ld-media');
  if (b.image) {
    const src = images[b.image];
    media.innerHTML = src ? `<button type="button" class="img-zoom" aria-label="zoom"><img src="${src}" alt="${esc(L(b.alt || ''))}"></button>` : `<div class="o-missing">${esc(b.image)}</div>`;
    const z = media.querySelector('.img-zoom');
    if (z) z.onclick = () => d.classList.toggle('zoomed');
  } else if (b.log !== undefined) media.append(renderCode({ code: b.log, lang: 'console', title: b.logTitle }, ctx));
  d.append(media, h('div', 'ld-text prose', richT(b.html, ctx)));
  return d;
}
function renderNote(b, ctx) {
  const a = h('aside', 'mnote');
  a.innerHTML = richT(b.html, ctx);
  return a;
}
function renderKey(b, ctx) {
  const d = h('div', 'o-key');
  d.innerHTML = `<span class="o-key-l">${esc(L(b.label))}</span><div class="o-key-t">${richT(b.html, ctx)}</div>`;
  return d;
}
function renderCallout(b, ctx) {
  const d = h('aside', 'b-callout k-' + (b.kind || 'tip'));
  if (b.title) d.append(h('div', 'co-t', rich(b.title)));
  d.append(h('div', 'prose', richT(b.html, ctx)));
  return d;
}
function renderTable(b, ctx) {
  const w = h('div', 'b-table');
  const tb = h('table');
  if (b.head) tb.append(h('thead', '', '<tr>' + b.head.map(c => `<th>${rich(c)}</th>`).join('') + '</tr>'));
  tb.append(h('tbody', '', b.rows.map(r => '<tr>' + r.map(c => `<td>${richT(c, ctx)}</td>`).join('') + '</tr>').join('')));
  w.append(tb);
  if (b.caption) w.append(h('div', 'cap', richT(b.caption, ctx)));
  return w;
}
function renderRecap(b, ctx) {
  const d = h('div', 'b-recap');
  if (b.title) d.append(h('div', 'co-k', rich(b.title)));
  d.append(h('ul', '', b.items.map(x => `<li>${richT(x, ctx)}</li>`).join('')));
  return d;
}
function renderWords(b, ctx) {
  const d = h('div', 'b-words');
  d.append(h('div', 'co-k', b.title ? rich(b.title) : t('words')));
  const name = k => (glossary[k] && glossary[k].term && glossary[k].term[lang]) || (glossary[k] && glossary[k].term && glossary[k].term.en) || k;
  d.append(h('dl', '', b.keys.map(k => { ctx.seenTerms.add(k); return `<dt>${esc(name(k))}</dt><dd>${rich(glossary[k] || t('noDef'))}</dd>`; }).join('')));
  return d;
}
function renderImage(b, ctx) {
  const f = h('figure', 'b-image' + (b.wide ? ' wide' : ''));
  const src = images[b.src];
  const img = src ? `<img src="${src}" alt="${esc(L(b.alt || ''))}">` : `<div class="o-missing">${esc(b.src)}</div>`;
  f.innerHTML = `<button type="button" class="img-zoom" aria-label="zoom">${img}</button>` + (b.caption ? `<figcaption>${richT(b.caption, ctx)}</figcaption>` : '');
  const z = f.querySelector('.img-zoom');
  z.onclick = () => f.classList.toggle('zoomed');
  return f;
}
function renderPassport(l) {
  const p = l.passport;
  const d = h('div', 'passport');
  const dots = n => [1, 2, 3].map(i => i <= n ? '●' : '○').join('');
  d.innerHTML = `<div><span class="pp-k">${t('level')}</span><span class="pp-v"><b class="pp-dots">${dots(p.level)}</b> ${t('levelNames')[p.level]}</span></div>
    <div><span class="pp-k">${t('needs')}</span><span class="pp-v">${rich(p.needs)}</span></div>
    <div class="pp-idea"><span class="pp-k">${t('idea')}</span><span class="pp-v">${rich(p.idea)}</span></div>`;
  return d;
}
function renderSteps(b, ctx) {
  const d = h('div', 'b-steps');
  if (b.title) d.append(h('div', 'st-title', rich(b.title)));
  if (PRINT()) {
    b.items.forEach((it, i) => d.append(h('div', 'st-body prose', `<h4>${i + 1}. ${rich(it.title)}</h4>${richT(it.html, ctx)}`)));
    return d;
  }
  const nav = h('div', 'st-nav'), body = h('div', 'st-body prose'), foot = h('div', 'st-foot');
  let k = 0;
  const prev = h('button', 'btn', t('back')), next = h('button', 'btn pri', t('next'));
  const show = () => {
    [...nav.children].forEach((c, i) => c.classList.toggle('on', i === k));
    body.innerHTML = `<h4>${rich(b.items[k].title)}</h4>` + rich(b.items[k].html);
    prev.disabled = k === 0; next.disabled = k === b.items.length - 1;
  };
  b.items.forEach((it, i) => { const p = h('button', 'st-pill', `<span>${i + 1}</span>${rich(it.title)}`); p.onclick = () => { k = i; show(); }; nav.append(p); });
  prev.onclick = () => { if (k > 0) { k--; show(); } };
  next.onclick = () => { if (k < b.items.length - 1) { k++; show(); } };
  foot.append(prev, next);
  d.append(nav, body, foot);
  show();
  return d;
}
function renderQuiz(b, ctx, i) {
  const key = `${ctx.lesson.id}:${b.id || i}`;
  const d = h('div', 'b-quiz' + (store.done[key] ? ' solved' : ''));
  d.append(h('div', 'co-k', t('checkYourself')));
  d.append(h('div', 'q', rich(b.q)));
  const opts = h('div', 'opts'), ex = h('div', 'explain prose');
  b.options.forEach((o, k) => {
    const isObj = o && typeof o === 'object' && o.text;
    const text = isObj ? o.text : o, why = isObj ? (o.why || '') : '';
    const btn = h('button', 'opt', `<span class="mk">${String.fromCharCode(65 + k)}</span><span>${rich(text)}</span>`);
    btn.onclick = () => {
      const right = k === b.answer;
      btn.classList.add(right ? 'right' : 'wrong');
      ex.innerHTML = (right ? `<b class="ok">${t('correct')}</b> ` : `<b class="bad">${t('notQuite')}</b> `) + rich(right ? (b.explain || '') : (why || t('thinkAgain')));
      ex.classList.add('in');
      if (right) { d.classList.add('solved'); markDone(key, ctx.lesson); [...opts.children].forEach(c => { c.disabled = true; }); }
    };
    opts.append(btn);
  });
  d.append(opts, ex);
  if (store.done[key]) { const rb = opts.children[b.answer]; rb.classList.add('right'); [...opts.children].forEach(c => { c.disabled = true; }); ex.innerHTML = `<b class="ok">${t('solved')}</b> ` + rich(b.explain || ''); ex.classList.add('in'); }
  return d;
}

/** Reads a typed number: 0x83200000, 83200000h, ac17e000 (hex letters present), 2200961024, 0b1010; `_`, spaces and commas between digits are ignored. Returns a BigInt or null. */
function parseNum(s) {
  let x = String(s).trim().toLowerCase().replace(/[\s_,'’]/g, '');
  if (!x) return null;
  if (/^0x[0-9a-f]+$/.test(x)) return BigInt(x);
  if (/^[0-9a-f]+h$/.test(x)) return BigInt('0x' + x.slice(0, -1));
  if (/^0b[01]+$/.test(x)) return BigInt(x);
  if (/^\d+$/.test(x)) return BigInt(x);
  if (/^[0-9a-f]+$/.test(x) && /[a-f]/.test(x)) return BigInt('0x' + x);
  return null;
}
const groupDec = v => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const hexOf = v => '0x' + v.toString(16).toUpperCase();
/** Normalises a typed text answer for comparison: lower case, quotes and outer spaces dropped, inner spaces collapsed. */
const normText = s => String(s).toLowerCase().replace(/[“”«»"'`]/g, '').replace(/\s+/g, ' ').trim();
/** Checks one typed answer against a check block's answer; returns { ok, msg }. */
function checkAnswer(typed, b) {
  if (typeof b.answer === 'number') {
    const v = parseNum(typed);
    if (v === null) {
      const raw = String(typed).replace(/[\s_]/g, '');
      return { ok: false, msg: /^[01]{5,}$/.test(raw) && raw.length % 4 === 0 ? t('binaryNeeds') : t('notANumber') };
    }
    if (v === BigInt(b.answer)) return { ok: true };
    return { ok: false, msg: `${t('youTyped')} ${hexOf(v)} = ${groupDec(v)}.` };
  }
  const want = [].concat(b.answer).map(normText);
  return { ok: want.includes(normText(typed)), msg: '' };
}
function answerRow(b, key, lesson) {
  const row = h('div', 'ans' + (store.done[key] ? ' ok' : ''));
  const inp = h('input', 'ans-in');
  inp.type = 'text'; inp.spellcheck = false; inp.autocomplete = 'off';
  inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off');
  inp.placeholder = L(b.placeholder) || (typeof b.answer === 'number' ? '0x…' : t('typeText'));
  inp.value = store.typed[key] || '';
  const val = h('div', 'bd-val'), msg = h('div', 'ans-msg');
  const paintVal = () => {
    if (typeof b.answer !== 'number') { val.innerHTML = ''; return; }
    const v = parseNum(inp.value);
    val.innerHTML = v === null ? (inp.value.trim() ? '' : `<span class="mute">${esc(t('typeNumber'))}</span>`) : `= <b>${hexOf(v)}</b> = <b>${groupDec(v)}</b>`;
  };
  inp.addEventListener('input', () => { store.typed[key] = inp.value; save(); row.classList.remove('miss'); msg.innerHTML = ''; paintVal(); });
  const go = h('button', 'btn pri', t('check'));
  const run = () => {
    if (!inp.value.trim()) return;
    const r = checkAnswer(inp.value, b);
    if (r.ok) {
      row.classList.add('ok'); row.classList.remove('miss');
      msg.innerHTML = `<b class="ok">${t('right')}</b> ${b.explain ? rich(b.explain) : ''}`;
      markDone(key, lesson);
    } else {
      row.classList.remove('ok', 'miss');
      void row.offsetWidth;
      row.classList.add('miss');
      msg.innerHTML = `<b class="bad">${t('notQuite')}</b> ${esc(r.msg)}`;
    }
  };
  go.onclick = run;
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  const line = h('div', 'ans-line');
  line.append(inp, go);
  row.append(line, val, msg);
  paintVal();
  if (store.done[key]) msg.innerHTML = `<b class="ok">${t('right')}</b> ${b.explain ? rich(b.explain) : ''}`;
  return row;
}
function revealer(label, labelHide, html) {
  const w = h('div', 'reveal');
  const b = h('button', 'link', label);
  const body = h('div', 'reveal-body', html);
  body.hidden = true;
  b.onclick = () => { body.hidden = !body.hidden; b.textContent = body.hidden ? label : labelHide; };
  w.append(b, body);
  return w;
}
/** How a check block's answer is printed: numbers as hex and decimal, text as typed. */
function answerText(b) {
  if (b.printAnswer) return rich(b.printAnswer);
  if (typeof b.answer === 'number') { const v = BigInt(b.answer); return `<code>${hexOf(v)}</code> = ${groupDec(v)}`; }
  return `<code>${esc([].concat(b.answer)[0])}</code>`;
}
function renderCheck(b, ctx, i) {
  const key = `${ctx.lesson.id}:${b.id || i}`;
  const d = h('div', 'b-check');
  d.append(h('div', 'co-k', b.title ? rich(b.title) : t('try')));
  d.append(h('div', 'q prose', rich(b.q)));
  if (PRINT()) {
    ctx.tries = (ctx.tries || 0) + 1;
    const label = `${t('try')} ${ctx.tries}`;
    ctx.answers.push({ label, html: answerText(b) });
    d.querySelector('.co-k').textContent = label;
    return d;
  }
  d.append(answerRow(b, key, ctx.lesson));
  if (b.hint) d.append(revealer(t('hint'), t('hint'), rich(b.hint)));
  d.append(revealer(t('showAnswer'), t('hideAnswer'), answerText(b) + (b.explain ? ' ' + rich(b.explain) : '')));
  return d;
}

const EASE_MS = 240;
const easeOut = x => 1 - Math.pow(1 - x, 3);
let themeFigs = [];
const SANS = '-apple-system, "Segoe UI", system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';
function widgetAPI(el, own) {
  const api = { css, h, esc, rich, print: PRINT(), lang, L };
  api.fig = (parent, draw, opt = {}) => {
    const box = h('div', 'fig');
    box.style.height = (opt.height || 320) + 'px';
    if (opt.aspect) { box.style.height = 'auto'; box.style.aspectRatio = opt.aspect; if (opt.height) box.style.maxHeight = opt.height + 'px'; }
    const c = h('canvas');
    box.append(c);
    const ro0 = parent.querySelector(':scope > .readout');
    if (ro0) parent.insertBefore(box, ro0); else parent.append(box);
    const g = c.getContext('2d');
    const anims = new Map();
    let raf = 0;
    const f = {
      canvas: c, ctx: g, box, W: 0, H: 0, colL: 0, ptr: { x: -1, y: -1, in: false }, tap: { x: -1, y: -1, in: false },
      redraw() { if (f.W > 0) { g.clearRect(0, 0, f.W, f.H); draw(g, f.W, f.H, f); } },
      left(w) { const r = f.W - f.colL; return w <= r - 20 ? f.colL + (r - w) / 2 : Math.max(0, (f.W - w) / 2); },
      later() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; f.redraw(); }); },
      get at() { return f.ptr.in ? f.ptr : f.tap; },
      anim(key, target) {
        const now = performance.now();
        let a = anims.get(key);
        if (!a || reduceMotion() || api.print) { anims.set(key, { from: target, to: target, t: now, v: target }); return target; }
        if (a.to !== target) { a.from = a.v; a.to = target; a.t = now; }
        const k = Math.min(1, (now - a.t) / EASE_MS);
        a.v = a.from + (a.to - a.from) * easeOut(k);
        if (k < 1) f.later();
        return a.v;
      },
    };
    const ro = new ResizeObserver(() => {
      const r = c.getBoundingClientRect(), d = api.print ? 3 : Math.min(devicePixelRatio || 1, 3);
      f.W = r.width; f.H = r.height;
      const cap = c.closest('.b-widget')?.querySelector('.w-cap');
      f.colL = cap ? Math.max(0, Math.min(r.width / 2, cap.getBoundingClientRect().left - r.left)) : 0;
      c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
      g.setTransform(d, 0, 0, d, 0, 0);
      f.redraw();
    });
    ro.observe(c);
    own(() => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); });
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const [x, y] = pos(e); f.ptr = { x, y, in: true }; f.redraw(); });
    c.addEventListener('pointerleave', () => { f.ptr = { x: -1, y: -1, in: false }; f.redraw(); });
    c.addEventListener('pointerdown', e => { const [x, y] = pos(e); f.tap = { x, y, in: true }; if (opt.onTap) opt.onTap(x, y); f.redraw(); });
    themeFigs.push(f);
    return f;
  };
  api.controls = parent => {
    const row = h('div', 'ctl');
    parent.append(row);
    return {
      row,
      slider({ label, min = 0, max = 1, step = 0.01, value = 0, format = v => (+v).toFixed(2), onInput }) {
        const l = h('label', 'ctl-s');
        const top = h('span', 'ctl-top', `<span>${rich(label)}</span>`);
        const out = h('b', '', format(value));
        top.append(out);
        const inp = h('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = value;
        const fill = () => inp.style.setProperty('--p', `${max > min ? (parseFloat(inp.value) - min) / (max - min) * 100 : 0}%`);
        fill();
        inp.addEventListener('input', () => { fill(); out.innerHTML = format(parseFloat(inp.value)); if (onInput) onInput(parseFloat(inp.value)); });
        l.append(top, inp); row.append(l);
        return { input: inp, get value() { return parseFloat(inp.value); }, set(v, mx) { if (mx !== undefined) { inp.max = mx; max = mx; } inp.value = v; fill(); out.innerHTML = format(+v); } };
      },
      seg({ label, options, value, onChange }) {
        const l = h('div', 'ctl-seg');
        if (label) l.append(h('span', 'ctl-lab', rich(label)));
        const g = h('div', 'seg');
        const btns = options.map(([v, text]) => { const b = h('button', '', rich(text)); b.type = 'button'; b.onclick = () => { set(v); if (onChange) onChange(v); }; g.append(b); return [v, b]; });
        const set = v => btns.forEach(([x, b]) => b.classList.toggle('on', x === v));
        set(value);
        l.append(g); row.append(l);
        return { set };
      },
      check({ label, value = false, onChange }) {
        const l = h('label', 'ctl-c');
        const inp = h('input'); inp.type = 'checkbox'; inp.checked = value;
        inp.addEventListener('change', () => onChange && onChange(inp.checked));
        l.append(inp, h('span', '', rich(label))); row.append(l);
        return { input: inp, get value() { return inp.checked; } };
      },
      button({ label, primary, onClick }) {
        const bt = h('button', 'btn' + (primary ? ' pri' : ''), rich(label));
        bt.type = 'button';
        bt.onclick = onClick; row.append(bt);
        return bt;
      },
      text({ label, value = '', maxLength, onInput }) {
        const l = h('label', 'ctl-txt');
        l.append(h('span', 'ctl-lab', rich(label)));
        const inp = h('input'); inp.type = 'text'; inp.value = value; inp.spellcheck = false; inp.autocomplete = 'off';
        if (maxLength) inp.maxLength = maxLength;
        inp.addEventListener('input', () => onInput && onInput(inp.value));
        l.append(inp); row.append(l);
        return { input: inp, get value() { return inp.value; }, set(v) { inp.value = v; } };
      },
    };
  };
  api.toggle = (f, { options, value, onChange }) => {
    const g = h('div', 'fig-tog');
    const btns = options.map(([v, icon, title]) => {
      const b = h('button', '', icon); b.type = 'button';
      b.title = L(title); b.setAttribute('aria-label', L(title));
      b.onclick = () => { set(v); if (onChange) onChange(v); };
      g.append(b); return [v, b];
    });
    const set = v => btns.forEach(([x, b]) => { b.classList.toggle('on', x === v); b.setAttribute('aria-pressed', x === v); });
    set(value);
    f.box.append(g);
    return { set };
  };
  api.readout = parent => { const r = h('div', 'readout'); parent.append(r); return r; };
  api.line = (g, a, b, color, w = 2, dash) => { g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); };
  api.arrow = (g, a, b, color, w = 2, dash) => {
    api.line(g, a, b, color, w, dash);
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]), s = 7 + w * 1.2;
    g.fillStyle = color; g.beginPath(); g.moveTo(b[0], b[1]);
    g.lineTo(b[0] - s * Math.cos(an - 0.42), b[1] - s * Math.sin(an - 0.42));
    g.lineTo(b[0] - s * Math.cos(an + 0.42), b[1] - s * Math.sin(an + 0.42));
    g.closePath(); g.fill();
  };
  api.circle = (g, c, r, stroke, fill, w = 2) => { g.beginPath(); g.arc(c[0], c[1], r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
  api.rect = (g, x, y, w, hh, stroke, fill, lw = 1) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, hh); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(x + 0.5, y + 0.5, w - 1, hh - 1); } };
  api.text = (g, s, x, y, color, align = 'left', size = 13, weight = 500, halo = true) => {
    g.font = `${weight} ${size}px ${SANS}`;
    g.textAlign = align; g.textBaseline = 'middle';
    if (halo) { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = css('--bg'); g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y);
  };
  api.mono = (g, s, x, y, color, align = 'left', size = 12.5, weight = 500, halo = true) => {
    g.font = `${weight} ${size}px ${MONO}`;
    g.textAlign = align; g.textBaseline = 'middle';
    if (halo) { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = css('--bg'); g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y);
  };
  api.measure = (g, s, size = 13, weight = 500, mono = false) => { g.font = `${weight} ${size}px ${mono ? MONO : SANS}`; return g.measureText(s).width; };
  api.alpha = (color, a) => color.startsWith('rgba') ? color.replace(/[\d.]+\)$/, a + ')') : color.replace('rgb(', 'rgba(').replace(')', `, ${a})`);
  api.mix = (c1, c2, k) => {
    const p = c => { const v = c.match(/[\d.]+/g).map(Number); if (v.length < 4) v[3] = 1; return v; };
    const a = p(c1), b = p(c2), m = i => a[i] + (b[i] - a[i]) * k;
    return `rgba(${Math.round(m(0))}, ${Math.round(m(1))}, ${Math.round(m(2))}, ${+m(3).toFixed(3)})`;
  };
  api.inRect = (p, x, y, w, hh) => p.in && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + hh;
  api.near = (p, x, y, r = 14) => p.in && Math.hypot(p.x - x, p.y - y) <= r;
  api.hex = (n, digits = 8) => '0x' + Number(n).toString(16).toUpperCase().padStart(digits, '0');
  api.dec = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  api.onDispose = own;
  api.loop = fn => {
    let raf = 0, vis = false, last = performance.now(), alive = true;
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf && alive) { last = performance.now(); raf = requestAnimationFrame(tick); } });
    io.observe(el);
    function tick(now) {
      raf = 0;
      if (!alive || !vis) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (fn(dt, now / 1000) === false) { alive = false; return; }
      raf = requestAnimationFrame(tick);
    }
    const ctl = { stop() { alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; }, start() { alive = true; if (!raf && vis) { last = performance.now(); raf = requestAnimationFrame(tick); } } };
    own(() => { alive = false; io.disconnect(); if (raf) cancelAnimationFrame(raf); });
    return ctl;
  };
  return api;
}
function renderWidget(b, ctx) {
  const d = h('figure', 'b-widget');
  const el = h('div', 'w-body');
  d.append(el);
  const cap = h('figcaption', 'w-cap');
  ctx.count.figs++;
  const lab = `<span class="w-lab">${t('figure')} ${ctx.lesson.label}.${ctx.count.figs}</span>`;
  cap.append(h('div', 'w-text', `${lab}${b.title ? `<span class="w-title">${rich(b.title)}${b.caption && !/[.?!:]$/.test(L(b.title).trim()) ? '.' : ''}</span>` : ''}${b.caption ? ` ${richT(b.caption, ctx)}` : ''}`));
  const bReset = h('button', 'w-reset', t('reset'));
  bReset.type = 'button'; bReset.title = t('resetTitle');
  cap.append(bReset);
  d.append(cap);
  let mine = [];
  const stopMine = () => { mine.forEach(fn => { try { fn(); } catch (e) {} }); mine = []; };
  onDispose(stopMine);
  const start = () => {
    try { b.setup(el, widgetAPI(el, fn => mine.push(fn))); }
    catch (e) { console.error(e); el.append(h('div', 'cl bad', t('failed') + esc(e.message))); }
  };
  bReset.onclick = () => {
    el.style.minHeight = el.offsetHeight + 'px';
    stopMine();
    el.innerHTML = '';
    themeFigs = themeFigs.filter(f => f.canvas.isConnected);
    start();
    requestAnimationFrame(() => { el.style.minHeight = ''; });
  };
  if (PRINT()) start(); else setTimeout(start, 0);
  return d;
}

const pop = h('div', 'pop');
pop.hidden = true;
let popFor = null;
/** The first sentence of a glossary definition (HTML), for the one-line tooltip. */
function firstSentence(html) {
  const parts = html.split(/(<[^>]+>)/);
  let depth = 0, out = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (i % 2) { const m = p.match(/^<(\/?)code\b/i); if (m) depth += m[1] ? -1 : 1; out += p; continue; }
    const m = depth ? null : p.match(/[.:](?=\s+[\p{Lu}<«“(]|\s*$)/u);
    if (m && (m.index + 1 < p.length || i < parts.length - 1)) return out + p.slice(0, m.index) + '.';
    out += p;
  }
  return out;
}
const termName = k => (glossary[k] && glossary[k].term && (glossary[k].term[lang] || glossary[k].term.en)) || k;
let lastPointer = 'mouse';
document.addEventListener('pointerdown', e => { lastPointer = e.pointerType || 'mouse'; }, true);
function showPop(btn) {
  const k = btn.dataset.k, def = glossary[k];
  pop.innerHTML = `<b>${esc(termName(k))}</b>${def ? firstSentence(rich(def)) : `<i>${t('noDef')}</i>`}<a href="${GLOSSARY_HREF()}#g-${esc(k)}">${t('inGlossary')}</a>`;
  pop.hidden = false;
  popFor = btn;
  const r = btn.getBoundingClientRect(), pw = Math.min(340, innerWidth - 24);
  pop.style.width = pw + 'px';
  let x = r.left + r.width / 2 - pw / 2 + scrollX;
  x = Math.max(12 + scrollX, Math.min(x, scrollX + innerWidth - pw - 12));
  pop.style.left = x + 'px';
  pop.style.top = (r.bottom + 10 + scrollY) + 'px';
  const ph = pop.getBoundingClientRect().height;
  if (r.bottom + 10 + ph > innerHeight && r.top - ph - 10 > 0) pop.style.top = (r.top - ph - 10 + scrollY) + 'px';
}
function hidePop() { pop.hidden = true; popFor = null; }
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const x = e.target.closest && e.target.closest('.term'); if (x) showPop(x); else if (popFor && !e.target.closest('.pop')) hidePop(); });
document.addEventListener('click', e => {
  const x = e.target.closest && e.target.closest('.term');
  if (!x) { if (!e.target.closest('.pop')) hidePop(); return; }
  e.preventDefault();
  if (lastPointer === 'mouse' || e.detail === 0) { hidePop(); navigate(`${GLOSSARY_HREF()}#g-${encodeURIComponent(x.dataset.k)}`); return; }
  if (popFor === x && !pop.hidden) hidePop(); else showPop(x);
});
addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });

let sideEl, mainEl;
const lessonHref = id => '?ch=' + encodeURIComponent(id);
const GLOSSARY_HREF = () => '?glossary';
const PDF_HREF = () => `build/os-book${lang === 'en' ? '' : '.' + lang}.pdf`;
const HOME_HREF = () => '?';
function pageTitle(r) {
  if (r.kind === 'glossary') return `${t('glossary')} — ${t('book')}`;
  const l = r.kind === 'lesson' && lessons.find(x => x.id === r.id);
  if (!l) return t('book');
  return `${t('chapter')} ${l.label}. ${L(l.title)} — ${t('book')}`;
}
function currentRoute() {
  const q = new URLSearchParams(location.search);
  if (q.has('ch')) return { kind: 'lesson', id: q.get('ch') };
  if (q.has('glossary')) return { kind: 'glossary' };
  if (q.has('print')) return { kind: 'print' };
  return { kind: 'home' };
}
const routeKey = r => r.kind === 'lesson' ? 'ch:' + r.id : r.kind;
function navigate(url) {
  try { history.pushState(null, '', url); } catch (e) { location.href = url; return; }
  route();
}
function closeNav() { document.body.classList.remove('nav-open'); }
function partsOf() {
  const parts = [];
  lessons.forEach(l => { const name = L(l.part); let p = parts.find(x => x.name === name); if (!p) { p = { name, items: [] }; parts.push(p); } p.items.push(l); });
  return parts;
}
function ring(p) {
  const f = p.total ? p.done / p.total : 0, C = 2 * Math.PI * 7;
  return `<svg class="ring${f >= 1 ? ' full' : ''}" viewBox="0 0 18 18" width="18" height="18"><circle cx="9" cy="9" r="7" class="r0"/><circle cx="9" cy="9" r="7" class="r1" stroke-dasharray="${(f * C).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 9 9)"/></svg>`;
}
const nextLang = () => LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
/** The section headings of a chapter, as links for the sidebar. */
function tocOf(l) {
  const items = l.blocks.map((b, i) => b.type === 'h' ? `<li><a href="#${headId(l, b, i)}" data-sec="${headId(l, b, i)}">${rich(b.text).replace(/<button[^>]*>|<\/button>/g, '')}</a></li>` : '').join('');
  return items ? `<ol class="toc">${items}</ol>` : '';
}
/** Marks the sidebar link of the section being read. */
function spySections() {
  const links = [...document.querySelectorAll('.toc a')];
  if (!links.length) return;
  const heads = links.map(a => document.getElementById(a.dataset.sec)).filter(Boolean);
  let on = null;
  for (const e of heads) if (e.getBoundingClientRect().top < 120) on = e.id;
  links.forEach(a => a.classList.toggle('on', a.dataset.sec === on));
}
addEventListener('scroll', () => requestAnimationFrame(spySections), { passive: true });
function refreshSidebar() {
  if (!sideEl) return;
  const cur = routeKey(currentRoute());
  const total = lessons.reduce((s, l) => { const p = lessonProgress(l); return [s[0] + p.done, s[1] + p.total]; }, [0, 0]);
  sideEl.innerHTML = `
    <a class="brand" href="${HOME_HREF()}"><span class="mark">0x</span>${t('book')}</a>
    ${total[1] ? `<div class="overall"><div class="bar"><i style="width:${(100 * total[0] / total[1]).toFixed(1)}%"></i></div><span>${total[0]} / ${total[1]} ${t('solvedCount')}</span><div class="sync">${t('saved')}</div></div>` : ''}
    ${partsOf().map(p => `<div class="part"><div class="pn">${esc(p.name)}</div>${p.items.map(l => `<a class="li${cur === 'ch:' + l.id ? ' on' : ''}" href="${lessonHref(l.id)}">${ring(chapterProgress(l))}<span class="n">${esc(l.label)}</span><span class="t">${esc(L(l.title))}</span></a>${cur === 'ch:' + l.id ? tocOf(l) : ''}`).join('')}</div>`).join('')}
    <div class="part"><div class="pn">${t('reference')}</div><a class="li${cur === 'glossary' ? ' on' : ''}" href="${GLOSSARY_HREF()}"><span class="n">Aa</span><span class="t">${t('glossary')} (${Object.keys(glossary).length} ${t('terms')})</span></a></div>
    <div class="side-foot"><button class="btn ghost" id="themeBtn">${t('theme')}: ${t('themeNames')[document.documentElement.dataset.theme || 'auto']}</button><button class="btn ghost" id="langBtn" lang="${nextLang()}">${({ en: 'English', ru: 'Русский' })[nextLang()]}</button></div>`;
  $('#themeBtn', sideEl).onclick = () => {
    const order = ['auto', 'light', 'dark'], curT = document.documentElement.dataset.theme || 'auto';
    const next = order[(order.indexOf(curT) + 1) % 3];
    if (next === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = next;
    try { localStorage.setItem(LS_KEY + '.theme', next); } catch (e) {}
    refreshColors();
    refreshSidebar();
    themeFigs.forEach(f => f.redraw());
  };
  $('#langBtn', sideEl).onclick = () => {
    lang = nextLang();
    try { localStorage.setItem(LS_KEY + '.lang', lang); } catch (e) {}
    document.documentElement.lang = lang;
    route();
  };
}
function dispose() { disposers.forEach(fn => { try { fn(); } catch (e) {} }); disposers = []; themeFigs = []; hidePop(); }

function showHome() {
  const last = Object.keys(store.done).length > 0 || !!store.last;
  const go = lessons.find(l => !chapterDone(l)) || lessons.find(l => l.id === store.last) || lessons[0];
  mainEl.innerHTML = '';
  const hero = h('section', 'hero');
  hero.innerHTML = `<div class="hero-top"><div>
      <div class="hero-kicker">${t('author')}</div>
      <h1>${t('book')}</h1>
      <p class="sub">${t('fullTitle')}</p>
      <div class="hero-cta"><a class="btn pri big" href="${lessonHref(go ? go.id : '')}">${last && go ? `${t('cont')}: ${esc(L(go.title))}` : t('start')}</a><a class="btn big" href="${GLOSSARY_HREF()}">${t('glossary')}</a><a class="btn big" href="${PDF_HREF()}">${t('printBook')}</a></div>
    </div></div>`;
  const stage = h('div', 'hero-stage');
  hero.append(stage);
  mainEl.append(hero);
  if (Course.hero) {
    const el = h('div', 'w-body');
    stage.append(el);
    try { Course.hero(el, widgetAPI(el, onDispose)); } catch (e) { console.error(e); }
  }
  const dots = n => [1, 2, 3].map(i => i <= n ? '●' : '○').join('');
  const map = h('section', 'home-sec');
  map.innerHTML = `<h2>${t('contents')}</h2>` + partsOf().map(p => `<div class="map-part"><div class="pn">${esc(p.name)}</div><div class="map">${p.items.map(l => { const pr = chapterProgress(l); return `<a href="${lessonHref(l.id)}" class="${pr.done === pr.total ? 'done' : ''}"><small>${t('chapter')} ${esc(l.label)}${l.passport ? ` · <span class="pp-dots">${dots(l.passport.level)}</span>` : ''} · ${l.minutes || 15} ${t('minutes')}</small><b>${esc(L(l.title))}</b><span>${rich(l.summary || '')}</span><i class="mbar"><i style="width:${pr.total ? 100 * pr.done / pr.total : 0}%"></i></i></a>`; }).join('')}</div></div>`).join('');
  mainEl.append(map);
}

function showGlossary() {
  mainEl.innerHTML = '';
  const s = h('section', 'lesson');
  s.append(h('div', 'l-kicker', t('reference')));
  s.append(h('h1', '', t('glossary')));
  const inp = h('input', 'gl-search'); inp.placeholder = t('filter'); inp.type = 'search';
  s.append(inp);
  const list = h('dl', 'gl');
  const name = k => (glossary[k] && glossary[k].term && glossary[k].term[lang]) || (glossary[k] && glossary[k].term && glossary[k].term.en) || k;
  const keys = Object.keys(glossary).sort((a, b) => name(a).localeCompare(name(b), lang));
  const paint = q => { list.innerHTML = keys.filter(k => !q || name(k).toLowerCase().includes(q) || String(L(glossary[k])).toLowerCase().includes(q)).map(k => `<dt id="g-${esc(k)}">${esc(name(k))}</dt><dd>${rich(glossary[k])}</dd>`).join(''); };
  inp.oninput = () => paint(inp.value.trim().toLowerCase());
  paint('');
  s.append(list);
  mainEl.append(s);
  if (location.hash) { const x = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (x) setTimeout(() => { x.scrollIntoView({ block: 'center' }); x.classList.add('flash-dt'); }, 0); }
}

/** Renders one block; `i` is its index (used for ids and saved progress). */
function renderBlock(b, ctx, i) {
    let el;
    try {
      switch (b.type) {
        case 'details': el = renderDetails(b, ctx); break;
        case 'lead': el = renderLead(b, ctx); break;
        case 'note': el = renderNote(b, ctx); break;
        case 'text': el = renderText(b, ctx); break;
        case 'h': el = renderH(b, ctx, i); break;
        case 'key': el = renderKey(b, ctx); break;
        case 'callout': el = renderCallout(b, ctx); break;
        case 'table': el = renderTable(b, ctx); break;
        case 'recap': el = renderRecap(b, ctx); break;
        case 'words': el = renderWords(b, ctx); break;
        case 'steps': el = renderSteps(b, ctx); break;
        case 'image': el = renderImage(b, ctx); break;
        case 'code': el = renderCode(b, ctx); break;
        case 'quiz': el = PRINT() ? null : renderQuiz(b, ctx, i); break;
        case 'check': el = renderCheck(b, ctx, i); break;
        case 'widget': el = (PRINT() && b.print === false) ? null : renderWidget(b, ctx); break;
        default: el = h('div', 'cl bad', 'Unknown block type: ' + esc(b.type));
      }
    } catch (e) { console.error(e); el = h('div', 'cl bad', `${t('blockFailed')}${i}: ${esc(e.message)}`); }
    return el;
}
function renderBlocks(l, s, ctx) {
  l.blocks.forEach((b, i) => { const el = renderBlock(b, ctx, i); if (el) s.append(el); });
}

function showLesson(id) {
  const idx = lessons.findIndex(l => l.id === id);
  if (idx < 0) return showHome();
  const l = lessons[idx];
  if (store.last !== l.id) { store.last = l.id; save(); }
  mainEl.innerHTML = '';
  const s = h('article', 'lesson');
  s.append(h('header', 'l-head', `<div class="l-num"><span>${t('chapter')}</span>${esc(l.label)}</div><h1>${esc(L(l.title))}</h1>`));
  if (l.passport) s.append(renderPassport(l));
  const ctx = { lesson: l, seenTerms: new Set(), answers: [], count: { figs: 0 } };
  renderBlocks(l, s, ctx);
  const nav = h('div', 'l-nav');
  const prev = lessons[idx - 1], next = lessons[idx + 1];
  const pr = lessonProgress(l);
  nav.innerHTML = `${prev ? `<a class="btn" href="${lessonHref(prev.id)}">← ${esc(L(prev.title))}</a>` : '<span></span>'}<span class="l-prog">${pr.total ? `${pr.done} / ${pr.total} ${t('done')}` : ''}</span>${next ? `<a class="btn pri" href="${lessonHref(next.id)}">${esc(L(next.title))} →</a>` : '<span></span>'}`;
  const markRead = () => { if (!store.done[readKey(l)]) { store.done[readKey(l)] = true; save(); refreshSidebar(); } };
  if (!pr.total && next) nav.querySelector('.btn.pri').addEventListener('click', markRead);
  if (!pr.total && !next) markRead();
  s.append(nav);
  mainEl.append(s);
}

function showPrint() {
  document.body.classList.add('print');
  document.body.innerHTML = '';
  const q = new URLSearchParams(location.search);
  const pages = Object.fromEntries((q.get('pages') || '').split(',').filter(Boolean).map(x => x.split(':')));
  const pad = new Set((q.get('pad') || '').split(',').filter(Boolean));
  const book = h('div', 'book');
  const pageCss = [];
  book.innerHTML = `<section class="pg-title"><div class="tt-top"><h1>${t('book')}</h1><p class="tt-sub">${t('fullTitle')}</p></div><div class="tt-bot">${t('author')}</div></section><section class="pg-blank"></section>`;
  const toc = h('section', 'pg-toc');
  const tocRow = (id, n, title) => `<li><a href="#p-${id}"><span class="tn">${n}</span><span class="tt">${title}</span><span class="tp">${pages[id] || ''}</span></a></li>`;
  const hasChecks = lessons.some(l => l.blocks.some(b => b.type === 'check'));
  toc.innerHTML = `<h2>${t('contents')}</h2><ol>${lessons.map(l => tocRow(l.id, esc(l.label), esc(L(l.title)))).join('')}${hasChecks ? tocRow('answers', '', t('answers')) : ''}</ol>`;
  book.append(toc);
  const blank = id => { if (pad.has(id)) book.append(h('section', 'pg-blank')); };
  const answers = [];
  lessons.forEach(l => {
    blank(l.id);
    const s = h('article', 'pchap');
    s.id = 'p-' + l.id;
    s.style.page = 'c-' + l.id;
    const run = esc(L(l.title)).replace(/"/g, '\\"');
    pageCss.push(`@page c-${l.id}:left{@top-left{content:counter(page) "\\2003\\2003 ${t('book')}"}}@page c-${l.id}:right{@top-right{content:"${run}\\2003\\2003" counter(page)}}`);
    s.append(h('div', 'pc-num', `${t('chapter')} ${esc(l.label)}`));
    s.append(h('h1', 'pc-title', esc(L(l.title))));
    if (l.passport) s.append(renderPassport(l));
    const ctx = { lesson: l, seenTerms: new Set(), answers: [], count: { figs: 0 } };
    renderBlocks(l, s, ctx);
    if (ctx.answers.length) answers.push({ l, items: ctx.answers });
    book.append(s);
  });
  blank('answers');
  const ap = h('section', 'pchap pg-answers');
  ap.id = 'p-answers';
  ap.innerHTML = `<h1 class="pc-title">${t('answers')}</h1>` + answers.map(a => `<h3>${t('chapter')} ${esc(a.l.label)}. ${esc(L(a.l.title))}</h3><ol class="pa-list">${a.items.map((x, i) => `<li><b>${x.label || i + 1}</b> ${x.html}</li>`).join('')}</ol>`).join('');
  if (hasChecks) book.append(ap);
  const st = h('style', '', pageCss.join('\n'));
  document.head.append(st);
  document.body.append(book);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    themeFigs.forEach(f => f.redraw());
    book.querySelectorAll('.fig canvas').forEach(c => {
      try { const img = new Image(); img.src = c.toDataURL('image/png'); img.className = 'fig-img'; c.replaceWith(img); } catch (e) {}
    });
    document.body.classList.add('print-ready');
  }));
}

function route() {
  dispose();
  const r = currentRoute();
  document.title = pageTitle(r);
  if (r.kind === 'print') return showPrint();
  if (r.kind === 'lesson') showLesson(r.id);
  else if (r.kind === 'glossary') showGlossary();
  else showHome();
  refreshSidebar();
  closeNav();
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (r.kind === 'lesson' && target) setTimeout(() => target.scrollIntoView(), 0);
  else if (!(r.kind === 'glossary' && location.hash)) window.scrollTo(0, 0);
  spySections();
}

/** Hides the phone header while the page scrolls down and shows it again on scrolling up. */
function autoHide(bar) {
  let before = scrollY;
  addEventListener('scroll', () => {
    const now = scrollY;
    if (Math.abs(now - before) < 8) return;
    bar.classList.toggle('away', now > before && now > bar.offsetHeight);
    before = now;
  }, { passive: true });
}

function boot() {
  lessons.sort((a, b) => a.num - b.num);
  try { const x = localStorage.getItem(LS_KEY + '.theme'); if (x && x !== 'auto') document.documentElement.dataset.theme = x; } catch (e) {}
  try { const x = new URLSearchParams(location.search).get('lang') || localStorage.getItem(LS_KEY + '.lang'); if (x && LANGS.includes(x)) lang = x; } catch (e) {}
  document.documentElement.lang = lang;
  if (new URLSearchParams(location.search).has('print')) { document.documentElement.dataset.theme = 'light'; return showPrint(); }
  document.body.innerHTML = '';
  const top = h('header', 'topbar', `<button class="btn ghost" id="navBtn" aria-label="${t('chapters')}"><span aria-hidden="true">☰</span><span class="nb-t">${t('chapters')}</span></button><a href="${HOME_HREF()}" class="brand"><span class="mark">0x</span>${t('book')}</a>`);
  sideEl = h('nav', 'side');
  mainEl = h('main', 'main');
  const scrim = h('div', 'scrim');
  document.body.append(top, sideEl, scrim, mainEl, pop);
  $('#navBtn').onclick = () => document.body.classList.toggle('nav-open');
  autoHide(top);
  scrim.addEventListener('click', closeNav);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { refreshColors(); themeFigs.forEach(f => f.redraw()); });
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target) return;
    const href = a.getAttribute('href');
    if (href.startsWith('#')) { closeNav(); return; }
    if (!href.startsWith('?')) return;
    e.preventDefault();
    hidePop();
    navigate(href);
  });
  addEventListener('popstate', route);
  document.addEventListener('selectstart', e => { if (document.body.classList.contains('dragging')) e.preventDefault(); });
  route();
}
})();
