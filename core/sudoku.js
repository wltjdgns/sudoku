(function (root) {
  const SIZES = [4, 6, 9];
  const LEVELS = [1, 2, 3, 4, 5];
  const LEVEL_LABELS = { 1: '아주 쉬움', 2: '쉬움', 3: '보통', 4: '어려움', 5: '아주 어려움' };
  const BOX_DIMS = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };

  // 9×9 등급 (기법은 쉬운 것부터, 각 단계에서 가능한 가장 쉬운 기법 하나를 쓴다)
  // | 단계 | 조건                                                              |
  // | 1    | naked single만                                                    |
  // | 2    | hidden single 1 ~ HIDDEN_MANY-1 번                                |
  // | 3    | hidden single HIDDEN_MANY 번 이상, 그 위 기법 없음                |
  // | 4    | locked candidates + naked pair 1 ~ ADVANCED_MANY-1 번             |
  // | 5    | locked candidates + naked pair ADVANCED_MANY 번 이상, 또는 hidden pair·naked triple |
  const THRESHOLDS = { HIDDEN_MANY: 10, ADVANCED_MANY: 3 };

  // 4×4·6×6: 수고 점수 = 빈칸 + 2·hidden + 5·(locked + naked pair) + 9·(hidden pair + naked triple).
  // 경계는 생성 과정이 내는 판(빈칸이 절반 이상) 표본의 5분위수.
  // 표본 4000판, 측정: node tests/tools/measure-cuts.cjs 4000
  const CUTS = { 4: [9, 10, 11, 12], 6: [20, 22, 24, 25] };
  const score = (st, empties) => empties + 2 * st.hiddenSingle + 5 * (st.lockedCandidates + st.nakedPair) + 9 * (st.hiddenPair + st.nakedTriple);

  const geoCache = {};
  function geometry(n) {
    if (geoCache[n]) return geoCache[n];
    const [br, bc] = BOX_DIMS[n];
    const N = n * n;
    const row = new Int8Array(N), col = new Int8Array(N), box = new Int8Array(N);
    for (let i = 0; i < N; i++) {
      row[i] = (i / n) | 0; col[i] = i % n;
      box[i] = Math.floor(row[i] / br) * (n / bc) + Math.floor(col[i] / bc);
    }
    const rows = [], cols = [], boxes = [];
    for (let k = 0; k < n; k++) { rows.push([]); cols.push([]); boxes.push([]); }
    for (let i = 0; i < N; i++) { rows[row[i]].push(i); cols[col[i]].push(i); boxes[box[i]].push(i); }
    const peers = [];
    for (let i = 0; i < N; i++) peers.push([...new Set([...rows[row[i]], ...cols[col[i]], ...boxes[box[i]]])].filter(j => j !== i));
    return (geoCache[n] = { n, N, ALL: (1 << n) - 1, row, col, box, rows, cols, boxes, units: [...rows, ...cols, ...boxes], peers });
  }

  const sizeOf = str => ({ 16: 4, 36: 6, 81: 9 })[str.length];
  const bitCount = m => { let k = 0; for (; m; m &= m - 1) k++; return k; };
  const digitOf = m => 32 - Math.clz32(m);

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 되추적 탐색: 비트마스크로 줄·칸·묶음에 놓인 숫자를 기록
  function newState(G, grid) {
    const s = { G, g: new Int8Array(G.N), r: new Int32Array(G.n), c: new Int32Array(G.n), b: new Int32Array(G.n) };
    for (let i = 0; i < G.N; i++) if (grid[i]) place(s, i, grid[i]);
    return s;
  }
  function place(s, i, v) {
    const m = 1 << (v - 1), G = s.G;
    s.g[i] = v; s.r[G.row[i]] |= m; s.c[G.col[i]] |= m; s.b[G.box[i]] |= m;
  }
  function unplace(s, i) {
    const m = ~(1 << (s.g[i] - 1)), G = s.G;
    s.g[i] = 0; s.r[G.row[i]] &= m; s.c[G.col[i]] &= m; s.b[G.box[i]] &= m;
  }
  const free = (s, i) => s.G.ALL & ~(s.r[s.G.row[i]] | s.c[s.G.col[i]] | s.b[s.G.box[i]]);

  function search(s, limit, rng, onSolution) {
    const G = s.G;
    let best = -1, bestMask = 0, bestN = 99;
    for (let i = 0; i < G.N; i++) {
      if (s.g[i]) continue;
      const m = free(s, i), k = bitCount(m);
      if (k < bestN) { best = i; bestMask = m; bestN = k; if (k <= 1) break; }
    }
    if (best < 0) { onSolution(s); return 1; }
    if (bestN === 0) return 0;
    const digits = [];
    for (let v = 1; v <= G.n; v++) if (bestMask & (1 << (v - 1))) digits.push(v);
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

  function parse(str) {
    const n = typeof str === 'string' ? sizeOf(str) : undefined;
    if (!n || !new RegExp('^[0-' + n + ']+$').test(str)) return null;
    return { G: geometry(n), grid: Array.from(str, Number) };
  }

  function hasConflict(G, grid) {
    const s = { r: new Int32Array(G.n), c: new Int32Array(G.n), b: new Int32Array(G.n) };
    for (let i = 0; i < G.N; i++) {
      if (!grid[i]) continue;
      const m = 1 << (grid[i] - 1);
      if ((s.r[G.row[i]] | s.c[G.col[i]] | s.b[G.box[i]]) & m) return true;
      s.r[G.row[i]] |= m; s.c[G.col[i]] |= m; s.b[G.box[i]] |= m;
    }
    return false;
  }

  function countSolutions(puzzle, limit = 2) {
    const p = parse(puzzle);
    if (!p || hasConflict(p.G, p.grid)) return 0;
    return search(newState(p.G, p.grid), limit, null, () => {});
  }

  function isValidSolution(solution) {
    const p = parse(solution);
    return !!p && p.grid.every(v => v > 0) && !hasConflict(p.G, p.grid);
  }

  // 사람이 쓰는 기법으로 풀기. 매 단계 가능한 가장 쉬운 기법을 한 번 쓴다. 못 풀면 null.
  // allow(이름, 지금까지 횟수)가 false인 기법은 쓰지 않는다(시험에서 아래 단계 기법만으로 풀리는지 볼 때).
  function solveLogically(G, grid, allow = () => true) {
    const { N, n, units, peers, row, col, box, rows, cols, boxes } = G;
    const val = new Int8Array(N), cand = new Int32Array(N);
    const steps = { nakedSingle: 0, hiddenSingle: 0, lockedCandidates: 0, nakedPair: 0, hiddenPair: 0, nakedTriple: 0 };
    cand.fill(G.ALL);
    let left = N, broken = false;
    const set = (i, v) => {
      const m = 1 << (v - 1);
      val[i] = v; cand[i] = 0; left--;
      for (const j of peers[i]) if (!val[j] && (cand[j] &= ~m) === 0) broken = true;
    };
    for (let i = 0; i < N; i++) if (grid[i]) {
      if (!(cand[i] & (1 << (grid[i] - 1)))) return null;
      set(i, grid[i]);
    }
    const strip = (cells, m, keep) => {
      let changed = false;
      for (const j of cells) if (!val[j] && !keep(j) && cand[j] & m) { cand[j] &= ~m; changed = true; if (!cand[j]) broken = true; }
      return changed;
    };

    const nakedSingle = () => {
      for (let i = 0; i < N; i++) if (!val[i] && cand[i] && !(cand[i] & (cand[i] - 1))) { set(i, digitOf(cand[i])); return true; }
      return false;
    };
    const hiddenSingle = () => {
      for (const u of units) for (let v = 1; v <= n; v++) {
        const m = 1 << (v - 1);
        let at = -1, k = 0;
        for (const i of u) { if (val[i] === v) { k = 2; break; } if (cand[i] & m) { at = i; k++; } }
        if (k === 1) { set(at, v); return true; }
      }
      return false;
    };
    const lockedCandidates = () => {
      for (let v = 1; v <= n; v++) {
        const m = 1 << (v - 1);
        for (let b = 0; b < n; b++) {
          const at = boxes[b].filter(i => cand[i] & m);
          if (at.length < 2) continue;
          if (at.every(i => row[i] === row[at[0]]) && strip(rows[row[at[0]]], m, j => box[j] === b)) return true;
          if (at.every(i => col[i] === col[at[0]]) && strip(cols[col[at[0]]], m, j => box[j] === b)) return true;
        }
        for (const [lines, of] of [[rows, row], [cols, col]]) for (const line of lines) {
          const at = line.filter(i => cand[i] & m);
          if (at.length < 2 || !at.every(i => box[i] === box[at[0]])) continue;
          if (strip(boxes[box[at[0]]], m, j => of[j] === of[at[0]])) return true;
        }
      }
      return false;
    };
    const nakedPair = () => {
      for (const u of units) {
        const two = u.filter(i => !val[i] && bitCount(cand[i]) === 2);
        for (let a = 0; a < two.length; a++) for (let b = a + 1; b < two.length; b++) {
          const m = cand[two[a]];
          if (m === cand[two[b]] && strip(u, m, j => j === two[a] || j === two[b])) return true;
        }
      }
      return false;
    };
    const hiddenPair = () => {
      for (const u of units) {
        const where = [];
        for (let v = 1; v <= n; v++) where.push(u.filter(i => cand[i] & (1 << (v - 1))));
        for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
          const p = where[a], q = where[b];
          if (p.length !== 2 || q.length !== 2 || p[0] !== q[0] || p[1] !== q[1]) continue;
          const m = (1 << a) | (1 << b);
          if (cand[p[0]] !== m || cand[p[1]] !== m) { cand[p[0]] &= m; cand[p[1]] &= m; return true; }
        }
      }
      return false;
    };
    const nakedTriple = () => {
      for (const u of units) {
        const c = u.filter(i => !val[i] && bitCount(cand[i]) <= 3);
        for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) for (let d = b + 1; d < c.length; d++) {
          const m = cand[c[a]] | cand[c[b]] | cand[c[d]];
          if (bitCount(m) === 3 && strip(u, m, j => j === c[a] || j === c[b] || j === c[d])) return true;
        }
      }
      return false;
    };
    const techniques = [['nakedSingle', nakedSingle], ['hiddenSingle', hiddenSingle], ['lockedCandidates', lockedCandidates],
      ['nakedPair', nakedPair], ['hiddenPair', hiddenPair], ['nakedTriple', nakedTriple]];

    while (left > 0) {
      if (broken) return null;
      const used = techniques.find(([name, apply]) => allow(name, steps) && apply());
      if (!used) return null;
      steps[used[0]]++;
    }
    return broken ? null : { steps, values: val };
  }

  function levelFor(n, st, empties) {
    if (n !== 9) return 1 + CUTS[n].filter(c => score(st, empties) >= c).length;
    const { HIDDEN_MANY, ADVANCED_MANY } = THRESHOLDS;
    const adv = st.lockedCandidates + st.nakedPair;
    if (st.hiddenPair + st.nakedTriple > 0 || adv >= ADVANCED_MANY) return 5;
    if (adv > 0) return 4;
    if (st.hiddenSingle >= HIDDEN_MANY) return 3;
    return st.hiddenSingle > 0 ? 2 : 1;
  }

  function rateGrid(G, grid) {
    const r = solveLogically(G, grid);
    if (!r) return null;
    const empties = grid.filter(v => !v).length;
    return { level: levelFor(G.n, r.steps, empties), steps: r.steps, score: score(r.steps, empties) };
  }

  function rate(size, puzzle) {
    const p = parse(puzzle);
    if (!p || p.G.n !== size || hasConflict(p.G, p.grid)) return null;
    return rateGrid(p.G, p.grid);
  }

  function solvesWithin(size, puzzle, allow) {
    const p = parse(puzzle);
    return !!p && p.G.n === size && !!solveLogically(p.G, p.grid, allow);
  }

  function randomSolution(G, rng) {
    let out;
    search(newState(G, new Int8Array(G.N)), 1, rng, s => { out = Array.from(s.g); });
    return out;
  }

  // 무작위 순서로 칸을 비우며 (사람 기법으로 풀리는 한) 끝까지 판다. 각 단계의 판과 등급을 돌려준다.
  function dig(G, solution, rng, keep) {
    const grid = solution.slice();
    const trail = [];
    for (const i of shuffle(Array.from({ length: G.N }, (_, k) => k), rng)) {
      const v = grid[i];
      grid[i] = 0;
      const r = rateGrid(G, grid);
      if (r && keep(r)) trail.push({ grid: grid.slice(), rating: r });
      else grid[i] = v;
    }
    return trail;
  }

  // 한 번 시도: 성공하면 퍼즐, 아니면 null. 생성 화면이 시도 사이에 쉬어 갈 수 있도록 나눠 둔다.
  function attempt(size, level, rng) {
    const G = geometry(size);
    const solution = randomSolution(G, rng);
    const fits = r => r.level === level;
    let trail;
    if (size !== 9) {
      trail = dig(G, solution, rng, r => r.level <= level).filter(t => fits(t.rating) && 2 * countEmpty(t.grid) >= G.N);
    } else if (level <= 2) {
      const minGivens = level === 1 ? 36 : 30;
      trail = dig(G, solution, rng, r => r.level <= level).filter(t => fits(t.rating) && G.N - countEmpty(t.grid) >= minGivens);
    } else {
      trail = dig(G, solution, rng, r => r.level <= level);
      trail = trail.length && fits(trail[trail.length - 1].rating) ? trail.slice(-1) : [];
    }
    if (!trail.length) return null;
    const pick = size !== 9 ? trail[Math.floor(rng() * trail.length)] : trail[trail.length - 1];
    return { size, level, puzzle: pick.grid.join(''), solution: solution.join('') };
  }
  const countEmpty = grid => grid.reduce((k, v) => k + (v ? 0 : 1), 0);

  function check(size, level) {
    if (!SIZES.includes(size) || !LEVELS.includes(level)) throw new Error('bad size/level: ' + size + '/' + level);
  }

  function generate(size, level, rng = Math.random) {
    check(size, level);
    for (;;) { const p = attempt(size, level, rng); if (p) return p; }
  }

  // 화면이 멈추지 않게 시도마다 한 번씩 쉬어 간다.
  function generateAsync(size, level, rng = Math.random) {
    check(size, level);
    return new Promise(resolve => {
      const step = () => { const p = attempt(size, level, rng); p ? resolve(p) : setTimeout(step, 0); };
      setTimeout(step, 0);
    });
  }

  // 경계 측정용(tests/tools/measure-cuts.cjs): 빈칸이 절반 이상인 생성 과정 판 하나의 수고 점수
  function sampleScore(size, rng = Math.random) {
    const G = geometry(size);
    const trail = dig(G, randomSolution(G, rng), rng, () => true).filter(t => 2 * countEmpty(t.grid) >= G.N);
    return trail[Math.floor(rng() * trail.length)].rating.score;
  }

  const api = { sampleScore, SIZES, LEVELS, LEVEL_LABELS, BOX_DIMS, THRESHOLDS, CUTS, generate, generateAsync, rate, solvesWithin, countSolutions, isValidSolution, sizeOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sudoku = api;
})(typeof window !== 'undefined' ? window : globalThis);
