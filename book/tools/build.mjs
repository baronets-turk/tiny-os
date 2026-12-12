import { writeFileSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { root, read, lessonFiles, imageFiles, loadLessons, codeSources, gitShow } from './load.mjs';

const js = s => s.replace(/<\/script/gi, '<\\/script');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };

const { lessons } = loadLessons();
const sourceCalls = codeSources(lessons).map(key => {
  const text = gitShow(key);
  if (text === null) { console.error(`warning: git show ${key} failed; the code block will show an error`); return ''; }
  return `Course.source(${JSON.stringify(key)},${JSON.stringify(text)});`;
});
const imgCalls = imageFiles().map(name => `Course.image(${JSON.stringify(name)},"data:${MIME[extname(name).toLowerCase()]};base64,${readFileSync(join(root, 'img', name)).toString('base64')}");`);

const scripts = [read('src/core.js'), sourceCalls.join('\n') + '\n' + imgCalls.join('\n'), ...lessonFiles().map(f => `/* ${f} */\n${read('lessons/' + f)}`)];
const ICON = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231b1b1d'/%3E%3Ctext x='16' y='21' font-size='14' font-family='Menlo,monospace' fill='%23ffffff' text-anchor='middle'%3E0x%3C/text%3E%3C/svg%3E`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>How to write your own OS</title>
<meta name="description" content="A hobby operating system in Rust for an old OnePlus 5 phone, written step by step, in English and Russian.">
<link rel="icon" href="${ICON}">
<style>
${read('src/style.css')}
</style>
</head>
<body>
${scripts.map(s => `<script>\n${js(s)}\n</script>`).join('\n')}
<script>Course.boot();</script>
</body>
</html>
`;
writeFileSync(join(root, 'index.html'), html);
console.log(`Built index.html: ${lessons.length} chapters, ${sourceCalls.length} quoted files, ${imgCalls.length} images, ${(html.length / 1024).toFixed(0)} KB`);
