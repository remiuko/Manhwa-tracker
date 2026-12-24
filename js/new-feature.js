#!/usr/bin/env node
// Usage: node js/new-feature.js reading-goals
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const name = process.argv[2];
const fail = m => { console.error(m); process.exit(1); };
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name || '')) fail('Give a lowercase name, e.g. reading-goals');

const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const files = {}, edits = {};
for (const f of ['index.html', 'sw.js', 'STRUCTURE.md']) edits[f] = read(f);

// Insert \`line\` straight after the last match of \`re\`, or stop before writing anything.
function after(file, re, line) {
  const last = [...edits[file].matchAll(re)].pop();
  if (!last) fail(\`Cannot find where to add to \${file}; nothing was changed.\`);
  const end = last.index + last[0].length;
  edits[file] = edits[file].slice(0, end) + line + edits[file].slice(end);
}

for (const [dir, tag, body] of [
  ['css', f => \`<link rel="stylesheet" href="\${f}">\`, \`/* \${name} */\n\`],
  ['js', f => \`<script defer src="\${f}"></script>\`, \`// \${name}\n(() => {\n  'use strict';\n})();\n\`]
]) {
  // Ignore helper scripts and only number files that follow the NN-name convention.
  const names = fs.readdirSync(path.join(root, dir))
    .filter(f => f.endsWith('.' + dir) && /^\d+-/.test(f));
  if (names.some(f => f.replace(/^\d+-|\.\w+$/g, '') === name)) fail(\`\${dir}/ already has "\${name}"\`);
  const next = String(Math.max(0, ...names.map(f => parseInt(f, 10))) + 1).padStart(2, '0');
  const file = \`\${dir}/\${next}-\${name}.\${dir}\`;
  files[file] = body;
  after('index.html', new RegExp(\`^.*(?:href|src)="\${dir}/[^"]+".*$\`, 'gm'), '\n' + tag(file));
  after('sw.js', new RegExp(String.raw\`'\./\${dir}/[^']+'\`, 'g'), \`,\n  './\${file}'\`);
  after('STRUCTURE.md', new RegExp(String.raw\`^- \d+-.*\.\${dir}$\`, 'gm'), \`\n- \${next}-\${name}.\${dir}\`);
}

const ver = /const VER='shelf-v(\d+)'/;
if (!ver.test(edits['sw.js'])) fail('Cannot find VER in sw.js; nothing was changed.');
edits['sw.js'] = edits['sw.js'].replace(ver, (_, n) => \`const VER='shelf-v\${+n + 1}'\`);

for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(root, f), text, { flag: 'wx' });
for (const [f, text] of Object.entries(edits)) fs.writeFileSync(path.join(root, f), text);
console.log('Created ' + Object.keys(files).join(' and '));
