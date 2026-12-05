(function (root) {
  function merge(prev, time, mistakes) {
    const num = v => (Number.isFinite(v) ? v : 0);
    const p = prev || {};
    return {
      playCount: num(p.playCount) + 1,
      bestTime: Number.isFinite(p.bestTime) ? Math.min(p.bestTime, time) : time,
      totalTime: num(p.totalTime) + time,
      totalMistakes: num(p.totalMistakes) + mistakes,
    };
  }

  const api = { merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuRecords = api;
})(typeof window !== 'undefined' ? window : globalThis);
