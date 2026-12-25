import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const run = (path: string) => spawnSync(process.execPath, [
  join(__dirname, 'index.js'), '--ascii', path,
], { encoding: 'utf8', timeout: 5000 });

test('CLI reopens a rendered map and recomputes the route without modifying input', () => {
  const directory = mkdtempSync(join(tmpdir(), 'puzzle-ascii-'));
  try {
    const source = join(directory, 'original.txt');
    const rendered = join(directory, 'preview.txt');
    const fixture = 'S..\r\n.#.\r\n**G\r\n';
    writeFileSync(source, fixture);
    const first = run(source);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(first.stdout, 'S**\n.#*\n..G\n');
    assert.equal(readFileSync(source, 'utf8'), fixture);
    writeFileSync(rendered, first.stdout);
    const second = run(rendered);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(second.stdout, first.stdout);

    for (const unchanged of ['S#G', 'B']) {
      writeFileSync(source, unchanged);
      const result = run(source);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, unchanged + '\n');
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('CLI rejects malformed or oversize ASCII maps without partial stdout', () => {
  const directory = mkdtempSync(join(tmpdir(), 'puzzle-ascii-'));
  try {
    const path = join(directory, 'map.txt');
    // A one-cell-wide CRLF map uses all 30,000 permitted bytes.
    const boundary = 'S\r\n' + '#\r\n'.repeat(9998) + 'G\r\n';
    writeFileSync(path, boundary);
    const valid = run(path);
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(valid.stdout, boundary.replace(/\r/g, ''));
    for (const invalid of [
      '', 'S.\n..G', 'S?G', 'S.G\n\n', 'S\rG', 'SSG',
      'B.G', '...G', 'S...', boundary + 'x', 'S' + '.'.repeat(9999) + 'G',
    ]) {
      writeFileSync(path, invalid);
      const result = run(path);
      assert.equal(result.status, 2, invalid.slice(0, 20));
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /^Error:/);
      assert.equal(readFileSync(path, 'utf8'), invalid);
    }
    const missing = run(join(directory, 'missing.txt'));
    assert.equal(missing.status, 2);
    assert.equal(missing.stdout, '');
    assert.match(missing.stderr, /^Error:/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('CLI checks minimum moves without rendering or changing the map', () => {
  const dir = mkdtempSync(join(tmpdir(), 'puzzle-check-'));
  const path = join(dir, 'map.txt');
  const check = () => spawnSync(process.execPath, [join(__dirname, 'index.js'), '--check', path],
    { encoding: 'utf8', timeout: 5000 });
  try {
    for (const [map, moves] of [['S..\n.#.\n..G', 4], ['S#G', null], ['B', 0]] as const) {
      writeFileSync(path, map);
      const result = check();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout), { reachable: moves !== null, moves });
      assert.equal(readFileSync(path, 'utf8'), map);
    }
    writeFileSync(path, 'S?G');
    const invalid = check();
    assert.equal(invalid.status, 2);
    assert.equal(invalid.stdout, '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI reports the connected walkable area, excluding walls and isolated cells', () => {
  const dir = mkdtempSync(join(tmpdir(), 'puzzle-area-'));
  const path = join(dir, 'map.txt');
  try {
    for (const [map, reachableCells] of [['S.G#.\r\n...#.', 6], ['S#G', 1], ['B', 1], ['S' + '.'.repeat(9998) + 'G', 10000]] as const) {
      writeFileSync(path, map);
      const result = spawnSync(process.execPath, [join(__dirname, 'index.js'), '--area', path],
        { encoding: 'utf8', timeout: 5000 });
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout), { reachableCells });
      assert.equal(readFileSync(path, 'utf8'), map);
    }
    writeFileSync(path, 'S?G');
    const invalid = spawnSync(process.execPath, [join(__dirname, 'index.js'), '--area', path],
      { encoding: 'utf8', timeout: 5000 });
    assert.equal(invalid.status, 2);
    assert.equal(invalid.stdout, '');
    assert.match(invalid.stderr, /^Error:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI accepts an explicit regular-file symlink and rejects directory input', { skip: process.platform === 'win32' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'puzzle-file-'));
  try {
    const source = join(dir, 'source.txt');
    const link = join(dir, 'link.txt');
    writeFileSync(source, 'S.G');
    symlinkSync(source, link);
    const result = run(link);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'S*G\n');
    const directory = run(dir);
    assert.equal(directory.status, 2);
    assert.equal(directory.stdout, '');
    assert.equal(readFileSync(source, 'utf8'), 'S.G');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI rejects a map replaced with a FIFO during open without blocking', { skip: process.platform !== 'linux' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'puzzle-fifo-'));
  try {
    const source = join(dir, 'map.txt');
    const original = join(dir, 'original.txt');
    const preload = join(dir, 'replace.cjs');
    writeFileSync(source, 'S.G');
    // Deterministic race: replace only the explicitly selected map path
    // immediately before the real open; no timing or background process.
    writeFileSync(preload, `
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const originalOpen = fs.openSync;
fs.openSync = (path, ...args) => {
  if (path === ${JSON.stringify(source)}) {
    fs.renameSync(path, ${JSON.stringify(original)});
    execFileSync('mkfifo', [path]);
  }
  return originalOpen(path, ...args);
};
`);
    const result = spawnSync(process.execPath, [
      '--require', preload, join(__dirname, 'index.js'), '--ascii', source,
    ], { encoding: 'utf8', timeout: 3000 });
    assert.equal(result.error, undefined, 'CLI must not block on a FIFO');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^Error: Could not read a regular ASCII map file/);
    assert.equal(readFileSync(original, 'utf8'), 'S.G');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


test('CLI rejects non-ASCII bytes and hides the map path and private contents on error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'puzzle-private-'));
  try {
    const path = join(dir, 'SECRET_NAME.txt');
    const input = Buffer.from([0x53, 0xff, 0x47]);
    writeFileSync(path, input);
    const result = run(path);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr.trim(), 'Error: ASCII map contains an invalid symbol.');
    assert.deepEqual(readFileSync(path), input);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
