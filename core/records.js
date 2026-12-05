(function (root) {
  function merge(prev, time, mistakes, helped = false) {
    const num = v => (Number.isFinite(v) ? v : 0);
    const p = prev || {};
    const best = Number.isFinite(p.bestTime) ? p.bestTime : null;
    return {
      playCount: num(p.playCount) + 1,
      bestTime: helped ? best : best === null ? time : Math.min(best, time),
      totalTime: num(p.totalTime) + time,
      totalMistakes: num(p.totalMistakes) + mistakes,
    };
  }

  const api = { merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuRecords = api;
})(typeof window !== 'undefined' ? window : globalThis);
