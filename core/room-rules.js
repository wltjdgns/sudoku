(function (root) {
  const DONE = { finished: true, gaveup: true };
  const real = players => Object.entries(players || {}).filter(([, p]) => p && p.displayName);

  function shouldFinishRoom(players, deadlineAt, serverNow) {
    const list = real(players).map(([, p]) => p);
    if (list.length > 0 && list.every(p => DONE[p.status])) return true;
    return deadlineAt != null && serverNow >= deadlineAt;
  }

  function remainingSeconds(deadlineAt, offset, localNow) {
    if (deadlineAt == null) return null;
    return Math.max(0, Math.ceil((deadlineAt - (localNow + offset)) / 1000));
  }

  function rankPlayers(players) {
    const list = real(players).map(([uid, p]) => ({
      uid, displayName: p.displayName, status: p.status, finishTime: p.finishTime ?? null,
      progress: p.progress || 0, mistakes: p.mistakes || 0,
    }));
    const done = p => p.status === 'finished';
    list.sort((a, b) => {
      if (done(a) !== done(b)) return done(a) ? -1 : 1;
      if (done(a)) return a.finishTime - b.finishTime;
      return b.progress - a.progress || a.mistakes - b.mistakes;
    });
    return list.map((p, i) => ({ ...p, rank: i + 1 }));
  }

  const LEGACY_LEVEL = { easy: 2, medium: 3, hard: 4 };
  const { SIZES, SYMBOLS } = typeof module !== 'undefined' && module.exports ? require('./sudoku.js') : root.Sudoku;

  function roomConfig(config) {
    const c = config || {};
    if (LEGACY_LEVEL[c.difficulty]) return { size: 9, difficulty: LEGACY_LEVEL[c.difficulty] };
    if (SIZES.includes(c.size) && [1, 2, 3, 4, 5].includes(c.difficulty)) return { size: c.size, difficulty: c.difficulty };
    return { size: 9, difficulty: 3 };
  }

  function boardOk(b) {
    if (!b || typeof b.puzzle !== 'string' || typeof b.solution !== 'string') return false;
    const size = b.size === undefined ? 9 : b.size;
    if (!SIZES.includes(size)) return false;
    const cells = new RegExp('^[' + SYMBOLS.slice(0, size + 1) + ']{' + size * size + '}$');
    const filled = new RegExp('^[' + SYMBOLS.slice(1, size + 1) + ']{' + size * size + '}$');
    return cells.test(b.puzzle) && filled.test(b.solution);
  }

  const api = { shouldFinishRoom, remainingSeconds, rankPlayers, roomConfig, boardOk };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RoomRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
