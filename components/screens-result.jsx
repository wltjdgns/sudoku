const formatTime = formatClock;

const RS_CARD = { background: 'var(--paper)', border: '1px solid var(--hairline)', borderRadius: 16 };
const RS_TH = { padding: '12px 8px', fontSize: 13, fontWeight: 600, color: 'var(--ink-mute)', textAlign: 'right' };
const RS_TD = { padding: '12px 8px', fontVariantNumeric: 'tabular-nums', textAlign: 'right', fontSize: 16, color: 'var(--ink)' };
const RS_HEAD_ROW = { background: 'var(--paper-warm)', borderBottom: '1px solid var(--hairline)' };
const RS_LINE = { fontSize: 14, color: 'var(--ink-mute)', fontVariantNumeric: 'tabular-nums' };
const RS_time = v => (Number.isFinite(v) ? formatTime(Math.round(v)) : '-');

function RS_Header({ title, subtitle, onMain }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <div style={{ minWidth: 0 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)', margin: 0 }}>{title}</h1>
        <p style={{ fontSize: 14, color: 'var(--ink-mute)', margin: '6px 0 0' }}>{subtitle}</p>
      </div>
      <div style={{ flexShrink: 0 }}><PrimaryButton variant="secondary" onClick={onMain}>처음으로</PrimaryButton></div>
    </div>
  );
}

function RS_Earned({ earned }) {
  if (!earned) return <div style={RS_LINE}>코인 받는 중</div>;
  return (
    <div data-earned style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      {earned.lines.map(([label, n]) => <div key={label} style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-soft)' }}>{label} +{n}</div>)}
      {earned.error && <div style={{ ...RS_LINE, color: 'var(--danger)' }}>코인을 저장하지 못했습니다.</div>}
      <CoinPill />
    </div>
  );
}

function RS_Message({ children }) {
  return <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--ink-mute)', fontSize: 15 }}>{children}</div>;
}

function ResultScreen({ result, account, saved, best, earned, onAgain, onMain }) {
  const isBest = !result.helped && typeof best === 'number' && result.time <= best;
  const label = comboLabel(result.size, result.level);

  if (result.failed) {
    return (
      <ScreenPage width={400}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, color: 'var(--danger)', textAlign: 'center', margin: 0 }}>실패</h1>
        <div style={{ ...RS_CARD, padding: '16px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 16, color: 'var(--ink-soft)' }}>실수 {result.mistakes}번으로 끝났습니다.</div>
          <div style={{
            fontFamily: 'var(--font-num)', fontSize: 'clamp(48px, 14vw, 72px)', fontWeight: 800, lineHeight: 1.05,
            color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
          }}>{formatTime(result.time)}</div>
        </div>
        <PrimaryButton onClick={onAgain}>한 판 더</PrimaryButton>
        <PrimaryButton variant="secondary" onClick={onMain}>처음으로</PrimaryButton>
        <AdSlot place="result" style={{ marginTop: 16 }} />
      </ScreenPage>
    );
  }

  return (
    <ScreenPage width={400}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, color: 'var(--ink)', textAlign: 'center', margin: 0 }}>
        {label} 완료
      </h1>
      <div style={{ ...RS_CARD, padding: '16px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {isBest && <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>최고 기록</div>}
        <div style={{
          fontFamily: 'var(--font-num)', fontSize: 'clamp(48px, 14vw, 72px)', fontWeight: 800, lineHeight: 1.05,
          color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
        }}>{formatTime(result.time)}</div>
        <div style={{ fontSize: 16, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>실수 {result.mistakes}</div>
        {account === 'none' && <div style={RS_LINE}>로그인하면 기록이 저장됩니다.</div>}
        {account !== 'none' && saved === undefined && <div style={RS_LINE}>기록 저장 중</div>}
        {saved === false && <div style={{ ...RS_LINE, color: 'var(--danger)' }}>기록을 저장하지 못했습니다.</div>}
        {typeof best === 'number' && <div style={RS_LINE}>{label} 최고 기록 {formatTime(best)}</div>}
        {account === 'guest' && <div style={RS_LINE}>게스트 기록은 이번 접속 동안만 남습니다.</div>}
        {result.helped && <div data-helped style={RS_LINE}>도움을 써서 최고 기록에는 반영되지 않았습니다.</div>}
      </div>
      <div style={{ ...RS_CARD, padding: '12px 20px', textAlign: 'center' }}><RS_Earned earned={earned} /></div>
      <PrimaryButton onClick={onAgain}>한 판 더</PrimaryButton>
      <PrimaryButton variant="secondary" onClick={onMain}>처음으로</PrimaryButton>
      <AdSlot place="result" style={{ marginTop: 16 }} />
    </ScreenPage>
  );
}

function RecordsScreen({ onMain }) {
  const [records, setRecords] = React.useState(undefined);
  React.useEffect(() => { window.fetchSudokuRecords().then(setRecords); }, []);

  const groups = records ? Sudoku.SIZES.map(n => [n, Sudoku.LEVELS.filter(k => records[SudokuRecords.key(n, k)])]).filter(([, ks]) => ks.length) : [];
  let body;
  if (records === undefined) body = <RS_Message>불러오는 중</RS_Message>;
  else if (records === null) body = <RS_Message>불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</RS_Message>;
  else if (groups.length === 0) body = <RS_Message>{currentUser ? '아직 기록이 없습니다.' : '로그인하면 기록이 저장됩니다.'}</RS_Message>;
  else body = (
    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
      <thead>
        <tr style={RS_HEAD_ROW}>
          <th style={{ ...RS_TH, textAlign: 'left', paddingLeft: 16, width: '34%' }}>난이도</th>
          <th style={RS_TH}>판수</th>
          <th style={RS_TH}>최고</th>
          <th style={{ ...RS_TH, paddingRight: 16 }}>평균</th>
        </tr>
      </thead>
      <tbody>
        {groups.map(([n, levels]) => [
          <tr key={n} data-records-size={n} style={{ borderBottom: '1px solid var(--hairline)' }}>
            <th colSpan={4} style={{ ...RS_TH, textAlign: 'left', paddingLeft: 16, paddingTop: 10, paddingBottom: 6, color: 'var(--ink)', fontSize: 15, fontWeight: 700 }}>{sizeLabel(n)}</th>
          </tr>,
          ...levels.map(k => {
          const r = records[SudokuRecords.key(n, k)];
          const avg = r.playCount > 0 ? r.totalTime / r.playCount : NaN;
          return (
            <tr key={n + '-' + k} style={{ borderBottom: '1px solid var(--hairline)' }}>
              <td style={{ ...RS_TD, textAlign: 'left', paddingLeft: 16, fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap' }}>{Sudoku.LEVEL_LABELS[k]}</td>
              <td style={RS_TD}>{Number.isFinite(r.playCount) ? r.playCount : '-'}</td>
              <td style={{ ...RS_TD, fontWeight: 700, color: 'var(--accent)' }}>{RS_time(r.bestTime)}</td>
              <td style={{ ...RS_TD, paddingRight: 16, color: 'var(--ink-soft)' }}>{RS_time(avg)}</td>
            </tr>
          );
        }),
        ])}
      </tbody>
    </table>
  );

  return (
    <ScreenPage width={560}>
      <RS_Header title="내 기록" subtitle="크기·난이도별 판수와 시간" onMain={onMain} />
      <div style={{ ...RS_CARD, overflow: 'hidden' }}>{body}</div>
    </ScreenPage>
  );
}

function MultiResultScreen({ room, userId, roomId, chat = [], displayName, onRematch, onLeave }) {
  const [busy, setBusy] = React.useState(false);
  const isHost = room.host === userId;
  const ranked = RoomRules.rankPlayers(room.players);
  const me = ranked.find(p => p.uid === userId);
  const winner = ranked.length >= 2 && ranked[0].uid === userId && ranked[0].status === 'finished';
  const coinKey = roomId + ':' + room.startTime;
  const [earned, setEarned] = React.useState(null);
  React.useEffect(() => {
    let alive = true;
    grantCoins(coinKey, winner ? '대결 1등' : null, earnCoins(CoinRules.MATCH_WIN, 'sudoku-match-win')).then(e => alive && setEarned(e));
    return () => { alive = false; };
  }, [coinKey, winner]);
  const rematch = async () => {
    setBusy(true);
    try { await onRematch(); } finally { setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: 16, boxSizing: 'border-box', background: 'var(--paper-warm)', fontFamily: 'var(--font-body)' }}>
      <div style={{ margin: 'auto', width: 'min(780px, 100%)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'center', gap: 16 }}>
        <div style={{ width: 'min(420px, 100%)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, color: 'var(--ink)', margin: 0 }}>대결 결과</h1>
            <p style={{ ...RS_LINE, margin: '6px 0 0' }}>{roomLabel(room.config)}{me ? ` · 내 순위 ${me.rank}위` : ''}</p>
          </div>
          <RoomStandings ranked={ranked} userId={userId} />
          {earned && (earned.lines.length > 0 || earned.error) && <div style={{ ...RS_CARD, padding: '12px 20px', textAlign: 'center' }}><RS_Earned earned={earned} /></div>}
          {isHost
            ? <PrimaryButton onClick={rematch} disabled={busy}>한 판 더</PrimaryButton>
            : <p style={{ ...RS_LINE, textAlign: 'center', margin: '4px 0' }}>방장이 다시 시작하기를 기다리는 중</p>}
          <PrimaryButton variant="secondary" onClick={onLeave}>나가기</PrimaryButton>
          <AdSlot place="result" style={{ marginTop: 16 }} />
        </div>
        <RoomChat roomId={roomId} userId={userId} displayName={displayName} messages={chat} style={{ width: 'min(320px, 100%)', height: 360 }} />
      </div>
    </div>
  );
}

Object.assign(window, { formatTime, ResultScreen, RecordsScreen, MultiResultScreen });
