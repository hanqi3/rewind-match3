const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../site/dist/save.js');
const L = require('../site/dist/levels.js');
const R = require('../site/dist/game.js');

// 1. Round-trip keeps every field, including unknown ones from newer builds.
const meta = {
  level: 12, coins: 340, stars: { 1: 3, 2: 2 }, stats: { bestScore: 8400 },
  music: false, sound: true, haptics: false, hints: true,
  repairs: { 1: [true, false, false, false, false] }, extra: { note: '中文 ✓' }
};
const code = S.encode(meta, new Date('2027-01-02T04:00:00Z'));
assert.match(code, /^RW1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/);
assert.equal(S.decode(code).ok, true);
const decoded = S.decode(code);
assert.equal(decoded.meta.schemaVersion, 1);
assert.equal(decoded.meta.level, 12);
assert.equal(decoded.meta.coins, 340);
assert.equal(decoded.meta.music, false);
assert.deepEqual(decoded.meta.stars, meta.stars);
assert.deepEqual(decoded.meta.repairs, meta.repairs);
assert.deepEqual(decoded.meta.extra, meta.extra);
assert.equal(decoded.exportedAt, '2027-01-02T04:00:00.000Z');

// 2. Pasting from chat apps adds spaces and newlines; decoding must ignore them.
assert.equal(S.decode(code.slice(0, 18) + '\n ' + code.slice(18)).ok, true);

// 3. Any single changed character, truncated tail, or wrong checksum must be rejected.
const parts = code.split('.');
const flipped = parts[0] + '.' + (parts[1][0] === 'A' ? 'B' : 'A') + parts[1].slice(1) + '.' + parts[2];
assert.equal(S.decode(flipped).ok, false);
assert.equal(S.decode(parts[0] + '.' + parts[1] + '.00000000').ok, false);
assert.equal(S.decode(code.slice(0, -1)).ok, false);
assert.equal(S.decode(code + 'AA').ok, false);
for (const bad of ['', 'hello', 'RW1.xxx.zzzzzzzz', 'RW2.' + parts[1] + '.' + parts[2], 'RW1.' + parts[1] + '.1234567', null, undefined]) {
  assert.equal(S.decode(bad).ok, false, String(bad));
}
// A code from a future schema is refused rather than half-applied.
const futureJson = JSON.stringify({ schemaVersion: 99, meta: { level: 3 } });
const b64 = Buffer.from(futureJson, 'utf8').toString('base64');
const future = 'RW1.' + b64 + '.' + S.checksum(futureJson);
assert.equal(S.decode(future).ok, false);

// 4. Legacy v5 save fixture: old fields survive, missing fields fall back to defaults.
const legacy = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'save-v5-legacy.json'), 'utf8'));
const oldCode = S.encode(legacy, new Date('2026-12-20T00:00:00Z'));
const old = S.decode(oldCode);
assert.equal(old.ok, true);
assert.equal(old.meta.level, 37);
assert.equal(old.meta.coins, 128);
assert.equal(old.meta.sound, false);
assert.equal(old.meta.hints, true);
assert.deepEqual(old.meta.stars, legacy.stars);
assert.deepEqual(old.meta.repairs, legacy.repairs);
assert.deepEqual(old.meta.post, legacy.post);
assert.deepEqual(old.meta.log, legacy.log);
assert.equal(old.meta.schemaVersion, 1);
const sparse = S.decode(S.encode({ level: 5 }));
assert.equal(sparse.meta.music, true);
assert.equal(sparse.meta.haptics, true);
assert.deepEqual(sparse.meta.stars, {});
assert.deepEqual(sparse.meta.stats, {});

// 5. normalize clamps junk instead of letting it reach the game loop.
assert.equal(S.normalize({ level: 0 }).level, 1);
assert.equal(S.normalize({ level: 999 }).level, 100);
assert.equal(S.normalize({ level: 'abc' }).level, 1);
assert.equal(S.normalize({ level: 7.6 }).level, 8);
assert.equal(S.normalize({ coins: -5 }).coins, 0);
assert.equal(S.normalize({ coins: '42' }).coins, 42);
assert.equal(S.normalize({ coins: 'x' }).coins, 60);
assert.deepEqual(S.normalize({ stars: [3, 3] }).stars, {});
assert.deepEqual(S.normalize({ stats: 'bad' }).stats, {});
assert.equal('match' in S.normalize({ match: { cells: [1, 2, 3], level: 3 } }), false);
assert.equal('match' in S.normalize({ match: { cells: new Array(64).fill({}), level: 'x' } }), false);
assert.equal(S.normalize(null).schemaVersion, 1);
assert.equal(S.normalize([1, 2]).level, 1);

// 6. A real mid-game checkpoint survives export -> import -> revive.
const g = R.create(12, 99);
const snapshot = JSON.parse(JSON.stringify(Object.assign({}, g, { level: g.level.id }), (k, v) => v instanceof Set ? [...v] : v));
const midCode = S.encode(Object.assign(S.normalize({ level: 12, coins: 50 }), { match: snapshot }));
const mid = S.decode(midCode);
assert.equal(mid.ok, true);
assert.equal(mid.meta.match.cells.length, 64);
assert.equal(mid.meta.match.level, 12);
const revived = JSON.parse(JSON.stringify(mid.meta.match), (k, v) => k === 'crystalMask' ? new Set(v) : v);
assert.equal(revived.cells.length, 64);
assert.equal(revived.cells.every(Boolean), true);
assert.equal(revived.crystalMask instanceof Set, true);
assert.equal(L.core.analyze(revived.cells), null);

// 7. Codes are stable: same input yields the same payload and checksum.
const a = S.encode(meta, new Date('2027-01-02T04:00:00Z'));
const b = S.encode(meta, new Date('2027-01-02T04:00:00Z'));
assert.equal(a, b);
console.log('Passed save codec: round-trip, tamper checks, legacy fixture, normalization, mid-game checkpoint');
