const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const test = require('node:test');

test('local package has a deterministic archive, a JavaScript API, TypeScript declarations and CLI', () => {
  const root = resolve(__dirname, '..');
  const npm = process.env.npm_execpath;
  assert.ok(npm, 'Run this check using npm run test:package');
  const scratch = mkdtempSync(join(tmpdir(), 'puzzle-package-'));
  const run = (file, args, cwd = root) => execFileSync(process.execPath, [file, ...args], {
    cwd, encoding: 'utf8', timeout: 60_000,
    env: { ...process.env, npm_config_cache: join(scratch, 'cache') },
  });
  try {
    run(npm, ['run', 'build', '--silent']);
    const archive = (folder) => {
      mkdirSync(folder);
      const [made] = JSON.parse(run(npm, ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', folder]));
      return { made, path: join(folder, made.filename) };
    };
    const first = archive(join(scratch, 'first'));
    const second = archive(join(scratch, 'second'));
    const files = first.made.files.map(file => file.path).sort();
    assert.deepEqual(files, [
      '.github/workflows/ci.yml', '.github/workflows/portfolio-checks.yml',
      'README.md', 'dist/index.d.ts', 'dist/index.js',
      'docs/ENGENHARIA_REVERSA.md', 'docs/GUIA_DE_VALIDACAO.md',
      'docs/specs/001-renderizacao-ascii.md', 'docs/specs/002-opcoes-cli.md', 'docs/specs/002-reabrir-mapa-ascii.md',
      'package.json', 'src/ascii-cli.test.ts', 'src/index.test.ts', 'src/index.ts', 'tsconfig.json',
    ].sort());
    const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
    assert.equal(hash(first.path), hash(second.path));
    console.log(`Archive: ${first.made.filename} | ${first.made.size} bytes | SHA-256 ${hash(first.path)}`);

    const consumer = join(scratch, 'consumer');
    mkdirSync(consumer);
    writeFileSync(join(consumer, 'package.json'), JSON.stringify({ name: 'package-consumer', version: '1.0.0', private: true }));
    run(npm, ['install', '--offline', '--ignore-scripts', '--omit=dev', '--no-package-lock', first.path], consumer);

    // Exercise the actual installed entry-point from a separate TS project.
    writeFileSync(join(consumer, 'consumer.ts'), `
import { GridBoard, Point } from 'puzzle-adventure-ts';
const board = new GridBoard(3, 3);
const start: Point = { x: 0, y: 0 };
board.setObstacle(1, 1);
if (board.reachableArea(start) !== 8) throw Error('Wrong area');
if (board.findPath(start, { x: 2, y: 2 })?.length !== 5) throw Error('Wrong path');
console.log(board.renderAscii(start, { x: 2, y: 2 }));
`);
    run(join(root, 'node_modules/typescript/bin/tsc'), [
      '--strict', '--target', 'ES2022', '--module', 'CommonJS', 'consumer.ts',
    ], consumer);
    assert.equal(run(join(consumer, 'consumer.js'), [], consumer), 'S**\n.#*\n..G\n');

    const installed = join(consumer, 'node_modules/puzzle-adventure-ts');
    const map = join(consumer, 'map.txt');
    writeFileSync(map, 'S.G');
    const cli = join(installed, 'dist/index.js');
    assert.match(run(cli, ['--help'], consumer), /--check map.txt/);
    assert.deepEqual(JSON.parse(run(cli, ['--check', map], consumer)), { reachable: true, moves: 2 });
    assert.equal(run(cli, ['--ascii', map], consumer), 'S*G\n');
    assert.equal(readFileSync(map, 'utf8'), 'S.G');
    if (process.platform !== 'win32') {
      assert.equal(execFileSync(join(consumer, 'node_modules/.bin/puzzle-adventure'), ['--area', map],
        { cwd: consumer, encoding: 'utf8', timeout: 5000 }), '{"reachableCells":3}\n');
    }
    const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
    assert.equal(manifest.private, true);
    assert.equal(manifest.dependencies, undefined);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
