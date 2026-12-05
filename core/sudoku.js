(function (root) {
  const GIVENS = { easy: [38, 40], medium: [30, 32], hard: [25, 27] };
  const ALL = 0x1ff;
  const boxOf = i => 3 * Math.floor(i / 27) + Math.floor((i % 9) / 3);
  const BOX = Array.from({ length: 81 }, (_, i) => boxOf(i));
  const bitCount = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

  function newState(puzzle) {
    const s = { g: new Int8Array(81), row: new Int16Array(9), col: new Int16Array(9), box: new Int16Array(9) };
    for (let i = 0; i < 81; i++) {
      const v = +puzzle[i];
      if (v) place(s, i, v);
    }
    return s;
  }
  function place(s, i, v) {
    const b = 1 << (v - 1);
    s.g[i] = v; s.row[(i / 9) | 0] |= b; s.col[i % 9] |= b; s.box[BOX[i]] |= b;
  }
  function unplace(s, i) {
    const b = ~(1 << (s.g[i] - 1));
    s.g[i] = 0; s.row[(i / 9) | 0] &= b; s.col[i % 9] &= b; s.box[BOX[i]] &= b;
  }
  const candidates = (s, i) => ALL & ~(s.row[(i / 9) | 0] | s.col[i % 9] | s.box[BOX[i]]);

  function hasConflict(puzzle) {
    const s = { row: new Int16Array(9), col: new Int16Array(9), box: new Int16Array(9) };
    for (let i = 0; i < 81; i++) {
      const v = +puzzle[i];
      if (!v) continue;
      const b = 1 << (v - 1), r = (i / 9) | 0;
      if ((s.row[r] | s.col[i % 9] | s.box[BOX[i]]) & b) return true;
      s.row[r] |= b; s.col[i % 9] |= b; s.box[BOX[i]] |= b;
    }
    return false;
  }

  // 후보가 가장 적은 칸부터 되추적; rng가 있으면 숫자 시도 순서를 섞는다.
  function search(s, limit, rng, onSolution) {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (s.g[i]) continue;
      const m = candidates(s, i), n = bitCount(m);
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { onSolution(s); return 1; }
    if (bestN === 0) return 0;
    const digits = [];
    for (let v = 1; v <= 9; v++) if (bestMask & (1 << (v - 1))) digits.push(v);
    if (rng) shuffle(digits, rng);
    let found = 0;
    for (const v of digits) {
      place(s, best, v);
      found += search(s, limit - found, rng, onSolution);
      unplace(s, best);
      if (found >= limit) break;
    }
    return found;
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function countSolutions(puzzle, limit = 2) {
    if (puzzle.length !== 81 || hasConflict(puzzle)) return 0;
    return search(newState(puzzle), limit, null, () => {});
  }

  function solvableBySingles(puzzle) {
    if (hasConflict(puzzle)) return false;
    const s = newState(puzzle);
    const units = [];
    for (let k = 0; k < 9; k++) {
      units.push(Array.from({ length: 9 }, (_, j) => k * 9 + j));
      units.push(Array.from({ length: 9 }, (_, j) => j * 9 + k));
      units.push(Array.from({ length: 81 }, (_, i) => i).filter(i => BOX[i] === k));
    }
    for (let progress = true; progress;) {
      progress = false;
      for (let i = 0; i < 81; i++) {
        if (s.g[i]) continue;
        const m = candidates(s, i);
        if (m && !(m & (m - 1))) { place(s, i, 32 - Math.clz32(m)); progress = true; }
      }
      for (const unit of units) {
        for (let v = 1; v <= 9; v++) {
          const b = 1 << (v - 1);
          if (unit.some(i => s.g[i] === v)) continue;
          const spots = unit.filter(i => !s.g[i] && candidates(s, i) & b);
          if (spots.length === 1) { place(s, spots[0], v); progress = true; }
        }
      }
    }
    return s.g.every(v => v);
  }

  function isValidSolution(solution) {
    if (typeof solution !== 'string' || !/^[1-9]{81}$/.test(solution)) return false;
    return !hasConflict(solution);
  }

  function generate(difficulty, rng = Math.random) {
    const [, hi] = GIVENS[difficulty];
    for (;;) {
      let solution;
      search(newState('0'.repeat(81)), 1, rng, s => { solution = s.g.join(''); });
      const cells = shuffle(Array.from({ length: 81 }, (_, i) => i), rng);
      const grid = [...solution];
      let givens = 81;
      for (const i of cells) {
        if (givens <= hi) break;
        const kept = grid[i];
        grid[i] = '0';
        const puzzle = grid.join('');
        const ok = countSolutions(puzzle) === 1 && (difficulty !== 'easy' || solvableBySingles(puzzle));
        if (ok) givens--; else grid[i] = kept;
      }
      if (givens <= hi) return { puzzle: grid.join(''), solution };
    }
  }

  const api = { GIVENS, generate, countSolutions, solvableBySingles, isValidSolution };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sudoku = api;
})(typeof window !== 'undefined' ? window : globalThis);
