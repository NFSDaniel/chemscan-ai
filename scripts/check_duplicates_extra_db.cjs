const fs = require('fs');
const path = require('path');

const FILE = path.resolve(__dirname, '../src/data/ingredientsLibrary.ts');
const content = fs.readFileSync(FILE, 'utf8');

const start = content.indexOf('const EXTRA_INGREDIENTS_DB');
if (start === -1) {
  console.error('Could not find EXTRA_INGREDIENTS_DB');
  process.exit(1);
}

const end = content.indexOf('// [INJECT_END:EXTRA_INGREDIENTS_DB]', start);
if (end === -1) {
  console.error('Could not find INJECT_END comment');
  process.exit(1);
}

const block = content.slice(start, end);

// Detect keys of form: "key": {
const re = /\"([^\"]+)\"\s*:\s*\{/g;
const cnt = new Map();
let m;
while ((m = re.exec(block))) {
  const key = m[1];
  cnt.set(key, (cnt.get(key) || 0) + 1);
}

const dups = Array.from(cnt.entries())
  .filter(([, n]) => n > 1)
  .sort((a, b) => b[1] - a[1]);

if (!dups.length) {
  console.log('OK: No duplicate EXTRA_INGREDIENTS_DB keys detected.');
  process.exit(0);
}

console.log('DUPLICATES:', dups.length);
for (const [key, n] of dups) console.log(`  ${key} => ${n}`);
process.exit(2);

