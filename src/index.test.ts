import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { GridBoard } from './index';

describe('Puzzle Grid Board Tests', () => {
  test('should create valid grid and register obstacles', () => {
    const board = new GridBoard(10, 10);
    assert.equal(board.isValid(5, 5), true);
    assert.equal(board.isObstacle(2, 3), false);

    board.setObstacle(2, 3);
    assert.equal(board.isObstacle(2, 3), true);
  });
});


describe('GridBoard input validation', () => {
  for (const [width, height] of [[0, 5], [5, 0], [-1, 5], [5, -1], [1.5, 5], [5, 2.5]]) {
    test(`rejects invalid dimensions ${width} x ${height}`, () => {
      assert.throws(() => new GridBoard(width, height), RangeError);
    });
  }

  test('rejects fractional coordinates instead of creating non-cell array properties', () => {
    const board = new GridBoard(3, 3);
    assert.equal(board.isValid(1.5, 1), false);
    board.setObstacle(1.5, 1);
    assert.equal(board.isObstacle(1.5, 1), false);
  });
});

  test('rejects grids whose total cell count exceeds the allocation limit', () => {
    assert.throws(() => new GridBoard(1_000_001, 1), RangeError);
    assert.throws(() => new GridBoard(1000, 1001), RangeError);
  });


describe('GridBoard pathfinding', () => {
  test('finds a shortest path without crossing obstacles', () => {
    const board = new GridBoard(3, 3);
    board.setObstacle(1, 1);
    const path = board.findPath({ x: 0, y: 0 }, { x: 2, y: 2 });

    assert.notEqual(path, null);
    assert.equal((path)?.length, 5);
    assert.equal(path?.some(point => point.x === 1 && point.y === 1), false);
  });

  test('returns null when start or goal is blocked', () => {
    const board = new GridBoard(2, 2);
    board.setObstacle(0, 0);
    assert.equal(board.findPath({ x: 0, y: 0 }, { x: 1, y: 1 }), null);
  });
});

describe('GridBoard dimension immutability', () => {
  test('does not allow callers to mutate dimensions after allocation', () => {
    const board = new GridBoard(3, 2);

    assert.throws(() => {
      (board as any).width = 100;
    }, TypeError);
    assert.throws(() => {
      (board as any).height = 100;
    }, TypeError);

    assert.equal(board.width, 3);
    assert.equal(board.height, 2);
    assert.equal(board.isValid(2, 1), true);
    assert.equal(board.isValid(3, 1), false);
  });
});

describe('Editable maps and reachability', () => {
  test('recomputes connected area after removing a wall', () => {
    const board = new GridBoard(3, 3);
    board.setObstacle(1, 0);
    board.setObstacle(1, 1);
    board.setObstacle(1, 2);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 3);
    assert.equal(board.findPath({ x: 0, y: 0 }, { x: 2, y: 0 }), null);
    board.clearObstacle(1, 1);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 7);
    assert.notEqual(board.findPath({ x: 0, y: 0 }, { x: 2, y: 0 }), null);
  });

  test('returns zero for blocked or invalid start', () => {
    const board = new GridBoard(2, 2);
    board.setObstacle(0, 0);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 0);
    assert.equal(board.reachableArea({ x: -1, y: 0 }), 0);
    assert.equal(board.reachableArea({ x: 0.5, y: 0 }), 0);
    board.clearObstacle(-1, 0);
    assert.equal(board.isObstacle(0, 0), true);
  });

  test('handles long corridors without recursive stack overflow', () => {
    const board = new GridBoard(1, 5000);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 5000);
  });

  test('counts the largest board and preserves distinct regions across a wall', () => {
    const board = new GridBoard(1000, 1000);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 1_000_000);
    for (let y = 0; y < 1000; y++) board.setObstacle(500, y);
    assert.equal(board.reachableArea({ x: 0, y: 0 }), 500_000);
    assert.equal(board.reachableArea({ x: 999, y: 999 }), 499_000);
  });
});

describe('GridBoard paths on wide and tall maps', () => {
  test('does not treat cells across a row boundary as neighbors', () => {
    const board = new GridBoard(2, 2);
    board.setObstacle(0, 0);
    board.setObstacle(1, 1);
    assert.equal(board.findPath({ x: 1, y: 0 }, { x: 0, y: 1 }), null);
  });

  test('returns a single point when the start is the goal', () => {
    const board = new GridBoard(1, 1);
    assert.deepEqual(board.findPath({ x: 0, y: 0 }, { x: 0, y: 0 }), [{ x: 0, y: 0 }]);
  });

  test('finds an ordered path in a tall corridor', () => {
    const board = new GridBoard(1, 50_000);
    const path = board.findPath({ x: 0, y: 49_999 }, { x: 0, y: 0 });
    assert.equal((path)?.length, 50_000);
    assert.deepEqual(path?.[0], { x: 0, y: 49_999 });
    assert.deepEqual(path?.[49_999], { x: 0, y: 0 });
  });
});

describe('GridBoard deterministic shortest paths', () => {
  test('preserves right-before-down ties on an open map', () => {
    const board = new GridBoard(4, 4);
    assert.deepEqual(board.findPath({ x: 0, y: 0 }, { x: 2, y: 2 }), [
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 },
    ]);
  });

  test('reconstructs a path through the first cell when neither endpoint is there', () => {
    const board = new GridBoard(2, 2);
    board.setObstacle(1, 1);
    assert.deepEqual(board.findPath({ x: 1, y: 0 }, { x: 0, y: 1 }), [
      { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 },
    ]);
  });

  test('returns adjacent cells on the largest map without crossing a wall', () => {
    const board = new GridBoard(1000, 1000);
    const start = { x: 997, y: 998 };
    const goal = { x: 998, y: 998 };
    assert.deepEqual(board.findPath(start, goal), [start, goal]);
    board.setObstacle(goal.x, goal.y);
    assert.equal(board.findPath(start, goal), null);
  });
});

describe('GridBoard text preview', () => {
  test('draws the deterministic shortest route without changing the walls', () => {
    const board = new GridBoard(3, 3);
    board.setObstacle(1, 1);
    assert.equal(board.renderAscii({ x: 0, y: 0 }, { x: 2, y: 2 }), 'S**\n.#*\n..G');
    assert.equal(board.isObstacle(1, 1), true);
    assert.equal(board.findPath({ x: 0, y: 0 }, { x: 2, y: 2 })?.length, 5);
  });

  test('distinguishes unreachable goals and shared endpoints', () => {
    const board = new GridBoard(3, 1);
    board.setObstacle(1, 0);
    assert.equal(board.renderAscii({ x: 0, y: 0 }, { x: 2, y: 0 }), 'S#G');
    assert.equal(board.renderAscii({ x: 0, y: 0 }, { x: 0, y: 0 }), 'B#.');
  });

  test('rejects invalid endpoints and enforces the exact display limit', () => {
    const board = new GridBoard(100, 100);
    const start = { x: 0, y: 0 };
    const goal = { x: 99, y: 99 };
    assert.equal(board.renderAscii(start, goal).split('\n').length, 100);
    assert.throws(() => new GridBoard(101, 100).renderAscii(start, goal), RangeError);
    assert.throws(() => board.renderAscii({ x: -1, y: 0 }, goal), RangeError);
    board.setObstacle(goal.x, goal.y);
    assert.throws(() => board.renderAscii(start, goal), RangeError);
  });
});

describe('Terminal demo', () => {
  test('prints the ASCII route only when requested', () => {
    const script = join(__dirname, 'index.js');
    const run = (...args: string[]) =>
      execFileSync(process.execPath, [script, ...args], { encoding: 'utf8' }).trimEnd();

    const setup = '🧩 Puzzle Board setup complete. Obstacle at (2,2): true';
    assert.equal(run(), setup);
    assert.equal(run('--ascii'), [
      setup, 'S****', '....*', '..#.*', '....*', '....G',
    ].join('\n'));
  });
});

test('terminal help and invalid arguments do not run the demo', () => {
  const script = join(__dirname, 'index.js');
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  const usage = 'Usage: node dist/index.js [--ascii [map.txt] | --check map.txt | --area map.txt | --help]';

  const help = run('--help');
  assert.equal(help.status, 0);
  assert.equal(help.stdout.trim(), usage);
  assert.equal(help.stderr, '');

  for (const args of [['--acii'], ['map.txt'], ['--ascii', '--acii'], ['--ascii', '--ascii']]) {
    const result = run(...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.equal(result.stdout, '');
    assert.equal(result.stderr.trim(), usage);
  }
});


test('all 64 wall layouts on a 2x3 board agree with an independent shortest-distance oracle', () => {
  const width = 2;
  const height = 3;
  const count = width * height;
  const point = (i: number) => ({ x: i % width, y: Math.floor(i / width) });
  for (let mask = 0; mask < 1 << count; mask++) {
    const board = new GridBoard(width, height);
    const blocked = (i: number) => Boolean(mask & (1 << i));
    for (let i = 0; i < count; i++) {
      const { x, y } = point(i);
      if (blocked(i)) board.setObstacle(x, y);
    }
    // Floyd-Warshall is independent of the queue and predecessor reconstruction.
    const distances = Array.from({ length: count }, (_, i) =>
      Array.from({ length: count }, (_, j) => {
        if (blocked(i) || blocked(j)) return Infinity;
        if (i === j) return 0;
        const a = point(i);
        const b = point(j);
        return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1 ? 1 : Infinity;
      }));
    for (let k = 0; k < count; k++) {
      for (let i = 0; i < count; i++) {
        for (let j = 0; j < count; j++) {
          distances[i][j] = Math.min(distances[i][j], distances[i][k] + distances[k][j]);
        }
      }
    }
    for (let i = 0; i < count; i++) {
      assert.equal(board.reachableArea(point(i)), distances[i].filter(Number.isFinite).length, `mask ${mask}, start ${i}`);
      for (let j = 0; j < count; j++) {
        const path = board.findPath(point(i), point(j));
        const expected = distances[i][j];
        if (!Number.isFinite(expected)) {
          assert.equal(path, null);
        } else {
          assert.ok(path);
          assert.equal(path.length, expected + 1);
          assert.deepEqual(path[0], point(i));
          assert.deepEqual(path.at(-1), point(j));
          assert.equal(path.some(p => board.isObstacle(p.x, p.y)), false);
          for (let k = 1; k < path.length; k++) {
            assert.equal(Math.abs(path[k].x - path[k - 1].x) + Math.abs(path[k].y - path[k - 1].y), 1);
          }
        }
      }
    }
  }
});
