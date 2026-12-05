// 이 파일은 jikeho.com 게임들이 같은 내용으로 복사해 쓴다. 고칠 때는 모든 게임에 똑같이 반영한다.
(function (root) {
  const START = 50, DAILY = 20, MATCH_WIN = 10;
  const KST_MS = 9 * 3600 * 1000;

  const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const pick = (table, key, what) => {
    if (!Object.prototype.hasOwnProperty.call(table, key)) throw new Error('unknown ' + what + ': ' + key);
    return table[key];
  };

  const REWARDS = {
    sudoku: d => pick({ easy: 5, medium: 10, hard: 20 }, d.difficulty, 'difficulty'),
    nonogram: d => pick({ s5: 3, s10: 10, s15: 20 }, d.size, 'size'),
    gaterun: d => Math.min(60, 2 * count(d.stagesCleared)),
    apple: d => Math.min(15, Math.floor(count(d.score) / 20)),
  };

  const PRICES = {
    sudoku: { hint: () => 15, mistake: () => 20 },
    nonogram: { hint: d => (d.size === 's5' ? 8 : 15), mistake: () => 20 },
    gaterun: { continue: () => 30 },
    apple: { time: () => 15 },
  };

  const reward = (game, detail = {}) => pick(REWARDS, game, 'game')(detail);
  const price = (game, item, detail = {}) => pick(pick(PRICES, game, 'game'), item, 'item')(detail);

  const kstDay = nowMs => new Date(nowMs + KST_MS).toISOString().slice(0, 10);
  const dailyDue = (lastDaily, nowMs) => lastDaily !== kstDay(nowMs);

  function normalize(w) {
    const p = w || {};
    return { coins: count(p.coins), earned: count(p.earned), spent: count(p.spent), lastDaily: typeof p.lastDaily === 'string' ? p.lastDaily : null };
  }

  function checkAmount(amount) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error('bad amount: ' + amount);
  }

  function applyEarn(wallet, amount) {
    checkAmount(amount);
    const w = normalize(wallet);
    return { ...w, coins: w.coins + amount, earned: w.earned + amount };
  }

  function applySpend(wallet, amount) {
    checkAmount(amount);
    const w = normalize(wallet);
    if (w.coins < amount) return null;
    return { ...w, coins: w.coins - amount, spent: w.spent + amount };
  }

  function claimDaily(wallet, nowMs) {
    if (!dailyDue(wallet && wallet.lastDaily, nowMs)) return { wallet, granted: 0 };
    return { wallet: { ...applyEarn(wallet, DAILY), lastDaily: kstDay(nowMs) }, granted: DAILY };
  }

  const newWallet = () => ({ coins: START, earned: START, spent: 0, lastDaily: null });

  const api = { START, DAILY, MATCH_WIN, reward, price, kstDay, dailyDue, normalize, applyEarn, applySpend, claimDaily, newWallet };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CoinRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
