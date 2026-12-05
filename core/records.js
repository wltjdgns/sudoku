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

  const LEGACY = { easy: '9-2', medium: '9-3', hard: '9-4' };
  const key = (size, level) => size + '-' + level;

  function combine(a, b) {
    const num = v => (Number.isFinite(v) ? v : 0);
    const bests = [a.bestTime, b.bestTime].filter(Number.isFinite);
    return {
      playCount: num(a.playCount) + num(b.playCount),
      bestTime: bests.length ? Math.min(...bests) : null,
      totalTime: num(a.totalTime) + num(b.totalTime),
      totalMistakes: num(a.totalMistakes) + num(b.totalMistakes),
    };
  }

  // 예전 난이도 키(easy/medium/hard)를 9×9 단계 키로 옮긴다. legacy: 지워야 할 예전 키
  function migrate(records) {
    const out = { ...(records || {}) }, legacy = [];
    for (const [old, next] of Object.entries(LEGACY)) {
      if (!(old in out)) continue;
      if (out[old]) out[next] = out[next] ? combine(out[next], out[old]) : out[old];
      delete out[old];
      legacy.push(old);
    }
    return { records: out, legacy };
  }

  const api = { merge, key, migrate, LEGACY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SudokuRecords = api;
})(typeof window !== 'undefined' ? window : globalThis);
