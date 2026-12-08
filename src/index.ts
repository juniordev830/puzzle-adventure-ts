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

export function main(showAscii = false): void {
  const board = new GridBoard(5, 5);
  board.setObstacle(2, 2);
  console.log('🧩 Puzzle Board setup complete. Obstacle at (2,2):', board.isObstacle(2, 2));
  if (showAscii) console.log(board.renderAscii({ x: 0, y: 0 }, { x: 4, y: 4 }));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const usage = 'Usage: node dist/index.js [--ascii | --help]';
  if (args.length === 0) {
    main();
  } else if (args.length === 1 && args[0] === '--ascii') {
    main(true);
  } else if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
  } else {
    console.error(usage);
    process.exitCode = 2;
  }
}
