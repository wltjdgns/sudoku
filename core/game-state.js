(function (root) {
  const LOCK_MS = 5000;

  const SOLO_RULES = { lockMs: 0, maxMistakes: 3 };
  const MATCH_RULES = { lockMs: LOCK_MS, maxMistakes: null };

  const Sudoku = typeof module !== 'undefined' && module.exports ? require('./sudoku.js') : root.Sudoku;
  const BOX = Sudoku.BOX_DIMS;

  function create(puzzle, solution, startedAt, rules = MATCH_RULES) {
    const size = Math.round(Math.sqrt(puzzle.length));
    if (!BOX[size] || size * size !== puzzle.length || solution.length !== puzzle.length) throw new Error('bad board');
    return {
      size, puzzle, solution, answer: Array.from(solution, Sudoku.toValue),
      values: Array.from(puzzle, Sudoku.toValue),
      notes: new Array(puzzle.length).fill(0),
      wrong: new Array(puzzle.length).fill(false),
      mistakes: 0, lockedUntil: 0, history: [],
      startedAt, finishedAt: null, failedAt: null, rules, helped: false,
    };
  }

  const isLocked = (s, now) => now < s.lockedUntil;
  const lockRemainingMs = (s, now) => Math.max(0, s.lockedUntil - now);
  const isFixed = (s, i) => s.puzzle[i] !== '0' || s.values[i] === s.answer[i];
  const isComplete = s => s.values.every((v, i) => v === s.answer[i]);
  const isFailed = s => s.failedAt !== null;
  const blocked = (s, now) => s.finishedAt !== null || isFailed(s) || isLocked(s, now);

  function progress(s) {
    let total = 0, correct = 0;
    for (let i = 0; i < s.values.length; i++) {
      if (s.puzzle[i] !== '0') continue;
      total++;
      if (s.values[i] === s.answer[i]) correct++;
    }
    return total === 0 ? 100 : Math.floor((100 * correct) / total);
  }

  function remainingCount(s, digit) {
    let placed = 0;
    for (let i = 0; i < s.values.length; i++) if (s.values[i] === digit && s.answer[i] === digit) placed++;
    return s.size - placed;
  }

  const elapsedSeconds = (s, now) => Math.max(0, Math.floor(((s.finishedAt ?? s.failedAt ?? now) - s.startedAt) / 1000));

  const snapshot = s => ({ values: s.values, notes: s.notes, wrong: s.wrong });

  function withChange(s, values, notes, wrong, extra) {
    return { ...s, ...extra, values, notes, wrong, history: [...s.history, snapshot(s)] };
  }

  function isPeer(n, a, b) {
    const [br, bc] = BOX[n];
    const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
    return ra === rb || ca === cb || (Math.floor(ra / br) === Math.floor(rb / br) && Math.floor(ca / bc) === Math.floor(cb / bc));
  }

  function applyInput(s, idx, digit, { memo, now }) {
    if (blocked(s, now) || isFixed(s, idx)) return s;
    const values = s.values.slice(), notes = s.notes.slice(), wrong = s.wrong.slice();
    const bit = 1 << digit;

    if (memo) {
      values[idx] = 0;
      wrong[idx] = false;
      notes[idx] ^= bit;
      return withChange(s, values, notes, wrong, {});
    }

    values[idx] = digit;
    if (digit !== s.answer[idx]) {
      wrong[idx] = true;
      const mistakes = s.mistakes + 1;
      const { lockMs, maxMistakes } = s.rules;
      const extra = { mistakes, lockedUntil: lockMs > 0 ? now + lockMs : s.lockedUntil };
      if (maxMistakes !== null && mistakes >= maxMistakes) extra.failedAt = now;
      if (s.wrong[idx] && s.values[idx] === digit) return { ...s, ...extra };
      return withChange(s, values, notes, wrong, extra);
    }

    return placeCorrect(s, idx, values, notes, wrong, now, {});
  }

  function placeCorrect(s, idx, values, notes, wrong, now, extra) {
    const digit = s.answer[idx];
    values[idx] = digit;
    wrong[idx] = false;
    notes[idx] = 0;
    for (let i = 0; i < notes.length; i++) if (isPeer(s.size, idx, i)) notes[i] &= ~(1 << digit);
    const next = withChange(s, values, notes, wrong, extra);
    return isComplete(next) ? { ...next, finishedAt: now } : next;
  }

  function revealCell(s, idx, now) {
    if (blocked(s, now) || isFixed(s, idx)) return s;
    const next = placeCorrect(s, idx, s.values.slice(), s.notes.slice(), s.wrong.slice(), now, { helped: true });
    const keep = (arr, v) => { const a = arr.slice(); a[idx] = v; return a; };
    const history = s.history.map(h => ({ values: keep(h.values, next.values[idx]), notes: keep(h.notes, 0), wrong: keep(h.wrong, false) }));
    return { ...next, history };
  }

  function forgiveMistake(s) {
    if (s.finishedAt !== null || isFailed(s) || s.mistakes === 0) return s;
    return { ...s, mistakes: s.mistakes - 1, helped: true };
  }

  function erase(s, idx, now) {
    if (blocked(s, now) || isFixed(s, idx)) return s;
    if (s.values[idx] === 0 && s.notes[idx] === 0) return s;
    const values = s.values.slice(), notes = s.notes.slice(), wrong = s.wrong.slice();
    values[idx] = 0; notes[idx] = 0; wrong[idx] = false;
    return withChange(s, values, notes, wrong, {});
  }

  function undo(s, now) {
    if (blocked(s, now) || s.history.length === 0) return s;
    const last = s.history[s.history.length - 1];
    return { ...s, ...last, history: s.history.slice(0, -1) };
  }

  const api = { BOX, LOCK_MS, SOLO_RULES, MATCH_RULES, isFailed, create, applyInput, erase, undo, revealCell, forgiveMistake, isLocked, lockRemainingMs, progress, isComplete, remainingCount, elapsedSeconds };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
