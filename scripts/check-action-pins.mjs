import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// A hand edit can replace a commit SHA with a tag, and a tag can move to new
// code. This check fails when any `uses:` line in a workflow is not a full
// commit SHA, so the review of that edit is deliberate.
const SHA = /^[a-f0-9]{40}$/i;
const roots = process.argv.slice(2);
if (roots.length === 0) roots.push('.github/workflows');

const files = [];
for (const root of roots) {
  walk(root, files);
}

function walk(path, out) {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) throw new Error(`Path not found: ${path}`);
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) walk(join(path, entry), out);
    return;
  }
  if (/\.ya?ml$/i.test(path)) out.push(path);
}

const problems = [];
let checked = 0;

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const match = /^\s*(?:-\s+)?uses:\s*(.+?)\s*$/i.exec(line);
    if (!match) return;
    const value = match[1].replace(/\s+#.*$/, '').replace(/^['"]|['"]$/g, '');
    if (value.startsWith('#') || value === '') return;
    checked += 1;
    const at = value.lastIndexOf('@');
    const ref = at === -1 ? '' : value.slice(at + 1);
    if (value.startsWith('./')) return;
    if (value.startsWith('docker://')) {
      problems.push(`${file}:${index + 1}: docker image is not pinned to a digest: ${value}`);
      return;
    }
    if (!SHA.test(ref)) {
      problems.push(`${file}:${index + 1}: not a full commit SHA: ${value}`);
    }
  });
}

if (checked === 0) {
  problems.push(`No uses: lines found in ${files.join(', ')}`);
}

if (problems.length > 0) {
  process.stderr.write('Action pins are not all full commit SHAs:\n');
  for (const problem of problems) process.stderr.write(`  ${problem}\n`);
  process.exit(1);
}

process.stdout.write(`All ${checked} action references in ${files.length} file(s) use a full commit SHA.\n`);
