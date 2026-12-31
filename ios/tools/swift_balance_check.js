// Lightweight, non-authoritative sanity check for the hand-written Swift
// sources: verifies that braces / parens / brackets balance outside of string
// literals (including multi-line strings and interpolations), comments and
// character escapes. It is NOT a Swift parser — it only catches gross typos
// when no Swift toolchain is available (e.g. on Windows).
//
// Usage: node ios/tools/swift_balance_check.js

const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '..', 'Sources');
const files = [
  'Models.swift',
  'GameEngine.swift',
  'EngineSelfTest.swift',
  'GemArt.swift',
  'BoardView.swift'
];

let failed = false;
for (const name of files) {
  const src = fs.readFileSync(path.join(dir, name), 'utf8');
  const stack = [];
  const lineOf = [];
  let line = 1;
  let i = 0;
  let blockComment = 0;
  const pairs = { '}': '{', ')': '(', ']': '[' };
  const errors = [];

  // Handles Swift string literals including nested interpolation `\( ... )`,
  // multi-line `"""` literals and raw strings.
  function scanString(interpDepth) {
    // src[i] is the opening quote or we are inside interpolation
    let triple = false;
    if (src.startsWith('"""', i)) { triple = true; i += 3; } else { i += 1; }
    while (i < src.length) {
      const ch = src[i];
      if (ch === '\n') line++;
      if (ch === '\\') {
        if (src[i + 1] === '(') {
          // interpolation: recursively scan code until matching ')'
          i += 2;
          let depth = 1;
          while (i < src.length && depth > 0) {
            const c = src[i];
            if (c === '\n') line++;
            if (c === '"') { scanString(0); continue; }
            if (c === '(') depth++;
            if (c === ')') depth--;
            i++;
          }
          continue;
        }
        i += 2;
        continue;
      }
      if (triple) {
        if (src.startsWith('"""', i)) { i += 3; return; }
      } else if (ch === '"') {
        i += 1;
        return;
      }
      i++;
    }
    errors.push(`unterminated string starting before line ${line}`);
  }

  while (i < src.length) {
    const ch = src[i];
    if (ch === '\n') { line++; i++; continue; }
    if (blockComment > 0) {
      if (src.startsWith('/*', i)) { blockComment++; i += 2; continue; }
      if (src.startsWith('*/', i)) { blockComment--; i += 2; continue; }
      i++;
      continue;
    }
    if (src.startsWith('//', i)) {
      const nl = src.indexOf('\n', i);
      if (nl < 0) break;
      i = nl;
      continue;
    }
    if (src.startsWith('/*', i)) { blockComment++; i += 2; continue; }
    if (ch === '"') { scanString(0); continue; }
    if (ch === "'") { i++; continue; }
    if (ch === '{' || ch === '(' || ch === '[') {
      stack.push(ch);
      lineOf.push(line);
      i++;
      continue;
    }
    if (ch === '}' || ch === ')' || ch === ']') {
      const top = stack.pop();
      const topLine = lineOf.pop();
      if (top !== pairs[ch]) {
        errors.push(`mismatch: '${ch}' at line ${line} does not close '${top}' from line ${topLine}`);
        if (top !== undefined) { stack.push(top); lineOf.push(topLine); }
      }
      i++;
      continue;
    }
    i++;
  }
  if (stack.length) {
    errors.push(`unclosed: ${stack.map((c, k) => `'${c}'@${lineOf[k]}`).join(', ')}`);
  }
  if (errors.length) {
    failed = true;
    console.log(`FAIL ${name}`);
    for (const e of errors) console.log('  - ' + e);
  } else {
    console.log(`OK   ${name} (${src.split('\n').length} lines)`);
  }
}
process.exit(failed ? 1 : 0);
