const SB_digits = n => Array.from({ length: n }, (_, k) => k + 1);
const SB_NOTE_GRID = { 4: [2, 2], 6: [3, 2], 9: [3, 3], 16: [4, 4] };
const SB_MIN_NOTE_CELL = 26;
const SB_compactNotes = (n, cell) => n === 16 && cell < SB_MIN_NOTE_CELL;
const SB_noteList = (n, notes) => SB_digits(n).filter(d => notes & (1 << d)).map(Sudoku.toSymbol);
// 칸이 작아 메모를 칸 안에 못 쓰면 고른 칸의 메모를 숫자판 위 줄에 보여 준다(null이면 줄 없음).
const SB_noteStrip = (state, selected, cell) => (!SB_compactNotes(state.size, cell) ? null
  : selected == null || state.values[selected] ? '' : SB_noteList(state.size, state.notes[selected]).join(' '));
const SB_boxOf = (n, i) => {
  const [br, bc] = SudokuGame.BOX[n];
  return Math.floor(Math.floor(i / n) / br) * (n / bc) + Math.floor((i % n) / bc);
};
const SB_noSelect = { touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent' };

function SB_highlight(state, idx, selected) {
  if (selected == null) return 0;
  if (idx === selected) return 0.26;
  const v = state.values[selected];
  if (v !== 0 && state.values[idx] === v) return 0.15;
  const n = state.size;
  const peer = Math.floor(idx / n) === Math.floor(selected / n) || idx % n === selected % n || SB_boxOf(n, idx) === SB_boxOf(n, selected);
  return peer ? 0.07 : 0;
}

function SB_Cell({ state, idx, selected, onSelect, cell }) {
  const value = state.values[idx];
  const notes = state.notes[idx];
  const given = state.puzzle[idx] !== '0';
  const color = state.wrong[idx] ? 'var(--paper)' : given ? 'var(--ink)' : 'var(--accent)';
  const highlight = SB_highlight(state, idx, selected);
  return (
    <div
      data-idx={idx}
      onClick={() => onSelect(idx)}
      style={{
        position: 'relative', background: state.wrong[idx] ? 'var(--danger)' : 'var(--paper)', color, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
        fontFamily: 'var(--font-num)', fontWeight: given ? 700 : 600, fontSize: Math.floor(cell * 0.6), lineHeight: 1,
      }}
    >
      {highlight > 0 && <div data-hl={highlight} style={{ position: 'absolute', inset: 0, background: 'var(--mark)', opacity: highlight, pointerEvents: 'none' }} />}
      {value !== 0 ? <span style={{ position: 'relative' }}>{Sudoku.toSymbol(value)}</span> : notes !== 0 && (SB_compactNotes(state.size, cell) ? (
        <span data-note-dot style={{ position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: '50%', background: 'var(--ink-mute)' }} />
      ) : (
        <div style={{ position: 'relative', width: '100%', height: '100%', display: 'grid', gridTemplateColumns: `repeat(${SB_NOTE_GRID[state.size][0]}, 1fr)`, gridTemplateRows: `repeat(${SB_NOTE_GRID[state.size][1]}, 1fr)` }}>
          {SB_digits(state.size).map(d => (
            <span key={d} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: state.size === 16 ? Math.max(6, Math.floor(cell * 0.22)) : Math.max(8, Math.floor(cell * 0.26)), lineHeight: 1, fontWeight: 500, color: 'var(--ink-mute)' }}>
              {notes & (1 << d) ? Sudoku.toSymbol(d) : ''}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function SudokuBoard({ state, selected, onSelect, size }) {
  const n = state.size;
  const [br, bc] = SudokuGame.BOX[n];
  const across = n / bc;
  const cell = size / n;
  const boxes = Array.from({ length: n }, (_, k) => k);
  return (
    <div data-board={n} style={{
      ...SB_noSelect, width: size, height: size, boxSizing: 'border-box', padding: 2, gap: 2,
      background: 'var(--grid)', display: 'grid', gridTemplateColumns: `repeat(${across}, 1fr)`, gridTemplateRows: `repeat(${n / br}, 1fr)`,
    }}>
      {boxes.map(b => (
        <div key={b} style={{ display: 'grid', gap: 1, background: 'var(--hairline)', gridTemplateColumns: `repeat(${bc}, 1fr)`, gridTemplateRows: `repeat(${br}, 1fr)`, minWidth: 0, minHeight: 0 }}>
          {boxes.map(k => {
            const idx = (br * Math.floor(b / across) + Math.floor(k / bc)) * n + bc * (b % across) + (k % bc);
            return <SB_Cell key={idx} state={state} idx={idx} selected={selected} onSelect={onSelect} cell={cell} />;
          })}
        </div>
      ))}
    </div>
  );
}

const SB_buttonBase = {
  ...SB_noSelect, minHeight: 44, borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, cursor: 'pointer', padding: 0,
};

function NumberPad({ helps = [], state, now, onDigit, onErase, onUndo, memo, onToggleMemo, layout = 'row', disabled: padOff = false, noteStrip = null, wideDigits = false }) {
  const locked = SudokuGame.isLocked(state, now);
  const off = padOff || locked;
  const lockSec = Math.ceil(SudokuGame.lockRemainingMs(state, now) / 1000);
  const grid = layout === 'grid';
  const big = state.size === 16;
  const columns = big ? (grid && !wideDigits ? 4 : 8) : grid ? (state.size === 4 ? 2 : 3) : state.size;
  const disabledLook = disabled => disabled ? { opacity: 0.35, cursor: 'default' } : null;
  const tools = [
    { label: '메모', onClick: onToggleMemo, active: memo },
    { label: '지우기', onClick: onErase },
    { label: '되돌리기', onClick: onUndo },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: big ? 6 : 8, width: '100%' }}>
      {noteStrip !== null && (
        <div data-pad="notes" style={{ minHeight: 22, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '22px', color: 'var(--ink-soft)', fontFamily: 'var(--font-num)', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <span style={{ fontFamily: 'var(--font-body)', color: 'var(--ink-mute)', flexShrink: 0 }}>메모</span>
          <span style={{ letterSpacing: '0.12em', fontWeight: 700 }}>{noteStrip || '-'}</span>
        </div>
      )}
      <div style={{ position: 'relative' }}>
        <div data-pad="digits" style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: grid && !big ? 8 : 4 }}>
          {SB_digits(state.size).map(d => {
            const left = SudokuGame.remainingCount(state, d);
            const disabled = off || left === 0;
            return (
              <button
                key={d} data-digit={d} disabled={disabled} onClick={() => onDigit(d)}
                style={{ ...SB_buttonBase, ...disabledLook(disabled), minWidth: 0, height: big ? 44 : grid ? 'clamp(52px, 7.2vh, 64px)' : 56, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}
              >
                <span style={{ fontFamily: 'var(--font-num)', fontSize: big ? 19 : grid ? 'clamp(22px, 3.4vh, 30px)' : 22, lineHeight: 1, color: 'var(--accent)' }}>{Sudoku.toSymbol(d)}</span>
                <span style={{ fontSize: 11, lineHeight: 1, fontWeight: 500, color: 'var(--ink-mute)' }}>{left}</span>
              </button>
            );
          })}
        </div>
        {locked && (
          <div data-pad="lock" style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 16, color: 'var(--danger)',
          }}>
            <span style={{ background: 'var(--paper)', border: '1px solid var(--danger)', borderRadius: 12, padding: '6px 12px' }}>
              {lockSec}초 동안 입력이 잠겨요
            </span>
          </div>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {tools.map(t => (
          <button
            key={t.label} data-tool={t.label} disabled={off} onClick={t.onClick}
            style={{
              ...SB_buttonBase, ...disabledLook(off), fontSize: 15,
              ...(t.active ? { background: 'var(--mark)', color: 'var(--paper)', borderColor: 'var(--mark)' } : null),
            }}
          >
            {t.label}{t.active ? ' 켜짐' : ''}
          </button>
        ))}
      </div>
      {helps.length > 0 && (
        <div data-pad="helps" style={{ display: 'grid', gridTemplateColumns: `repeat(${helps.length}, 1fr)`, gap: 8 }}>
          {helps.map(h => (
            <button key={h.label} data-tool={h.label} disabled={off || h.disabled} onClick={h.onClick}
              style={{ ...SB_buttonBase, ...disabledLook(off || h.disabled), fontSize: 15, padding: '0 6px' }}>
              {h.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

Object.assign(window, { SudokuBoard, NumberPad, noteStripFor: SB_noteStrip });
