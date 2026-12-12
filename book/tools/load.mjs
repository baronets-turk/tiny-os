import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const repo = join(root, '..');
export const read = p => readFileSync(join(root, p), 'utf8');
export const lessonFiles = () => readdirSync(join(root, 'lessons')).filter(f => f.endsWith('.js')).sort();
export const imageFiles = () => existsSync(join(root, 'img')) ? readdirSync(join(root, 'img')).filter(f => /\.(png|jpe?g|svg)$/i.test(f)).sort() : [];
export const LANGS = ['en', 'ru'];

/** Runs every lesson file in a sandbox with a stub Course and returns what they registered. */
export function loadLessons() {
  const out = { lessons: [], glossary: {}, autoterms: [], hero: null, files: {} };
  const Course = {
    lesson(l) { out.lessons.push(l); },
    glossary(o) { Object.assign(out.glossary, Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]))); },
    autoterm(list) { out.autoterms.push(...list); },
  };
  const ctx = vm.createContext({ Course, Math, console });
  for (const f of lessonFiles()) {
    const before = out.lessons.length;
    vm.runInContext(read('lessons/' + f), ctx, { filename: f });
    out.lessons.slice(before).forEach(l => { out.files[l.id] = f; });
  }
  out.hero = Course.hero || null;
  out.lessons.sort((a, b) => a.num - b.num);
  return out;
}

/** Every block of a lesson, including the blocks nested in `details`, with a path like "4" or "4.2". */
export function allBlocks(blocks, prefix = '') {
  return blocks.flatMap((b, i) => {
    const path = prefix + i;
    return [{ b, path }, ...(b.type === 'details' && Array.isArray(b.blocks) ? allBlocks(b.blocks, path + '.') : [])];
  });
}

/** Every 'tag:path' that a code block quotes with `from`. */
export function codeSources(lessons) {
  const keys = new Set();
  for (const l of lessons) for (const { b } of allBlocks(l.blocks)) if (b.type === 'code' && b.from) keys.add(b.from);
  return [...keys].sort();
}

const gitCache = new Map();
/** The text of `path` at git tag `tag` in the OS repository (`git show tag:path`), or null if it does not exist. */
export function gitShow(key) {
  if (gitCache.has(key)) return gitCache.get(key);
  let text = null;
  try { text = execFileSync('git', ['show', key], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 << 20 }); } catch (e) { text = null; }
  gitCache.set(key, text);
  return text;
}
