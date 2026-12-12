import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, loadLessons, gitShow, imageFiles, allBlocks, LANGS } from './load.mjs';

const errors = [], warns = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const noBrowser = process.argv.includes('--no-browser');

function walkStrings(obj, fn, path = '') {
  if (typeof obj === 'string') return fn(obj, path);
  if (obj instanceof RegExp) return;
  if (Array.isArray(obj)) return obj.forEach((x, i) => walkStrings(x, fn, `${path}[${i}]`));
  if (obj && typeof obj === 'object') for (const k in obj) if (typeof obj[k] !== 'function') walkStrings(obj[k], fn, `${path}.${k}`);
}
const VISIBLE = new Set(['title', 'summary', 'part', 'caption', 'q', 'hint', 'explain', 'placeholder', 'html', 'text', 'why', 'label', 'needs', 'idea', 'alt', 'printAnswer', 'options', 'notes', 'items', 'rows', 'head', 'code', 'logTitle']);
const FUTURE = /\b(?:chapters? \d+[a-d]?(?:[–-]\d+[a-d]?)? (?:will|turns?|adds?|brings?)|later we|later chapters?|in a later chapter|next chapter)\b|в (?:следующ\p{L}*|одн\p{L}* из следующих|будущ\p{L}*) глав\p{L}*|позже мы/iu;
const prose = s => /\p{L}{3,}/u.test(String(s).replace(/<code>[\s\S]*?<\/code>/g, '').replace(/<[^>]+>/g, '').replace(/\[\[[^\]]*\]\]/g, ''));
/** Reports reader-visible strings that are not { en, ru } and { en, ru } objects missing a language. */
function checkLangs(o, where, field = '') {
  if (typeof o === 'string') { if (VISIBLE.has(field) && field !== 'code' && prose(o)) err(where, `not translated (needs { en, ru }): ${o.slice(0, 60)}`); return; }
  if (!o || typeof o !== 'object' || o instanceof RegExp || typeof o === 'function') return;
  if (!Array.isArray(o) && 'en' in o) {
    for (const x of LANGS) if (typeof o[x] !== typeof o.en || (typeof o[x] === 'string' && !o[x].trim())) err(where, `missing or empty “${x}”`);
    return;
  }
  if (Array.isArray(o)) return o.forEach((x, i) => checkLangs(x, `${where}[${i}]`, field));
  for (const k in o) {
    const f = ['notes', 'items', 'rows', 'head', 'options'].includes(field) ? field : k;
    checkLangs(o[k], `${where}.${k}`, f);
  }
}

const { lessons, glossary, autoterms, files } = loadLessons();
for (const [pat, key] of autoterms) {
  if (!glossary[key]) err('autoterm', `“${key}” has no glossary entry`);
  if (!pat || !(pat instanceof RegExp || typeof pat === 'string') && !(pat.en && pat.ru)) err('autoterm', `“${key}” needs patterns for en and ru`);
}
for (const k in glossary) {
  const g = glossary[k];
  if (typeof g !== 'object' || typeof g.en !== 'string' || typeof g.ru !== 'string' || !g.term || !g.term.ru) err(`glossary ${k}`, 'needs { term: { ru }, en, ru }');
  walkStrings(g, s => { for (const m of s.matchAll(/\[\[([^\]|]+)/g)) if (!glossary[m[1].trim().toLowerCase()]) err(`glossary ${k}`, `links to undefined term [[${m[1]}]]`); });
}

const images = new Set(imageFiles());
const ids = new Set();
const checks = [];
for (const l of lessons) {
  if (only.length && !only.includes(l.id)) continue;
  const where = `${files[l.id]} (${l.id})`;
  if (ids.has(l.id)) err(where, 'duplicate id'); ids.add(l.id);
  for (const f of ['id', 'num', 'label', 'title', 'summary', 'part']) if (l[f] === undefined) err(where, `no ${f}`);
  if (l.passport && !(l.passport.level >= 1 && l.passport.level <= 3)) err(where, 'passport.level must be 1, 2 or 3');
  checkLangs({ title: l.title, summary: l.summary, part: l.part, passport: l.passport }, where);
  walkStrings(l, (s, p) => {
    for (const m of s.matchAll(/\[\[([^\]|]+)/g)) if (!glossary[m[1].trim().toLowerCase()]) err(`${where} ${p}`, `glossary term [[${m[1]}]] is not defined`);
    if (!/\.(?:from|code)$/.test(p) && FUTURE.test(s.replace(/<code>[\s\S]*?<\/code>/g, ''))) err(`${where} ${p}`, `talks about later chapters: “${s.match(FUTURE)[0]}”`);
    for (const m of s.matchAll(/href="\?ch=([^"#&]+)(?:#([^"]+))?"/g)) {
      const to = lessons.find(x => x.id === m[1]);
      if (!to) err(`${where} ${p}`, `links to unknown chapter ${m[1]}`);
      else if (m[2] && !allBlocks(to.blocks).some(({ b, path }) => b.type === 'h' && `s-${to.id}-${b.id || path}` === m[2])) err(`${where} ${p}`, `links to unknown section #${m[2]}`);
    }
  });
  const blockIds = new Set();
  allBlocks(l.blocks).forEach(({ b, path: i }) => {
    const bw = `${where} block ${i} (${b.type})`;
    if (b.type !== 'details') checkLangs(b, bw);
    if (b.id) { if (blockIds.has(b.id)) err(bw, `duplicate block id ${b.id}`); blockIds.add(b.id); }
    switch (b.type) {
      case 'text': case 'note': case 'callout': case 'key': case 'h': case 'table': case 'recap': case 'steps': break;
      case 'details':
        checkLangs({ title: b.title }, bw);
        if (!['phone', 'code', 'more'].includes(b.kind)) err(bw, 'details.kind must be phone, code or more');
        if (!Array.isArray(b.blocks) || !b.blocks.length) err(bw, 'details needs blocks');
        if (String(i).includes('.')) err(bw, 'details inside details');
        break;
      case 'lead':
        checkLangs({ html: b.html, alt: b.alt, logTitle: b.logTitle }, bw);
        if (b.image && !images.has(b.image)) err(bw, `no img/${b.image}`);
        if (!b.image && typeof b.log !== 'string') err(bw, 'lead needs image or log');
        break;
      case 'words': (b.keys || []).forEach(k => { if (!glossary[k]) err(bw, `no glossary entry “${k}”`); }); break;
      case 'image': if (!images.has(b.src)) err(bw, `no img/${b.src}`); break;
      case 'widget': if (typeof b.setup !== 'function') err(bw, 'widget needs setup(el, api)'); break;
      case 'quiz': if (!(b.answer >= 0 && b.answer < b.options.length)) err(bw, 'quiz answer index out of range'); break;
      case 'check': {
        if (!b.id) err(bw, 'a check needs an id (progress is saved under it)');
        const num = typeof b.answer === 'number';
        if (num && !(Number.isSafeInteger(b.answer) && b.answer >= 0)) err(bw, `answer ${b.answer} must be a whole number ≥ 0 below 2^53`);
        if (!num && !([].concat(b.answer).length && [].concat(b.answer).every(x => typeof x === 'string' && x.trim()))) err(bw, 'answer must be a number, a string or a list of strings');
        checks.push({ where: bw, lesson: l.id, answer: b.answer, accept: b.accept || [], reject: b.reject || [] });
        break;
      }
      case 'code': {
        if (!b.from && b.code === undefined) { err(bw, 'needs from: "tag:path" or code'); break; }
        let text = b.code !== undefined ? (typeof b.code === 'string' ? b.code : b.code.en) : null;
        if (b.from) {
          if (!/^ch\d\d[a-z]?:/.test(b.from)) err(bw, `from “${b.from}” must look like ch00:path/to/file`);
          text = gitShow(b.from);
          if (text === null) { err(bw, `git show ${b.from} failed: no such tag or file`); break; }
        }
        const total = text.replace(/\n$/, '').split('\n').length;
        const list = !b.lines ? [[1, total]] : Array.isArray(b.lines) ? b.lines : String(b.lines).split(',').map(x => x.trim().split('-').map(Number));
        const shown = new Set();
        let prev = 0;
        for (const r of list) {
          const [a, z = a] = r;
          if (!(a >= 1 && z <= total && a <= z)) err(bw, `lines ${a}-${z} outside 1-${total}`);
          if (a <= prev) err(bw, 'line ranges must go forward');
          prev = z;
          for (let n = a; n <= z; n++) shown.add(n);
        }
        for (const k of Object.keys(b.notes || {})) {
          const [a, z = a] = k.split('-').map(Number);
          for (let n = a; n <= z; n++) if (!shown.has(n)) { err(bw, `note ${k} covers line ${n}, which the block does not show`); break; }
        }
        if (b.lang && !['rust', 'asm', 'ld', 'dts', 'toml', 'c', 'sh', 'console', 'txt'].includes(b.lang)) err(bw, `unknown lang ${b.lang}`);
        break;
      }
      default: err(bw, `unknown block type ${b.type}`);
    }
  });
}

if (!noBrowser) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  const base = pathToFileURL(join(root, 'index.html')).href;
  const pages = ['', '?glossary', ...lessons.filter(l => !only.length || only.includes(l.id)).map(l => '?ch=' + l.id)];
  const runs = [{ lang: 'en', theme: 'light', width: 1280 }, { lang: 'ru', theme: 'dark', width: 390 }, { lang: 'en', theme: 'dark', width: 1440 }];
  let opened = 0;
  for (const run of runs) {
    const ctx = await browser.newContext({ viewport: { width: run.width, height: 900 } });
    await ctx.addInitScript(([lg, th]) => { localStorage.setItem('phoneos.v1.lang', lg); localStorage.setItem('phoneos.v1.theme', th); }, [run.lang, run.theme]);
    const page = await ctx.newPage();
    let found = [];
    page.on('pageerror', e => found.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') found.push(m.text()); });
    for (const q of pages) {
      found = [];
      await page.goto(base + q);
      await page.waitForTimeout(250);
      if (q.startsWith('?ch=') && run.width >= 1280) {
        const term = await page.$('.lesson .b-text .term');
        if (!term) err(`browser ${run.lang} ${q}`, 'no glossary term in the text');
        else {
          await term.hover();
          const shown = await page.$eval('.pop', p => !p.hidden && p.textContent.trim().length > 10);
          if (!shown) err(`browser ${run.lang} ${q}`, 'hovering a term shows no tooltip');
          await page.mouse.move(0, 0);
        }
      }
      await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
      await page.waitForTimeout(150);
      const boxes = await page.$$('canvas');
      for (const c of boxes) {
        const bb = await c.boundingBox();
        if (!bb) continue;
        await c.scrollIntoViewIfNeeded();
        const b2 = await c.boundingBox();
        for (const [fx, fy] of [[0.2, 0.3], [0.5, 0.5], [0.8, 0.7], [0.1, 0.9], [0.95, 0.1]]) await page.mouse.move(b2.x + b2.width * fx, b2.y + b2.height * fy);
        await page.mouse.click(b2.x + b2.width * 0.5, b2.y + b2.height * 0.4);
      }
      const bad = await page.$$eval('.cl.bad', els => els.map(e => e.textContent));
      for (const x of [...found, ...bad]) err(`browser ${run.lang}/${run.theme}/${run.width}px ${q || 'home'}`, x);
      opened++;
    }
    if (run.lang === 'en' && run.width === 1280) {
      await page.goto(base + '?ch=' + lessons[0].id);
      const term = await page.$('.lesson .b-text .term');
      if (term) {
        const key = await term.getAttribute('data-k');
        await term.click();
        await page.waitForTimeout(100);
        const url = page.url();
        if (!url.includes('?glossary') || !decodeURIComponent(url).includes('#g-' + key)) err('browser term click', `clicking “${key}” did not open its glossary entry (${url})`);
        await page.goto(base + '?ch=' + lessons[0].id);
      }
      const res = await page.evaluate(list => list.map(c => {
        const ok = s => window.Course.checkAnswer(s, c);
        const out = [];
        if (typeof c.answer === 'number') {
          const v = BigInt(c.answer), hx = v.toString(16), bin = v.toString(2);
          const forms = ['0x' + hx, '0X' + hx.toUpperCase(), hx.toUpperCase() + 'h', v.toString(), v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '), '0b' + bin, ' 0x' + hx + ' '];
          forms.forEach(f => { if (!ok(f)) out.push(`the engine rejects “${f}” for ${c.answer}`); });
          if (ok('0x' + (v + 1n).toString(16))) out.push(`the engine accepts ${c.answer} + 1`);
        } else {
          [].concat(c.answer).forEach(s => { if (!ok(s)) out.push(`the engine rejects its own answer “${s}”`); if (!ok(s.toUpperCase())) out.push(`the engine rejects “${s.toUpperCase()}” (case)`); });
          if (ok('zzz-not-it')) out.push('the engine accepts anything');
        }
        c.accept.forEach(s => { if (!ok(s)) out.push(`accept “${s}” is rejected`); });
        c.reject.forEach(s => { if (ok(s)) out.push(`reject “${s}” is accepted`); });
        return { where: c.where, out };
      }), checks);
      res.forEach(r => r.out.forEach(m => err(r.where, m)));
    }
    await ctx.close();
  }
  const pctx = await browser.newContext();
  const pp = await pctx.newPage();
  const perr = [];
  pp.on('pageerror', e => perr.push(e.message));
  pp.on('console', m => { if (m.type() === 'error') perr.push(m.text()); });
  for (const lg of LANGS) {
    await pp.goto(base + '?print&lang=' + lg);
    await pp.waitForSelector('body.print-ready', { timeout: 30000 });
    const bad = await pp.$$eval('.cl.bad', els => els.map(e => e.textContent));
    for (const x of [...perr.splice(0), ...bad]) err(`browser print ${lg}`, x);
    opened++;
  }
  await browser.close();
  console.log(`Opened ${opened} pages in Chrome (en light 1280 px, ru dark 390 px, en dark 1440 px, print en and ru); checked ${checks.length} typed answers in the engine.`);
} else warns.push('browser checks skipped (--no-browser)');

if (!existsSync(join(root, 'index.html'))) warns.push('index.html is not built yet (make build)');
for (const w of warns) console.log('warn: ' + w);
if (errors.length) { for (const e of errors) console.log('ERROR ' + e); console.log(`\n${errors.length} error(s).`); process.exit(1); }
console.log(`All good: ${lessons.length} chapters, ${Object.keys(glossary).length} glossary terms.`);
