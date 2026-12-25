#!/usr/bin/env node
import { closeSync, constants, fstatSync, openSync, readSync, statSync } from 'node:fs';

const MAX_GRID_CELLS = 1_000_000;
const MAX_ASCII_CELLS = 10_000;
const DIRECTIONS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export interface Point {
  x: number;
  y: number;
}

export class GridBoard {
  private readonly _width: number;
  private readonly _height: number;
  private readonly grid: Uint8Array;

  public get width(): number {
    return this._width;
  }

  public get height(): number {
    return this._height;
  }

  constructor(width: number, height: number) {
    if (!Number.isSafeInteger(width) || width <= 0) {
      throw new RangeError('Grid width must be a positive safe integer.');
    }
    if (!Number.isSafeInteger(height) || height <= 0) {
      throw new RangeError('Grid height must be a positive safe integer.');
    }
    if (width > Math.floor(MAX_GRID_CELLS / height)) {
      throw new RangeError(`Grid dimensions cannot exceed ${MAX_GRID_CELLS.toLocaleString()} total cells.`);
    }
    this._width = width;
    this._height = height;
    this.grid = new Uint8Array(width * height);
  }

  public setObstacle(x: number, y: number): void {
    if (this.isValid(x, y)) {
      this.grid[y * this.width + x] = 1;
    }
  }

  /** Remove an existing wall to let editors revise their maps. Invalid cells are ignored. */
  public clearObstacle(x: number, y: number): void {
    if (this.isValid(x, y)) {
      this.grid[y * this.width + x] = 0;
    }
  }

  public isObstacle(x: number, y: number): boolean {
    return this.isValid(x, y) && this.grid[y * this.width + x] === 1;
  }

  public isValid(x: number, y: number): boolean {
    return Number.isSafeInteger(x) && Number.isSafeInteger(y)
      && x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  /**
   * Count all walkable cells connected to a start position.
   * Uses an iterative breadth-first search to avoid recursion limits on large grids.
   */
  public reachableArea(start: Point): number {
    if (!this.isValid(start.x, start.y) || this.isObstacle(start.x, start.y)) return 0;
    const startIndex = start.y * this.width + start.x;
    const queue = new Uint32Array(this.grid.length);
    const seen = new Uint8Array(this.grid.length);
    queue[0] = startIndex;
    seen[startIndex] = 1;
    let size = 1;
    for (let index = 0; index < size; index += 1) {
      const point = queue[index];
      const x = point % this.width;
      const y = Math.floor(point / this.width);
      for (const move of DIRECTIONS) {
        const nextX = x + move.x;
        const nextY = y + move.y;
        if (!this.isValid(nextX, nextY)) continue;
        const next = nextY * this.width + nextX;
        if (seen[next] || this.grid[next]) continue;
        seen[next] = 1;
        queue[size++] = next;
      }
    }
    return size;
  }

  /** Draws the shortest route without modifying the board. */
  public renderAscii(start: Point, goal: Point): string {
    if (this.grid.length > MAX_ASCII_CELLS) {
      throw new RangeError('ASCII map is limited to 10000 cells.');
    }
    if (!start || !goal || !this.isValid(start.x, start.y) || !this.isValid(goal.x, goal.y)
      || this.isObstacle(start.x, start.y) || this.isObstacle(goal.x, goal.y)) {
      throw new RangeError('Start and goal must be valid unblocked cells.');
    }

    const cells: string[] = Array.from(this.grid, value => value === 1 ? '#' : '.');
    for (const point of this.findPath(start, goal) ?? []) {
      cells[point.y * this.width + point.x] = '*';
    }
    const startIndex = start.y * this.width + start.x;
    const goalIndex = goal.y * this.width + goal.x;
    cells[startIndex] = 'S';
    cells[goalIndex] = startIndex === goalIndex ? 'B' : 'G';

    const rows: string[] = [];
    for (let offset = 0; offset < cells.length; offset += this.width) {
      rows.push(cells.slice(offset, offset + this.width).join(''));
    }
    return rows.join('\n');
  }

  /** Returns the shortest four-directional path, or null when no route exists. */
  public findPath(start: Point, goal: Point): Point[] | null {
    if (!this.isValid(start.x, start.y) || !this.isValid(goal.x, goal.y)
      || this.isObstacle(start.x, start.y) || this.isObstacle(goal.x, goal.y)) {
      return null;
    }

    const startIndex = start.y * this.width + start.x;
    const goalIndex = goal.y * this.width + goal.x;
    if (startIndex === goalIndex) return [{ x: start.x, y: start.y }];

    // Zero marks an unvisited cell. Parent indexes are encoded as index + 1,
    // avoiding a full-board sentinel fill when the search touches few cells.
    const previous = new Uint32Array(this.grid.length);
    const queue = new Uint32Array(this.grid.length);
    previous[startIndex] = startIndex + 1;
    queue[0] = startIndex;
    let size = 1;
    search: for (let index = 0; index < size; index += 1) {
      const current = queue[index];
      const x = current % this.width;
      const y = Math.floor(current / this.width);

      for (const direction of DIRECTIONS) {
        const nextX = x + direction.x;
        const nextY = y + direction.y;
        if (!this.isValid(nextX, nextY)) continue;

        const next = nextY * this.width + nextX;
        if (this.grid[next] === 0 && previous[next] === 0) {
          previous[next] = current + 1;
          // First discovery in BFS fixes the shortest path and its tie-break.
          if (next === goalIndex) break search;
          queue[size] = next;
          size += 1;
        }
      }
    }

    if (previous[goalIndex] === 0) return null;

    const path: Point[] = [];
    for (let cursor = goalIndex; ; cursor = previous[cursor] - 1) {
      path.push({ x: cursor % this.width, y: Math.floor(cursor / this.width) });
      if (cursor === startIndex) break;
    }
    return path.reverse();
  }
}

const MAX_ASCII_BYTES = 3 * MAX_ASCII_CELLS; // One symbol plus CRLF per cell.

function readAsciiMap(path: string): string {
  const buffer = Buffer.alloc(MAX_ASCII_BYTES + 1);
  let used = 0;
  try {
    if (!statSync(path).isFile()) throw new Error('Not a regular file.');
    // A regular file can be replaced by a FIFO between stat and open.
    // Nonblocking open prevents a wait for a writer; fstat checks the actual FD.
    const input = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      if (!fstatSync(input).isFile()) throw new Error('Not a regular file.');
      while (used < buffer.length) {
        const count = readSync(input, buffer, used, buffer.length - used, null);
        if (count === 0) break;
        used += count;
      }
    } finally {
      closeSync(input);
    }
  } catch {
    throw new Error('Could not read a regular ASCII map file.');
  }
  if (used > MAX_ASCII_BYTES) {
    throw new RangeError('ASCII map file is limited to 30000 bytes.');
  }
  return buffer.toString('latin1', 0, used);
}

function parseAsciiMap(input: string): { board: GridBoard; start: Point; goal: Point } {
  const rows = input.replace(/\r\n/g, '\n').split('\n');
  if (rows.at(-1) === '') rows.pop();
  const width = rows[0]?.length ?? 0;
  if (width === 0 || rows.some(row => row.length !== width)) {
    throw new Error('ASCII map must be a non-empty rectangle.');
  }
  if (width * rows.length > MAX_ASCII_CELLS) {
    throw new RangeError('ASCII map is limited to 10000 cells.');
  }

  const board = new GridBoard(width, rows.length);
  let start: Point | undefined;
  let goal: Point | undefined;
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < width; x += 1) {
      const tile = row[x];
      if (tile === '#') board.setObstacle(x, y);
      else if (tile === 'S' || tile === 'G' || tile === 'B') {
        if ((tile !== 'G' && start) || (tile !== 'S' && goal)) {
          throw new Error('ASCII map needs one S and one G, or one B.');
        }
        if (tile !== 'G') start = { x, y };
        if (tile !== 'S') goal = { x, y };
      } else if (tile !== '.' && tile !== '*') {
        throw new Error('ASCII map contains an invalid symbol.');
      }
    }
  }
  if (!start || !goal) throw new Error('ASCII map needs one S and one G, or one B.');
  return { board, start, goal };
}

export function main(showAscii = false): void {
  const board = new GridBoard(5, 5);
  board.setObstacle(2, 2);
  console.log('🧩 Puzzle Board setup complete. Obstacle at (2,2):', board.isObstacle(2, 2));
  if (showAscii) console.log(board.renderAscii({ x: 0, y: 0 }, { x: 4, y: 4 }));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const usage = 'Usage: node dist/index.js [--ascii [map.txt] | --check map.txt | --area map.txt | --help]';
  if (args.length === 0) {
    main();
  } else if (args.length === 1 && args[0] === '--ascii') {
    main(true);
  } else if (args.length === 2 && ['--ascii', '--check', '--area'].includes(args[0]) && !args[1].startsWith('-')) {
    try {
      const { board, start, goal } = parseAsciiMap(readAsciiMap(args[1]));
      if (args[0] === '--check') {
        const route = board.findPath(start, goal);
        console.log(JSON.stringify({ reachable: route !== null, moves: route === null ? null : route.length - 1 }));
      } else if (args[0] === '--area') {
        console.log(JSON.stringify({ reachableCells: board.reachableArea(start) }));
      } else {
        console.log(board.renderAscii(start, goal));
      }
    } catch (error) {
      console.error('Error:', error instanceof Error ? error.message : 'Invalid ASCII map.');
      process.exitCode = 2;
    }
  } else if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
  } else {
    console.error(usage);
    process.exitCode = 2;
  }
}
