'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('new-feature generator registers both files in HTML, service worker and structure docs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-feature-generator-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['js', 'css']) fs.mkdirSync(path.join(root, dir));
  fs.mkdirSync(path.join(root, 'tools'), { recursive: true });
  fs.writeFileSync(path.join(root, 'js', 'new-feature.js'),
    fs.readFileSync(path.join(__dirname, '..', 'js', 'new-feature.js'), 'utf8'));
  fs.writeFileSync(path.join(root, 'css', '01-base.css'), '/* base */');
  fs.writeFileSync(path.join(root, 'js', '01-core.js'), '// core');
  fs.writeFileSync(path.join(root, 'index.html'),
    '<link rel="stylesheet" href="css/01-base.css">\n<script defer src="js/01-core.js"></script>\n');
  fs.writeFileSync(path.join(root, 'sw.js'),
    "const VER='shelf-v41';\nconst SHELL=[\n  './css/01-base.css',\n  './js/01-core.js'\n];\n");
  fs.writeFileSync(path.join(root, 'STRUCTURE.md'),
    '## css/\n- 01-base.css\n\n## js/\n- 01-core.js\n');

  const run = spawnSync(process.execPath, [path.join(root, 'js', 'new-feature.js'), 'reading-goals'], {
    cwd: root, encoding: 'utf8'
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  for (const file of ['css/02-reading-goals.css', 'js/02-reading-goals.js']) {
    assert.ok(fs.existsSync(path.join(root, file)), file + ' is created');
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const shell = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const structure = fs.readFileSync(path.join(root, 'STRUCTURE.md'), 'utf8');
  assert.match(html, /href="css\/02-reading-goals\.css"/);
  assert.match(html, /src="js\/02-reading-goals\.js"/);
  assert.match(shell, /'\.\/css\/02-reading-goals\.css'/);
  assert.match(shell, /'\.\/js\/02-reading-goals\.js'/);
  assert.match(shell, /const VER='shelf-v42'/);
  assert.match(structure, /- 02-reading-goals\.css/);
  assert.match(structure, /- 02-reading-goals\.js/);
});
