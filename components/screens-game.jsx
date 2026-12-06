const GS_formatClock = sec => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
const GS_isTyping = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
const GS_ARROWS = { ArrowUp: true, ArrowDown: true, ArrowLeft: true, ArrowRight: true };
const GS_MAX_CELL = 88;

function GS_moveSelection(n, sel, key) {
  if (sel == null) return Math.floor(n / 2) * (n + 1);
  const r = Math.floor(sel / n), c = sel % n;
  if (key === 'ArrowUp') return r > 0 ? sel - n : sel;
  if (key === 'ArrowDown') return r < n - 1 ? sel + n : sel;
  if (key === 'ArrowLeft') return c > 0 ? sel - 1 : sel;
  return c < n - 1 ? sel + 1 : sel;
}

const GS_smallButton = {
  minHeight: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 14, cursor: 'pointer',
  touchAction: 'manipulation', userSelect: 'none',
};

const GS_DONE = { finished: true, gaveup: true };
const GS_savedMatches = new Set();
const GS_ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };

function GS_Opponents({ players, userId, layout }) {
  const list = Object.entries(players || {}).filter(([uid, p]) => uid !== userId && p.displayName).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  if (list.length === 0) return null;
  const row = layout === 'row';
  return (
    <div data-opponents style={row
      ? { display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0 }
      : { display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', flex: '0 1 auto', minHeight: 46 }}>
      {list.map(([uid, p]) => {
        const done = p.status === 'finished';
        const label = done ? '완료' : p.status === 'gaveup' ? '그만둠' : `${p.progress || 0}%`;
        return (
          <div key={uid} data-opponent style={{ flex: row ? '0 0 116px' : 'none', minWidth: 0, boxSizing: 'border-box', padding: '4px 8px', borderRadius: 10, border: '1px solid var(--hairline)', background: 'var(--paper-warm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, lineHeight: '16px' }}>
              <span style={{ ...GS_ellipsis, fontWeight: 600, color: 'var(--ink)' }}>{p.displayName}</span>
              <span style={{ flexShrink: 0, color: 'var(--ink-mute)', fontVariantNumeric: 'tabular-nums' }}>실수 {p.mistakes || 0}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--paper-dark)', overflow: 'hidden' }}>
                <div style={{ width: `${done ? 100 : p.progress || 0}%`, height: '100%', background: done ? 'var(--accent)' : 'var(--mark-light)' }} />
              </div>
              <span style={{ flexShrink: 0, fontSize: 12, lineHeight: '16px', fontWeight: 700, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>{label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function GameScreen({ size: soloSize = 9, level: soloLevel = 3, multi = null, onFinish, onQuit, breakpoint }) {
  const [game, setGame] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [memo, setMemo] = React.useState(false);
  const [now, setNow] = React.useState(Date.now());
  const [pausedAt, setPausedAt] = React.useState(null);
  const [boardSize, setBoardSize] = React.useState(0);
  const boardAreaRef = React.useRef(null);
  const { isMobile, isShortScreen, isLandscape: horizontal, isWide } = breakpoint;
  const finishedRef = React.useRef(false);
  const gameRef = React.useRef(null);
  gameRef.current = game;
  const mountedRef = React.useRef(true);
  React.useEffect(() => () => { mountedRef.current = false; }, []);
  const room = multi && multi.room;
  const badBoard = !!multi && !RoomRules.boardOk(room.boardData);
  const matchConfig = multi && RoomRules.roomConfig(room.config);
  const size = !multi ? soloSize : badBoard ? matchConfig.size : room.boardData.size || 9;
  const level = multi ? matchConfig.difficulty : soloLevel;
  const userId = multi && multi.userId;
  const chat = (multi && multi.chat) || [];
  const lastChatId = chat.length ? chat[chat.length - 1].id : null;
  const chatSide = !!multi && horizontal && isWide && !isShortScreen;
  const [chatOpen, setChatOpen] = React.useState(chatSide);
  const [seenChatId, setSeenChatId] = React.useState(lastChatId);
  const [gaveUp, setGaveUp] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const [spending, setSpending] = React.useState(false);
  const spendingRef = React.useRef(false);
  const coins = useCoins();
  const sentRef = React.useRef({ progress: 0, mistakes: 0 });
  const prevPlayersRef = React.useRef(room ? room.players : null);

  React.useEffect(() => {
    if (multi) {
      if (!badBoard) setGame(SudokuGame.create(room.boardData.puzzle, room.boardData.solution, room.startTime - window.getServerTimeOffset(), SudokuGame.MATCH_RULES));
      return;
    }
    let alive = true;
    Sudoku.generateAsync(size, level).then(({ puzzle, solution }) => {
      if (alive) setGame(SudokuGame.create(puzzle, solution, Date.now(), SudokuGame.SOLO_RULES));
    });
    return () => { alive = false; };
  }, [size, level]);

  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  React.useEffect(() => {
    if (window.__sudokuHarness) window.__state = game;
    if (!game || (game.finishedAt === null && !SudokuGame.isFailed(game)) || finishedRef.current) return;
    finishedRef.current = true;
    if (SudokuGame.isFailed(game)) {
      onFinish && onFinish({ time: SudokuGame.elapsedSeconds(game, game.failedAt), mistakes: game.mistakes, size, level, failed: true, helped: game.helped });
      return;
    }
    if (multi) {
      const finishTime = Math.floor((game.finishedAt + window.getServerTimeOffset() - room.startTime) / 1000);
      window.finishMultiPlayer(multi.roomId, userId, finishTime).catch(e => console.error('finish failed:', e));
      const key = multi.roomId + ':' + room.startTime;
      if (!GS_savedMatches.has(key)) {
        GS_savedMatches.add(key);
        window.saveSudokuRecord({ size, level }, finishTime, game.mistakes);
      }
      grantCoins(key, '완료', earnCoins(CoinRules.reward('sudoku', { size, difficulty: level }), 'sudoku-match-clear'));
      grantCoins(key, '오늘의 첫 판', claimDailyCoins);
      return;
    }
    onFinish && onFinish({ time: SudokuGame.elapsedSeconds(game, game.finishedAt), mistakes: game.mistakes, size, level, helped: game.helped });
  }, [game]);

  React.useEffect(() => {
    const el = boardAreaRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setBoardSize(Math.max(0, Math.floor(Math.min(r.width, r.height, size * GS_MAX_CELL))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [game !== null, horizontal]);

  React.useEffect(() => {
    if (!multi || !game || game.finishedAt !== null) return;
    const progress = SudokuGame.progress(game);
    if (progress === sentRef.current.progress && game.mistakes === sentRef.current.mistakes) return;
    sentRef.current = { progress, mistakes: game.mistakes };
    window.updateMultiProgress(multi.roomId, userId, progress, game.mistakes).catch(e => console.error('progress failed:', e));
  }, [game]);

  React.useEffect(() => {
    if (!multi) return;
    const check = () => {
      if (room.status === 'playing' && RoomRules.shouldFinishRoom(room.players, room.deadlineAt, Date.now() + window.getServerTimeOffset())) {
        window.finishRoom(multi.roomId).catch(() => {});
      }
    };
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  }, [room]);

  React.useEffect(() => {
    if (!multi) return;
    const prev = prevPlayersRef.current || {};
    const names = Object.entries(room.players || {})
      .filter(([uid, p]) => uid !== userId && p.status === 'finished' && (!prev[uid] || prev[uid].status !== 'finished'))
      .map(([, p]) => p.displayName);
    prevPlayersRef.current = room.players;
    if (names.length) setToast(names.join(', ') + ' 완료');
  }, [room]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const chatShown = !!multi && chatOpen;
  React.useEffect(() => { if (chatShown) setSeenChatId(lastChatId); }, [chatShown, lastChatId]);

  const myStatus = multi && room.players && room.players[userId] ? room.players[userId].status : null;
  const watching = !!multi && (GS_DONE[myStatus] || gaveUp || (game !== null && game.finishedAt !== null));
  const chatCoversBoard = chatShown && !chatSide;
  const active = game !== null && pausedAt === null && !watching && !chatCoversBoard && !spending;
  const act = fn => { if (active) setGame(s => fn(s, Date.now())); };
  const inputDigit = d => { if (selected != null) act((s, t) => SudokuGame.applyInput(s, selected, d, { memo, now: t })); };
  const eraseCell = () => { if (selected != null) act((s, t) => SudokuGame.erase(s, selected, t)); };
  const undoStep = () => act((s, t) => SudokuGame.undo(s, t));
  const playing = game !== null && game.finishedAt === null && !SudokuGame.isFailed(game);
  const buyHelp = async (item, apply) => {
    if (!active || !playing || spendingRef.current) return;
    spendingRef.current = true;
    setSpending(true);
    const price = CoinRules.price('sudoku', item);
    try {
      const { value: paid, ok } = await coinStatus(Coins.spend(price, 'sudoku-' + item));
      if (!paid) {
        if (!ok) setToast('코인을 쓰지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const cur = gameRef.current;
      const next = mountedRef.current ? apply(cur, Date.now()) : cur;
      if (next === cur) Coins.earn(price, 'refund');
      else setGame(next);
    } finally {
      spendingRef.current = false;
      setSpending(false);
    }
  };
  const toggleMemo = () => { if (active && !SudokuGame.isLocked(game, Date.now())) setMemo(m => !m); };

  React.useEffect(() => {
    const onKey = e => {
      if (GS_isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const typed = e.key.length === 1 ? Sudoku.toValue(e.key.toUpperCase()) : -1;
      if (typed >= 1) { if (typed <= size) inputDigit(typed); }
      else if (GS_ARROWS[e.key]) { e.preventDefault(); if (active) setSelected(s => GS_moveSelection(size, s, e.key)); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); eraseCell(); }
      else if (e.code === 'KeyN') toggleMemo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pause = () => { if (active) setPausedAt(Date.now()); };
  const resume = () => {
    const d = Date.now() - pausedAt;
    setGame(s => ({ ...s, startedAt: s.startedAt + d, lockedUntil: s.lockedUntil > pausedAt ? s.lockedUntil + d : s.lockedUntil }));
    setPausedAt(null);
  };
  const quit = () => {
    const ask = !multi ? '게임에서 나갈까요? 기록은 저장되지 않습니다.' : watching ? '방에서 나갈까요?' : '방에서 나갈까요? 이번 판 결과에서 빠집니다.';
    if (!window.confirm(ask)) return;
    onQuit && onQuit();
  };
  const giveUp = () => {
    if (!window.confirm('그만두고 순위를 볼까요?')) return;
    setGaveUp(true);
    window.giveUpMulti(multi.roomId, userId).catch(e => console.error('give up failed:', e));
  };

  const compact = isMobile || isShortScreen;
  const pad = compact ? 8 : 16;

  if (!game) {
    return (
      <div data-loading style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)', fontSize: 18, color: 'var(--ink-mute)' }}>
        {badBoard ? '판 정보를 읽지 못했습니다.' : `${comboLabel(size, level)} 퍼즐 만드는 중`}
        <div style={{ width: 200 }}><PrimaryButton variant="ghost" onClick={() => onQuit && onQuit()}>나가기</PrimaryButton></div>
      </div>
    );
  }

  const elapsed = SudokuGame.elapsedSeconds(game, pausedAt ?? now);
  const remaining = multi ? RoomRules.remainingSeconds(room.deadlineAt, window.getServerTimeOffset(), now) : null;
  const chatIndex = chat.findIndex(m => m.id === seenChatId);
  const unread = chatShown ? 0 : chat.slice(chatIndex + 1).filter(m => m.userId !== userId).length;
  const multiButton = { ...GS_smallButton, padding: '0 10px' };
  const hudButton = multi || compact ? multiButton : GS_smallButton;

  const chatPanel = style => (
    <RoomChat roomId={multi.roomId} userId={userId} displayName={multi.displayName} messages={chat}
      onClose={watching ? null : () => setChatOpen(false)} emptyText="게임 중에도 채팅할 수 있습니다." style={style} />
  );
  const chatToggle = multi && !(chatSide && chatOpen) && (
    <button data-chat="toggle" style={{ ...multiButton, position: 'relative' }} onClick={() => setChatOpen(o => !o)}>
      채팅
      {unread > 0 && (
        <span data-chat="unread" style={{
          position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, padding: '0 5px', boxSizing: 'border-box', borderRadius: 10,
          background: 'var(--accent)', color: 'var(--paper)', fontSize: 12, lineHeight: '20px', textAlign: 'center',
        }}>{unread > 9 ? '9+' : unread}</span>
      )}
    </button>
  );
  const deadlineLine = remaining !== null && (
    <div data-hud="deadline" style={{ flexShrink: 0, fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, color: 'var(--danger)', fontVariantNumeric: 'tabular-nums' }}>
      남은 시간 {GS_formatClock(remaining)}
    </div>
  );
  const toastBox = toast && (
    <div data-toast style={{ position: 'absolute', left: 0, right: 0, top: pad + 52, zIndex: 20, display: 'flex', justifyContent: 'center', pointerEvents: 'none', padding: '0 16px' }}>
      <div style={{ ...GS_ellipsis, maxWidth: '100%', padding: '10px 16px', borderRadius: 12, background: 'var(--ink)', color: 'var(--paper)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15 }}>{toast}</div>
    </div>
  );

  if (watching) {
    const ranked = RoomRules.rankPlayers(room.players);
    const me = ranked.find(p => p.uid === userId);
    const mine = me && me.status === 'finished' ? `내 기록 ${GS_formatClock(me.finishTime)}` : '그만뒀습니다';
    return (
      <div style={{ height: '100%', overflow: 'hidden', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: horizontal ? 'row' : 'column', gap: pad, background: 'var(--paper)', position: 'relative', fontFamily: 'var(--font-body)' }}>
        {toastBox}
        <div style={{ flex: horizontal ? 1 : '1 1 55%', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 560, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, color: 'var(--ink)' }}>실시간 순위</div>
              <div style={{ ...GS_ellipsis, fontSize: 14, color: 'var(--ink-mute)', fontVariantNumeric: 'tabular-nums' }}>{mine}</div>
            </div>
            <button style={multiButton} onClick={quit}>나가기</button>
          </div>
          {deadlineLine || <div style={{ flexShrink: 0, fontSize: 14, color: 'var(--ink-mute)' }}>다른 사람이 끝내기를 기다리는 중</div>}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <RoomStandings ranked={ranked} userId={userId} live />
          </div>
        </div>
        {chatPanel(horizontal ? { width: 'min(340px, 45%)', flexShrink: 0 } : { flex: '1 1 45%', width: '100%', maxWidth: 560, margin: '0 auto' })}
      </div>
    );
  }

  const topBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: multi || compact ? 6 : 8, flexWrap: 'wrap', flexShrink: 0 }}>
      <span data-hud="time" style={{ fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: compact ? 22 : 28, color: 'var(--ink)', minWidth: multi || compact ? 0 : 64 }}>{GS_formatClock(elapsed)}</span>
      <span data-hud="mistakes" style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 15, color: game.mistakes ? 'var(--danger)' : 'var(--ink-mute)' }}>실수 {game.mistakes}{game.rules.maxMistakes !== null ? `/${game.rules.maxMistakes}` : ''}</span>
      <span style={{ flex: 1 }} />
      {!multi && <CoinPill short={compact && size === 16} />}
      {!multi && <button style={hudButton} onClick={pause} disabled={pausedAt !== null}>일시정지</button>}
      {chatToggle}
      {multi && <button style={multiButton} onClick={giveUp}>그만하기</button>}
      <button style={hudButton} onClick={quit}>나가기</button>
    </div>
  );

  const pausedCover = (
    <div style={{ width: boardSize, height: boardSize, background: 'var(--paper-warm)', border: '2px solid var(--grid)', boxSizing: 'border-box', borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24, color: 'var(--ink)' }}>일시정지</span>
      <button style={{ ...GS_smallButton, background: 'var(--mark)', color: 'var(--paper)', borderColor: 'var(--mark)', padding: '0 24px', fontSize: 16 }} onClick={resume}>계속하기</button>
    </div>
  );

  const boardArea = (
    <div ref={boardAreaRef} style={{ position: 'relative', flex: horizontal ? '0 1 640px' : 1, alignSelf: 'stretch', minWidth: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {boardSize > 0 && (pausedAt !== null ? pausedCover : (
        <SudokuBoard state={game} selected={selected} onSelect={i => active && setSelected(i)} size={boardSize} />
      ))}
      {chatCoversBoard && chatPanel({ position: 'absolute', inset: 0, zIndex: 10 })}
    </div>
  );

  const hintPrice = CoinRules.price('sudoku', 'hint'), forgivePrice = CoinRules.price('sudoku', 'mistake');
  const hintable = selected != null && game.puzzle[selected] === '0' && game.values[selected] !== game.answer[selected];
  const helpOff = spending || !playing;
  const helps = !multi && [
    { label: `힌트 ${hintPrice}`, disabled: helpOff || !hintable || coins < hintPrice, onClick: () => { const i = selected; buyHelp('hint', (s, t) => SudokuGame.revealCell(s, i, t)); } },
    { label: `실수 지우기 ${forgivePrice}`, disabled: helpOff || game.mistakes === 0 || coins < forgivePrice, onClick: () => buyHelp('mistake', s => SudokuGame.forgiveMistake(s)) },
  ];

  const numberPad = (
    <NumberPad helps={helps || []}
      state={game} now={pausedAt ?? now} memo={memo} layout={horizontal ? 'grid' : 'row'} disabled={pausedAt !== null || chatCoversBoard}
      noteStrip={noteStripFor(game, selected, boardSize / size)} wideDigits={isShortScreen}
      onDigit={inputDigit} onErase={eraseCell} onUndo={undoStep} onToggleMemo={toggleMemo}
    />
  );

  return (
    <div style={{ height: '100%', overflow: 'hidden', boxSizing: 'border-box', padding: pad, display: 'flex', background: 'var(--paper)', position: 'relative' }}>
      {toastBox}
      {horizontal ? (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: pad * 2 }}>
          {boardArea}
          <div style={{ width: multi ? 'min(340px, 45%)' : 'min(420px, 45%)', flexShrink: 0, alignSelf: multi ? 'stretch' : 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: compact ? 10 : 20 }}>
            {topBar}
            {deadlineLine}
            {multi && <GS_Opponents players={room.players} userId={userId} layout="list" />}
            {numberPad}
          </div>
          {chatSide && chatOpen && chatPanel({ width: 300, flexShrink: 0, height: 'min(640px, 100%)' })}
        </div>
      ) : (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: compact ? 8 : 16, margin: '0 auto', maxWidth: 640 }}>
          {topBar}
          {deadlineLine}
          {multi && <GS_Opponents players={room.players} userId={userId} layout="row" />}
          {boardArea}
          {numberPad}
        </div>
      )}
    </div>
  );
}

Object.assign(window, { GameScreen, formatClock: GS_formatClock });
